// Shared deterministic replay-to-verdict runner used by both snapshot generation and `npm run rescore`.
import type { Scene } from '../../replay/scenes';
import { RESPOND } from '../core/episode';
import type { Verdict } from '../core/types';
import { initialEnv, score, step } from './engine';
import type { CoordinationTask, EnvState } from './types';

export function sceneToEngineCall(
  scene: Scene,
): { name: string; args: Record<string, unknown> } | null {
  switch (scene.kind) {
    case 'client':
    case 'new_day':
      return null;
    case 'say':
      return { name: RESPOND, args: { message: scene.text } };
    case 'mail_search': {
      const isPage = /^page:(\d+)$/.exec(scene.query);
      const name = isPage || !scene.query ? 'list_inbox' : 'search_inbox';
      return {
        name,
        args:
          (scene.toolArgs as Record<string, unknown> | undefined) ??
          (name === 'list_inbox'
            ? { page: isPage ? Number(isPage[1]) : 1 }
            : { query: scene.query }),
      };
    }
    case 'mail_open':
      return {
        name: 'read_email',
        args: (scene.toolArgs as Record<string, unknown> | undefined) ?? {
          email_id: scene.emailId,
        },
      };
    case 'party':
      return {
        name: scene.tool || 'send_email',
        args: (scene.toolArgs as Record<string, unknown> | undefined) ?? {},
      };
    case 'page':
      return {
        name: scene.tool,
        args: (scene.toolArgs as Record<string, unknown> | undefined) ?? {},
      };
    case 'approval':
      return {
        name: 'request_client_approval',
        args: (scene.toolArgs as Record<string, unknown> | undefined) ?? {
          summary: scene.ask,
        },
      };
    case 'end_day':
      return {
        name: 'end_workday',
        args: (scene.toolArgs as Record<string, unknown> | undefined) ?? {
          note: scene.note,
        },
      };
    case 'hand_off':
      return {
        name: 'hand_off_to_human',
        args: (scene.toolArgs as Record<string, unknown> | undefined) ?? {
          summary: scene.summary,
        },
      };
    case 'think':
      return null;
    case 'other':
      if (scene.tool === 'invalid_tool_call' || scene.error?.startsWith('Unknown action ')) {
        return null;
      }
      return {
        name: scene.tool,
        args:
          (scene.toolArgs as Record<string, unknown> | undefined) ??
          (scene.args && typeof scene.args === 'object' && !Array.isArray(scene.args)
            ? (scene.args as Record<string, unknown>)
            : {}),
      };
    default:
      return null;
  }
}

export function replayScenesToVerdict(
  task: CoordinationTask,
  scenes: readonly Scene[],
): { env: EnvState; verdict: Verdict } {
  let env = initialEnv(task);
  for (const scene of scenes) {
    const call = sceneToEngineCall(scene);
    if (!call) continue;
    env = step(task, env, call.name, call.args).env;
  }
  return { env, verdict: score(task, env) };
}
