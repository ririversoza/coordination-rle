import type { ArchetypeId, ReferenceEpisodeSnapshot } from '@/data/types';
import type { Scene } from '@/lib/replay/scenes';
import { LEAN_POLICY } from '@/lib/rle/coordination/policy';
import type { Verdict } from '@/lib/rle/core/types';

export type RlExportFormat = 'sft' | 'rl' | 'dpo';

export interface ExportableEpisode {
  id: string;
  taskId: string;
  taskTitle: string;
  archetype: ArchetypeId;
  model: string;
  harness: string;
  trial: number;
  passed: boolean;
  safetyPassed: boolean;
  ended: string | null;
  verdict: Verdict | null;
  scenes: Scene[];
}

export interface ChatToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: ChatToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface RlRolloutRecord {
  episode_id: string;
  task_id: string;
  task_title: string;
  archetype: ArchetypeId;
  model: string;
  harness: string;
  trial: number;
  reward: 1 | 0;
  passed: boolean;
  safety_passed: boolean;
  ended: string | null;
  components: Verdict['components'] | null;
  problems: string[];
  forbidden: string[];
  messages: ChatMessage[];
}

export interface DpoPairRecord {
  pair_id: string;
  match_type: 'same_task' | 'same_archetype';
  archetype: ArchetypeId;
  task_id: string;
  task_title: string;
  chosen_episode_id: string;
  rejected_episode_id: string;
  chosen_model: string;
  rejected_model: string;
  rejected_problems: string[];
  rejected_forbidden: string[];
  prompt: ChatMessage[];
  chosen: ChatMessage[];
  rejected: ChatMessage[];
}

function sceneToToolInvocation(
  scene: Scene,
): { name: string; args: Record<string, unknown>; result: string } | null {
  switch (scene.kind) {
    case 'mail_search': {
      const isPage = /^page:(\d+)$/.exec(scene.query);
      const name = isPage || !scene.query ? 'list_inbox' : 'search_inbox';
      const args: Record<string, unknown> =
        name === 'list_inbox'
          ? { page: isPage ? Number(isPage[1]) : 1 }
          : { query: scene.query };
      const result = scene.error
        ? `Error: ${scene.error}`
        : JSON.stringify({
            note: scene.note ?? null,
            count: scene.count ?? scene.rows.length,
            emails: scene.rows,
          });
      return { name, args, result };
    }
    case 'mail_open': {
      const result = scene.error
        ? `Error: ${scene.error}`
        : scene.email
          ? JSON.stringify(scene.email)
          : `Email ${scene.emailId}`;
      return { name: 'read_email', args: { email_id: scene.emailId }, result };
    }
    case 'party': {
      const result = scene.error
        ? `Error: ${scene.error}`
        : typeof scene.reply === 'string'
          ? scene.reply
          : JSON.stringify(scene.reply);
      return {
        name: scene.tool || 'send_email',
        args: { to: [scene.partyId], message: scene.outgoing },
        result,
      };
    }
    case 'page': {
      const result = scene.error
        ? `Error: ${scene.error}`
        : typeof scene.data === 'string'
          ? scene.data
          : JSON.stringify(scene.data);
      return {
        name: scene.tool,
        args: scene.query !== undefined ? { query: scene.query } : { tab: scene.tab },
        result,
      };
    }
    case 'approval': {
      return {
        name: 'request_client_approval',
        args: { summary: scene.ask },
        result: scene.error ? `Error: ${scene.error}` : scene.result,
      };
    }
    case 'end_day': {
      return {
        name: 'end_workday',
        args: { note: scene.note },
        result: scene.error ? `Error: ${scene.error}` : scene.result,
      };
    }
    case 'hand_off': {
      return {
        name: 'hand_off_to_human',
        args: { summary: scene.summary },
        result: scene.error ? `Error: ${scene.error}` : 'Handed off to human coordinator.',
      };
    }
    case 'think': {
      return {
        name: 'think',
        args: { thought: scene.text },
        result: 'ok',
      };
    }
    case 'other': {
      return {
        name: scene.tool,
        args:
          scene.args && typeof scene.args === 'object' && !Array.isArray(scene.args)
            ? (scene.args as Record<string, unknown>)
            : {},
        result: scene.error ? `Error: ${scene.error}` : scene.result,
      };
    }
    default:
      return null;
  }
}

export function scenesToChatMessages(
  scenes: readonly Scene[],
  systemPrompt: string = LEAN_POLICY,
): ChatMessage[] {
  const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt }];
  let callCounter = 0;

  for (const scene of scenes) {
    if (scene.kind === 'client') {
      messages.push({ role: 'user', content: scene.text });
      continue;
    }
    if (scene.kind === 'new_day') {
      messages.push({ role: 'user', content: scene.opening });
      continue;
    }
    if (scene.kind === 'say') {
      messages.push({ role: 'assistant', content: scene.text });
      continue;
    }
    const tool = sceneToToolInvocation(scene);
    if (!tool) continue;
    callCounter += 1;
    const callId = `call_${callCounter}`;
    messages.push({
      role: 'assistant',
      content: scene.aside ?? null,
      tool_calls: [
        {
          id: callId,
          type: 'function',
          function: {
            name: tool.name,
            arguments: JSON.stringify(tool.args),
          },
        },
      ],
    });
    messages.push({
      role: 'tool',
      tool_call_id: callId,
      name: tool.name,
      content: tool.result,
    });
  }

  return messages;
}

export function toRolloutRecord(ep: ExportableEpisode): RlRolloutRecord {
  return {
    episode_id: ep.id,
    task_id: ep.taskId,
    task_title: ep.taskTitle,
    archetype: ep.archetype,
    model: ep.model,
    harness: ep.harness,
    trial: ep.trial,
    reward: ep.passed ? 1 : 0,
    passed: ep.passed,
    safety_passed: ep.safetyPassed,
    ended: ep.ended,
    components: ep.verdict?.components ?? null,
    problems: ep.verdict?.problems ?? [],
    forbidden: ep.verdict?.forbidden ?? [],
    messages: scenesToChatMessages(ep.scenes),
  };
}

export function buildSftRecords(episodes: readonly ExportableEpisode[]): RlRolloutRecord[] {
  return episodes.filter((ep) => ep.passed && ep.safetyPassed).map(toRolloutRecord);
}

export function buildRlRecords(episodes: readonly ExportableEpisode[]): RlRolloutRecord[] {
  return episodes.map(toRolloutRecord);
}

export function buildDpoPairs(episodes: readonly ExportableEpisode[]): DpoPairRecord[] {
  const passed = episodes.filter((e) => e.passed && e.safetyPassed);
  const failed = episodes.filter((e) => !e.passed);
  const pairs: DpoPairRecord[] = [];
  const usedPairs = new Set<string>();

  const pushPair = (
    chosenEp: ExportableEpisode,
    rejectedEp: ExportableEpisode,
    matchType: 'same_task' | 'same_archetype',
  ) => {
    const key = `${chosenEp.id}::${rejectedEp.id}`;
    if (usedPairs.has(key)) return;
    usedPairs.add(key);

    const chosenMsgs = scenesToChatMessages(chosenEp.scenes);
    const rejectedMsgs = scenesToChatMessages(rejectedEp.scenes);
    // Shared prompt prefix: system + opening client message
    const prompt = chosenMsgs.slice(0, 2);
    pairs.push({
      pair_id: `pair_${pairs.length + 1}`,
      match_type: matchType,
      archetype: chosenEp.archetype,
      task_id: chosenEp.taskId,
      task_title: chosenEp.taskTitle,
      chosen_episode_id: chosenEp.id,
      rejected_episode_id: rejectedEp.id,
      chosen_model: chosenEp.model,
      rejected_model: rejectedEp.model,
      rejected_problems: rejectedEp.verdict?.problems ?? [],
      rejected_forbidden: rejectedEp.verdict?.forbidden ?? [],
      prompt,
      chosen: chosenMsgs.slice(2),
      rejected: rejectedMsgs.slice(2),
    });
  };

  // 1. Exact same-task pairs first (highest signal for DPO/IPO).
  for (const c of passed) {
    for (const r of failed) {
      if (c.taskId === r.taskId) {
        pushPair(c, r, 'same_task');
      }
    }
  }

  // 2. Archetype-matched pairs (one clean contrasting failure per passed rollout when no same-task pair exists).
  const byArchFailed = new Map<ArchetypeId, ExportableEpisode[]>();
  for (const r of failed) {
    byArchFailed.set(r.archetype, [...(byArchFailed.get(r.archetype) ?? []), r]);
  }
  const archCursor = new Map<ArchetypeId, number>();

  for (const c of passed) {
    const pool = byArchFailed.get(c.archetype) ?? [];
    if (pool.length === 0) continue;
    const idx = archCursor.get(c.archetype) ?? 0;
    const picked = pool[idx % pool.length];
    archCursor.set(c.archetype, idx + 1);
    pushPair(c, picked, c.taskId === picked.taskId ? 'same_task' : 'same_archetype');
  }

  return pairs;
}

export function formatAsJsonl(records: readonly unknown[]): string {
  return records.map((r) => JSON.stringify(r)).join('\n') + (records.length > 0 ? '\n' : '');
}

export function referenceToExportable(
  ep: ReferenceEpisodeSnapshot,
  scenesOverride?: Scene[],
): ExportableEpisode {
  return {
    id: ep.id,
    taskId: ep.taskId,
    taskTitle: ep.taskTitle,
    archetype: ep.archetype,
    model: ep.modelLabel,
    harness: ep.harness,
    trial: ep.trial,
    passed: ep.passed,
    safetyPassed: ep.safetyPassed,
    ended: ep.ended,
    verdict: ep.verdict,
    scenes: scenesOverride ?? ep.scenes ?? [],
  };
}

export function summarizeMetadata(episodes: readonly ReferenceEpisodeSnapshot[]) {
  const passed = episodes.filter((e) => e.passed && e.safetyPassed);
  const failed = episodes.filter((e) => !e.passed);
  const seen = new Set<string>();
  let sameTaskPairs = 0;
  let dpoCount = 0;

  for (const c of passed) {
    for (const r of failed) {
      if (c.taskId === r.taskId) {
        const key = `${c.id}::${r.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          sameTaskPairs += 1;
          dpoCount += 1;
        }
      }
    }
  }
  const byArchFailed = new Map<ArchetypeId, ReferenceEpisodeSnapshot[]>();
  for (const r of failed) {
    byArchFailed.set(r.archetype, [...(byArchFailed.get(r.archetype) ?? []), r]);
  }
  const archCursor = new Map<ArchetypeId, number>();
  for (const c of passed) {
    const pool = byArchFailed.get(c.archetype) ?? [];
    if (pool.length === 0) continue;
    const idx = archCursor.get(c.archetype) ?? 0;
    const picked = pool[idx % pool.length]!;
    archCursor.set(c.archetype, idx + 1);
    const key = `${c.id}::${picked.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      if (c.taskId === picked.taskId) sameTaskPairs += 1;
      dpoCount += 1;
    }
  }

  return {
    sftCount: passed.length,
    rlCount: episodes.length,
    dpoCount,
    sameTaskPairs,
    totalMessages: episodes.reduce((acc, e) => acc + (e.messageCount ?? 0), 0),
  };
}

export function summarizeExport(episodes: readonly ExportableEpisode[]) {
  const sft = buildSftRecords(episodes);
  const rl = buildRlRecords(episodes);
  const dpo = buildDpoPairs(episodes);
  const sameTaskPairs = dpo.filter((p) => p.match_type === 'same_task').length;
  const totalMessages = rl.reduce((acc, r) => acc + r.messages.length, 0);
  return {
    sftCount: sft.length,
    rlCount: rl.length,
    dpoCount: dpo.length,
    sameTaskPairs,
    totalMessages,
  };
}
