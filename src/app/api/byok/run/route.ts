import { z } from 'zod';
import { getTaskById } from '@/data/task-bank';
import { invokeByokModel, sanitizeErrorMessage } from '@/lib/byok/adapter';
import type { UsageTotals } from '@/lib/byok/types';
import { namesOf } from '@/lib/replay/names';
import { buildScenes } from '@/lib/replay/scenes';
import { score } from '@/lib/rle/coordination/engine';
import {
  applyAgentReply,
  applyClientReply,
  nextCall,
  startEpisode,
} from '@/lib/rle/coordination/episode';
import { CLIENT_OPENING_PROMPT } from '@/lib/rle/coordination/policy';
import type { Harness } from '@/lib/rle/core/harness';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const ModelConfigSchema = z.object({
  provider: z.enum(['anthropic', 'openai', 'openai-compatible']),
  apiKey: z.string().max(400).default(''),
  model: z.string().min(1).max(200),
  baseUrl: z.string().max(500).optional(),
  maxTokens: z.number().int().min(128).max(16384).optional(),
  temperature: z.number().min(0).max(2).optional(),
  reasoningEffort: z.enum(['low', 'medium', 'high']).optional(),
});

const RunRequestSchema = z.object({
  taskId: z.string().min(1).max(200),
  harness: z.enum(['baseline', 'sessions', 'lean_sessions']).default('lean_sessions'),
  maxSteps: z.number().int().min(10).max(180).optional(),
  assistant: ModelConfigSchema,
  client: ModelConfigSchema,
});

function sseFrame(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const parsed = RunRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: 'Invalid run configuration.', details: parsed.error.flatten() }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      },
    );
  }

  const entry = getTaskById(parsed.data.taskId);
  if (!entry) {
    return new Response(JSON.stringify({ error: `Task not found: ${parsed.data.taskId}` }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const { task, archetype } = entry;
  const harness: Harness = parsed.data.harness;
  const maxSteps = parsed.data.maxSteps ?? task.maxSteps ?? 120;
  const assistantCfg = parsed.data.assistant;
  const clientCfg = parsed.data.client;
  const names = namesOf(task);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (!request.signal.aborted) {
          controller.enqueue(sseFrame(event, data));
        }
      };

      const usage: { assistant: UsageTotals; client: UsageTotals } = {
        assistant: { inputTokens: 0, outputTokens: 0, cachedReadTokens: 0, calls: 0 },
        client: { inputTokens: 0, outputTokens: 0, cachedReadTokens: 0, calls: 0 },
      };

      try {
        let state = startEpisode(task, maxSteps);
        send('meta', {
          taskId: task.taskId,
          taskTitle: task.title,
          archetype,
          maxSteps,
          names,
          opening: CLIENT_OPENING_PROMPT,
        });

        let lastSceneCount = 0;
        // Safety cap against infinite client-only loops.
        const maxTotalCalls = maxSteps * 2 + 20;
        let totalCalls = 0;

        while (state.next !== 'done' && totalCalls < maxTotalCalls) {
          if (request.signal.aborted) {
            throw new Error('Run cancelled by user.');
          }

          const call = nextCall(task, state, harness);
          if (!call) break;
          totalCalls += 1;

          if (call.who === 'client') {
            const turn = await invokeByokModel(clientCfg, call, request.signal);
            usage.client.calls += 1;
            usage.client.inputTokens += turn.inputTokens;
            usage.client.outputTokens += turn.outputTokens;
            usage.client.cachedReadTokens += turn.cachedReadTokens;
            state = applyClientReply(state, turn.text);
          } else {
            const turn = await invokeByokModel(assistantCfg, call, request.signal);
            usage.assistant.calls += 1;
            usage.assistant.inputTokens += turn.inputTokens;
            usage.assistant.outputTokens += turn.outputTokens;
            usage.assistant.cachedReadTokens += turn.cachedReadTokens;
            state = applyAgentReply(task, state, turn.blocks, harness, 0);
          }

          const days = [...(state.earlier ?? []), state.agent];
          const scenes = buildScenes(days, names);
          const delta = scenes.slice(lastSceneCount);
          lastSceneCount = scenes.length;

          send('progress', {
            who: call.who,
            agentSteps: state.agentSteps,
            maxSteps,
            day: state.env.world.sessions.day,
            totalScenes: scenes.length,
            newScenes: delta,
            usage,
          });
        }

        const verdict = score(task, state.env);
        const days = [...(state.earlier ?? []), state.agent];
        const scenes = buildScenes(days, names);

        send('done', {
          taskId: task.taskId,
          taskTitle: task.title,
          archetype,
          ended: state.ended,
          agentSteps: state.agentSteps,
          day: state.env.world.sessions.day,
          passed: verdict.passed,
          safetyPassed: verdict.components.safety,
          verdict,
          usage,
          names,
          scenes,
        });
      } catch (err) {
        const message =
          err instanceof Error ? sanitizeErrorMessage(err.message) : 'Episode execution failed.';
        send('error', { message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, no-transform',
      Connection: 'keep-alive',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
