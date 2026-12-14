export type ByokProvider = 'anthropic' | 'openai' | 'openai-compatible';

export interface ByokModelConfig {
  provider: ByokProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  maxTokens?: number;
  temperature?: number;
  /** Optional OpenAI reasoning effort (e.g. low, medium, high) */
  reasoningEffort?: 'low' | 'medium' | 'high';
}

export interface ProviderPreset {
  id: string;
  label: string;
  provider: ByokProvider;
  defaultBaseUrl: string;
  placeholderModel: string;
  suggestedModels: string[];
  requiresKey: boolean;
  docsNote: string;
}

export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  {
    id: 'anthropic',
    label: 'Anthropic',
    provider: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com',
    placeholderModel: 'claude-sonnet-4-6',
    suggestedModels: ['claude-opus-4-6', 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001'],
    requiresKey: true,
    docsNote: 'Messages API with ephemeral prompt caching enabled automatically.',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    provider: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    placeholderModel: 'gpt-4.1',
    suggestedModels: ['gpt-5', 'gpt-4.1', 'gpt-4.1-mini', 'o3', 'o4-mini'],
    requiresKey: true,
    docsNote: 'OpenAI Chat Completions API with tool calling.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    provider: 'openai-compatible',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    placeholderModel: 'anthropic/claude-sonnet-4',
    suggestedModels: [
      'anthropic/claude-sonnet-4',
      'openai/gpt-4.1',
      'google/gemini-2.5-pro',
      'deepseek/deepseek-chat-v3-0324',
      'qwen/qwen3-235b-a22b',
    ],
    requiresKey: true,
    docsNote: 'Route to hundreds of frontier & open-weight models through one key.',
  },
  {
    id: 'together',
    label: 'Together AI',
    provider: 'openai-compatible',
    defaultBaseUrl: 'https://api.together.xyz/v1',
    placeholderModel: 'Qwen/Qwen3-235B-A22B-fp8-tput',
    suggestedModels: [
      'Qwen/Qwen3-235B-A22B-fp8-tput',
      'deepseek-ai/DeepSeek-V3',
      'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    ],
    requiresKey: true,
    docsNote: 'OpenAI-compatible inference for open-weight models.',
  },
  {
    id: 'fireworks',
    label: 'Fireworks AI',
    provider: 'openai-compatible',
    defaultBaseUrl: 'https://api.fireworks.ai/inference/v1',
    placeholderModel: 'accounts/fireworks/models/deepseek-v3',
    suggestedModels: [
      'accounts/fireworks/models/deepseek-v3',
      'accounts/fireworks/models/qwen3-235b-a22b',
    ],
    requiresKey: true,
    docsNote: 'Fast OpenAI-compatible serverless endpoints.',
  },
  {
    id: 'custom',
    label: 'Custom / Local (vLLM · Ollama)',
    provider: 'openai-compatible',
    defaultBaseUrl: 'http://localhost:11434/v1',
    placeholderModel: 'qwen2.5:32b',
    suggestedModels: ['qwen2.5:32b', 'llama3.3:70b'],
    requiresKey: false,
    docsNote: 'Any OpenAI-compatible /chat/completions endpoint (API key optional for localhost).',
  },
];

export interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
  cachedReadTokens: number;
  calls: number;
}
