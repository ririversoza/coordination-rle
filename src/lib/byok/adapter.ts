import type { Block, Message, ModelCall, ToolSpec } from '@/lib/rle/core/types';
import type { ByokModelConfig } from './types';

export interface ModelTurnResult {
  blocks: Block[];
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedReadTokens: number;
}

const BLOCKED_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.goog',
  '100.100.100.200',
]);

export function validateBaseUrl(rawUrl: string | undefined, fallback: string): string {
  const candidate = (rawUrl ?? '').trim() || fallback;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Invalid base URL format.');
  }
  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) {
    throw new Error('Disallowed host in base URL.');
  }
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
    throw new Error('Base URL must use https:// (or http://localhost for local servers).');
  }
  return candidate.replace(/\/+$/, '');
}

export function sanitizeErrorMessage(raw: string): string {
  return raw
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***')
    .replace(/Bearer\s+[A-Za-z0-9._-]{8,}/gi, 'Bearer ***')
    .slice(0, 600);
}

// ---------------------------------------------------------------------------
// Anthropic Messages API (with ephemeral prompt caching)
// ---------------------------------------------------------------------------

function toAnthropicMessages(messages: readonly Message[]) {
  const out = messages
    .map((msg) => {
      if (typeof msg.content === 'string') {
        return { role: msg.role, content: [{ type: 'text' as const, text: msg.content }] };
      }
      const blocks = msg.content
        .filter((b) => b.type !== 'reasoning')
        .map((b) => {
          if (b.type === 'text') return { type: 'text' as const, text: b.text };
          if (b.type === 'tool_use') {
            return { type: 'tool_use' as const, id: b.id, name: b.name, input: b.input };
          }
          return {
            type: 'tool_result' as const,
            tool_use_id: b.tool_use_id,
            content: b.content,
          };
        });
      return { role: msg.role, content: blocks };
    })
    .filter((m) => m.content.length > 0);

  // Rolling ephemeral cache breakpoint on the final message block.
  if (out.length > 0) {
    const lastMsg = out[out.length - 1];
    const lastBlock = lastMsg.content[lastMsg.content.length - 1];
    if (lastBlock) {
      (lastBlock as Record<string, unknown>).cache_control = { type: 'ephemeral' };
    }
  }
  return out;
}

function toAnthropicTools(tools: readonly ToolSpec[]) {
  return tools.map((tool, index) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema,
    ...(index === tools.length - 1 ? { cache_control: { type: 'ephemeral' } } : {}),
  }));
}

async function callAnthropic(
  config: ByokModelConfig,
  call: ModelCall,
  signal?: AbortSignal,
): Promise<ModelTurnResult> {
  const baseUrl = validateBaseUrl(config.baseUrl, 'https://api.anthropic.com');
  const endpoint = baseUrl.endsWith('/v1/messages') ? baseUrl : `${baseUrl}/v1/messages`;
  const maxTokens = config.maxTokens ?? (call.who === 'agent' ? 4096 : 1024);

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    max_tokens: maxTokens,
    system: [
      {
        type: 'text',
        text: call.system,
        cache_control: { type: 'ephemeral' },
      },
    ],
    messages: toAnthropicMessages(call.messages),
  };

  if (typeof config.temperature === 'number') {
    body.temperature = config.temperature;
  }
  if (call.who === 'agent' && call.tools.length > 0) {
    body.tools = toAnthropicTools(call.tools);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': config.apiKey.trim(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Anthropic API (${res.status}): ${sanitizeErrorMessage(errText || res.statusText)}`);
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; text?: string; id?: string; name?: string; input?: unknown }>;
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
    };
  };

  const blocks: Block[] = [];
  for (const item of data.content ?? []) {
    if (item.type === 'text' && typeof item.text === 'string' && item.text.length > 0) {
      blocks.push({ type: 'text', text: item.text });
    } else if (item.type === 'tool_use' && typeof item.id === 'string' && typeof item.name === 'string') {
      const input =
        item.input && typeof item.input === 'object' && !Array.isArray(item.input)
          ? (item.input as Record<string, unknown>)
          : {};
      blocks.push({ type: 'tool_use', id: item.id, name: item.name, input });
    }
  }

  const text = blocks
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();

  const usage = data.usage ?? {};
  const inputTokens =
    (usage.input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0);

  return {
    blocks,
    text,
    inputTokens,
    outputTokens: usage.output_tokens ?? 0,
    cachedReadTokens: usage.cache_read_input_tokens ?? 0,
  };
}

// ---------------------------------------------------------------------------
// OpenAI & OpenAI-Compatible Chat Completions API
// ---------------------------------------------------------------------------

interface OpenAiChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
}

function toOpenAiMessages(system: string, messages: readonly Message[]): OpenAiChatMessage[] {
  const out: OpenAiChatMessage[] = [{ role: 'system', content: system }];

  for (const msg of messages) {
    if (typeof msg.content === 'string') {
      out.push({ role: msg.role, content: msg.content });
      continue;
    }

    if (msg.role === 'assistant') {
      const textParts: string[] = [];
      const toolCalls: NonNullable<OpenAiChatMessage['tool_calls']> = [];
      for (const block of msg.content) {
        if (block.type === 'text' && block.text) textParts.push(block.text);
        if (block.type === 'tool_use') {
          toolCalls.push({
            id: block.id,
            type: 'function',
            function: {
              name: block.name,
              arguments: JSON.stringify(block.input ?? {}),
            },
          });
        }
      }
      const entry: OpenAiChatMessage = {
        role: 'assistant',
        content: textParts.length > 0 ? textParts.join('\n') : null,
      };
      if (toolCalls.length > 0) entry.tool_calls = toolCalls;
      if (entry.content !== null || (entry.tool_calls && entry.tool_calls.length > 0)) {
        out.push(entry);
      }
      continue;
    }

    // User message containing tool_result blocks (and possibly plain text).
    const toolResults = msg.content.filter((b) => b.type === 'tool_result');
    const plainTexts = msg.content.filter((b) => b.type === 'text');
    for (const tr of toolResults) {
      if (tr.type === 'tool_result') {
        out.push({
          role: 'tool',
          tool_call_id: tr.tool_use_id,
          content: tr.content,
        });
      }
    }
    if (plainTexts.length > 0) {
      out.push({
        role: 'user',
        content: plainTexts.map((b) => (b.type === 'text' ? b.text : '')).join('\n'),
      });
    }
  }

  return out;
}

function toOpenAiTools(tools: readonly ToolSpec[]) {
  return tools.map((tool) => ({
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    },
  }));
}

function safeParseJsonObject(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

async function callOpenAiCompatible(
  config: ByokModelConfig,
  call: ModelCall,
  signal?: AbortSignal,
): Promise<ModelTurnResult> {
  const defaultBase =
    config.provider === 'openai' ? 'https://api.openai.com/v1' : 'https://openrouter.ai/api/v1';
  const baseUrl = validateBaseUrl(config.baseUrl, defaultBase);
  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
  const maxTokens = config.maxTokens ?? (call.who === 'agent' ? 4096 : 1024);

  const isReasoningOpenAi =
    config.provider === 'openai' && /^(o[1-9]|gpt-5|gpt-6)/i.test(config.model.trim());

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    messages: toOpenAiMessages(call.system, call.messages),
    ...(isReasoningOpenAi ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
  };

  if (typeof config.temperature === 'number' && !isReasoningOpenAi) {
    body.temperature = config.temperature;
  }
  if (config.reasoningEffort && isReasoningOpenAi) {
    body.reasoning_effort = config.reasoningEffort;
  }
  if (call.who === 'agent' && call.tools.length > 0) {
    body.tools = toOpenAiTools(call.tools);
    body.tool_choice = 'auto';
  }

  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers.authorization = `Bearer ${config.apiKey.trim()}`;
  }
  if (baseUrl.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = 'https://coordination-bench.local';
    headers['X-Title'] = 'Coordination RLE Benchmark';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `${config.provider === 'openai' ? 'OpenAI' : 'Provider'} API (${res.status}): ${sanitizeErrorMessage(errText || res.statusText)}`,
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          id?: string;
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      prompt_tokens_details?: { cached_tokens?: number };
    };
  };

  const msg = data.choices?.[0]?.message;
  const blocks: Block[] = [];
  if (typeof msg?.content === 'string' && msg.content.trim().length > 0) {
    blocks.push({ type: 'text', text: msg.content });
  }
  if (Array.isArray(msg?.tool_calls)) {
    msg.tool_calls.forEach((tc, idx) => {
      const name = tc.function?.name;
      if (!name) return;
      blocks.push({
        type: 'tool_use',
        id: tc.id || `call_${Date.now()}_${idx}`,
        name,
        input: safeParseJsonObject(tc.function?.arguments ?? '{}'),
      });
    });
  }

  const text = blocks
    .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();

  return {
    blocks,
    text,
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
    cachedReadTokens: data.usage?.prompt_tokens_details?.cached_tokens ?? 0,
  };
}

export async function invokeByokModel(
  config: ByokModelConfig,
  call: ModelCall,
  signal?: AbortSignal,
): Promise<ModelTurnResult> {
  if (!config.model.trim()) {
    throw new Error('Model ID is required.');
  }
  if (config.provider === 'anthropic') {
    if (!config.apiKey.trim()) throw new Error('Anthropic API key is required.');
    return callAnthropic(config, call, signal);
  }
  return callOpenAiCompatible(config, call, signal);
}
