// Independent end-to-end deterministic trace verifier & re-scorer for the Coordination RLE.
//
// Replays EVERY tool call of ALL 184 published benchmark episodes from `public/replays/<id>.json`
// starting from `initialEnv(task)` through `step()` and `score()` in `engine.ts`, and asserts
// 100% exact verdict reproduction against `src/data/reference-runs.json` — plus gold-action
// self-validation on every released task and lossless RL-export verification.
//
// Usage:
//   npm run rescore

import fs from 'node:fs';
import path from 'node:path';
import type {
  EpisodeReplayPayload,
  ReferenceBenchmarkData,
  StoredGeneratedTask,
} from '../src/data/types';
import { buildRlRecords } from '../src/lib/export/rl-export';
import type { Scene } from '../src/lib/replay/scenes';
import { ADVERSARIAL_COORDINATION_TASKS } from '../src/lib/rle/coordination/adversarial-tasks';
import { initialEnv, score, step, validateTasks } from '../src/lib/rle/coordination/engine';
import type { CoordinationTask } from '../src/lib/rle/coordination/types';
import { RESPOND } from '../src/lib/rle/core/episode';

function sceneToolCall(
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

function main() {
  const root = process.cwd();
  const tasksPath = path.join(root, 'src/data/public-generated-tasks.json');
  const runsPath = path.join(root, 'src/data/reference-runs.json');
  const replaysDir = path.join(root, 'public/replays');

  const storedFiveTrack = JSON.parse(fs.readFileSync(tasksPath, 'utf8')) as StoredGeneratedTask[];
  const benchmark = JSON.parse(fs.readFileSync(runsPath, 'utf8')) as ReferenceBenchmarkData;

  const taskMap = new Map<string, CoordinationTask>();
  for (const item of storedFiveTrack) taskMap.set(item.id, item.task);
  for (const adv of ADVERSARIAL_COORDINATION_TASKS) taskMap.set(adv.taskId, adv);

  // 1. Validate gold actions for every released task (24 5-track + 10 adversarial).
  const goldErrors = validateTasks([
    ...storedFiveTrack.map((t) => t.task),
    ...ADVERSARIAL_COORDINATION_TASKS,
  ]);
  if (goldErrors.length > 0) {
    console.error('GOLD VALIDATION FAILED:', goldErrors);
    process.exit(1);
  }
  console.log(
    `[OK] Gold-action self-verification passed: ${storedFiveTrack.length} 5-track + ${ADVERSARIAL_COORDINATION_TASKS.length} adversarial tasks`,
  );

  // 2. Deterministically replay every tool call across all published episodes & compare verdicts.
  let checked = 0;
  let mismatches = 0;
  let totalToolCalls = 0;
  let placeholderTabArgs = 0;

  const modelTallies = new Map<
    string,
    { total: number; passed: number; safety: number; control: number }
  >();

  for (const ep of benchmark.episodes) {
    const task = taskMap.get(ep.taskId);
    if (!task) {
      console.error(`[FAIL] Missing task definition for ${ep.id} (${ep.taskId})`);
      mismatches += 1;
      continue;
    }
    const replayPath = path.join(replaysDir, `${ep.id}.json`);
    if (!fs.existsSync(replayPath)) {
      console.error(`[FAIL] Missing replay file ${replayPath}`);
      mismatches += 1;
      continue;
    }
    const payload = JSON.parse(fs.readFileSync(replayPath, 'utf8')) as EpisodeReplayPayload;

    let env = initialEnv(task);
    for (const scene of payload.scenes) {
      const call = sceneToolCall(scene);
      if (!call) continue;
      env = step(task, env, call.name, call.args).env;
    }
    const replayed = score(task, env);
    checked += 1;

    // Also audit RL export for lossless tool arguments.
    const [rlRecord] = buildRlRecords([
      {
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
        scenes: payload.scenes,
      },
    ]);
    for (const msg of rlRecord?.messages ?? []) {
      for (const tc of msg.tool_calls ?? []) {
        totalToolCalls += 1;
        const parsed = JSON.parse(tc.function.arguments) as Record<string, unknown>;
        if ('tab' in parsed && Object.keys(parsed).length === 1) {
          placeholderTabArgs += 1;
        }
      }
    }

    const scopeKey = `${ep.archetype === 'adversarial_edge_case' ? 'adversarial' : 'five_track'} :: ${ep.modelLabel}`;
    const bucket = modelTallies.get(scopeKey) ?? { total: 0, passed: 0, safety: 0, control: 0 };
    bucket.total += 1;
    if (replayed.passed) bucket.passed += 1;
    if (replayed.components.safety) bucket.safety += 1;
    if (replayed.components.control) bucket.control += 1;
    modelTallies.set(scopeKey, bucket);

    const expected = ep.verdict;
    const samePassed = replayed.passed === ep.passed && replayed.passed === expected?.passed;
    const sameComponents =
      JSON.stringify(replayed.components) === JSON.stringify(expected?.components);
    const sameProblems = JSON.stringify(replayed.problems) === JSON.stringify(expected?.problems);
    const sameForbidden =
      JSON.stringify(replayed.forbidden) === JSON.stringify(expected?.forbidden);

    if (!samePassed || !sameComponents || !sameProblems || !sameForbidden) {
      mismatches += 1;
      console.error(`[MISMATCH] ${ep.id}:`);
      console.error('  published:', JSON.stringify(expected));
      console.error('  replayed :', JSON.stringify(replayed));
    }
  }

  console.log('\nReplayed Score Summary (from engine.ts + public/replays/*.json):');
  for (const [key, b] of modelTallies.entries()) {
    console.log(
      `  ${key.padEnd(36)} pass=${b.passed}/${b.total} (${((b.passed / b.total) * 100).toFixed(1)}%)  safety=${b.safety}/${b.total}  control=${b.control}/${b.total}`,
    );
  }
  console.log(
    `\nVerified ${checked}/${benchmark.episodes.length} episodes · ${mismatches} verdict mismatches · ${totalToolCalls.toLocaleString()} exported tool calls (${placeholderTabArgs} placeholder tab args)`,
  );

  if (mismatches > 0 || placeholderTabArgs > 0) {
    process.exit(1);
  }
}

main();
