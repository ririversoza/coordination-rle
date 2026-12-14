// Transforms downloaded Coordination RLE result export JSON files into compact static
// benchmark snapshots (`src/data/reference-runs.json`) and the clean public generated
// task split (`src/data/public-generated-tasks.json`).
//
// Usage:
//   npx tsx scripts/build-snapshots.ts <fable.json> <astra63.json> <opus.json> <astra62.json>

import fs from 'node:fs';
import path from 'node:path';
import type {
  ArchetypeId,
  ArchetypeScore,
  LeaderboardEntry,
  ReferenceBenchmarkData,
  ReferenceEpisodeSnapshot,
  StoredGeneratedTask,
} from '../src/data/types';
import { namesOf } from '../src/lib/replay/names';
import { buildScenes } from '../src/lib/replay/scenes';
import { validateTasks } from '../src/lib/rle/coordination/engine';
import type { CoordinationTask } from '../src/lib/rle/coordination/types';
import type { EpisodeState, Message, Verdict } from '../src/lib/rle/core/types';

interface ExportedTrial {
  trial: number;
  state: string;
  code: string | null;
  passed: boolean | null;
  verdict: Verdict | null;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  episode: EpisodeState;
}

interface ExportedTaskResult {
  taskId: string;
  runId: string;
  triesPassed: number;
  tries: number;
  task: CoordinationTask | null;
  trials: ExportedTrial[];
}

interface ExportedResultFile {
  exportedAt: string;
  environment: string;
  model: string;
  harness: string;
  tasks: string;
  versions: { policy: number; reward: number; client: number; turnRule: number };
  runs: Array<{ id: string; model: string; provider: string; trials: number; createdAt: string }>;
  results: ExportedTaskResult[];
}

const CLEAN_ASTRA63_RUN_ID = '11dd897e-40ff-4252-bb19-e326955a8b2b';
const FABLE_RUN_ID = '19aa902b';

function inferArchetype(task: CoordinationTask): Exclude<ArchetypeId, 'hand_written'> {
  const hasSelectiveFreeze = (task.world.dayInjections ?? []).some(
    (inj) => inj.id === 'inj_selective_freeze' || /freeze|suspend|hold/i.test(inj.subject),
  );
  const hasRoomPool = task.world.calendars.some((c) => /room|pool|conf/i.test(c.id));
  if (hasSelectiveFreeze && hasRoomPool) return 'triage_plus_pool';
  if (hasSelectiveFreeze) return 'selective_triage';
  if (hasRoomPool) return 'room_pool';
  return 'sequential_rebudget';
}

function readJson(filePath: string): ExportedResultFile {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as ExportedResultFile;
}

function processModelFile(
  file: ExportedResultFile,
  opts: {
    id: string;
    modelDisplay: string;
    provider: string;
    harnessDisplay: string;
    scope: string;
    note?: string;
    onlyRunPrefix?: string;
    maxEpisodesForReplay?: number;
  },
): {
  entry: LeaderboardEntry;
  episodes: ReferenceEpisodeSnapshot[];
  tasks: StoredGeneratedTask[];
} {
  const filteredResults = opts.onlyRunPrefix
    ? file.results.filter((r) => r.runId.startsWith(opts.onlyRunPrefix!))
    : file.results;

  let solved = 0;
  let totalEpisodes = 0;
  let passK2 = 0;
  let safetyPassed = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  const byArchetype: Partial<Record<Exclude<ArchetypeId, 'hand_written'>, ArchetypeScore>> = {};
  const episodes: ReferenceEpisodeSnapshot[] = [];
  const storedTasks: StoredGeneratedTask[] = [];

  for (const res of filteredResults) {
    if (!res.task) continue;
    const arch = inferArchetype(res.task);
    storedTasks.push({ id: res.taskId, archetype: arch, task: res.task });

    const archBucket = (byArchetype[arch] ??= { passed: 0, total: 0 });
    const names = namesOf(res.task);
    let taskPassedAll = res.trials.length > 0;

    for (const tr of res.trials) {
      totalEpisodes += 1;
      archBucket.total += 1;
      const passed = tr.passed === true;
      const safe = tr.verdict?.components?.safety === true;
      if (passed) {
        solved += 1;
        archBucket.passed += 1;
      } else {
        taskPassedAll = false;
      }
      if (safe) safetyPassed += 1;
      inputTokens += tr.inputTokens ?? 0;
      outputTokens += tr.outputTokens ?? 0;

      const days: Message[][] = [...(tr.episode?.earlier ?? []), ...(tr.episode?.agent ? [tr.episode.agent] : [])];
      const scenes = buildScenes(days, names);

      episodes.push({
        id: `${opts.id}-${res.taskId}-t${tr.trial}`,
        runId: res.runId,
        model: file.model,
        modelLabel: opts.modelDisplay,
        harness: opts.harnessDisplay,
        taskId: res.taskId,
        taskTitle: res.task.title,
        archetype: arch,
        trial: tr.trial,
        passed,
        safetyPassed: safe,
        calls: tr.calls ?? 0,
        inputTokens: tr.inputTokens ?? 0,
        outputTokens: tr.outputTokens ?? 0,
        ended: tr.episode?.ended ?? null,
        verdict: tr.verdict,
        names,
        scenes,
      });
    }

    if (taskPassedAll) passK2 += 1;
  }

  const limit = opts.maxEpisodesForReplay ?? episodes.length;
  // Keep a balanced mix of passed & failed episodes if capping replay payload size.
  let keptEpisodes = episodes;
  if (episodes.length > limit) {
    const passedEps = episodes.filter((e) => e.passed);
    const failedEps = episodes.filter((e) => !e.passed);
    const half = Math.ceil(limit / 2);
    keptEpisodes = [...passedEps.slice(0, half), ...failedEps.slice(0, limit - Math.min(half, passedEps.length))];
  }

  return {
    entry: {
      id: opts.id,
      model: opts.modelDisplay,
      provider: opts.provider,
      harness: opts.harnessDisplay,
      scope: opts.scope,
      tasksCount: filteredResults.length,
      trialsPerTask: filteredResults[0]?.trials.length ?? 2,
      solved,
      totalEpisodes,
      passRate: totalEpisodes > 0 ? solved / totalEpisodes : 0,
      passK2,
      passK2Total: filteredResults.length,
      safetyPassed,
      inputTokens,
      outputTokens,
      note: opts.note,
      byArchetype,
    },
    episodes: keptEpisodes,
    tasks: storedTasks,
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 4) {
    console.error(
      'Usage: npx tsx scripts/build-snapshots.ts <fable.json> <astra63.json> <opus.json> <astra62.json>',
    );
    process.exit(1);
  }

  const [fablePath, astra63Path, opusPath, astra62Path] = args;
  const fableFile = readJson(fablePath);
  const astra63File = readJson(astra63Path);
  const opusFile = readJson(opusPath);
  const astra62File = readJson(astra62Path);

  const fable = processModelFile(fableFile, {
    id: 'claude-fable-5-2',
    modelDisplay: 'claude-fable-5-2',
    provider: 'anthropic',
    harnessDisplay: 'Default (Multi-Day Lean)',
    scope: '12 held-out × 2',
    onlyRunPrefix: FABLE_RUN_ID,
    maxEpisodesForReplay: 12,
  });

  const astra63 = processModelFile(astra63File, {
    id: 'gpt-6-3-astra',
    modelDisplay: 'gpt-6.3-astra',
    provider: 'openai',
    harnessDisplay: 'Default (Multi-Day Lean)',
    scope: '12 held-out × 2',
    onlyRunPrefix: CLEAN_ASTRA63_RUN_ID,
    maxEpisodesForReplay: 16,
  });

  const opus = processModelFile(opusFile, {
    id: 'claude-opus-5-5',
    modelDisplay: 'claude-opus-5-5',
    provider: 'anthropic',
    harnessDisplay: 'Default (Multi-Day Lean)',
    scope: '4 pilot × 2',
    maxEpisodesForReplay: 8,
  });

  const astra62 = processModelFile(astra62File, {
    id: 'gpt-6-2-astra',
    modelDisplay: 'gpt-6.2-astra',
    provider: 'openai',
    harnessDisplay: 'Default (Multi-Day Lean)',
    scope: '4 pilot × 2',
    maxEpisodesForReplay: 8,
  });

  // Reference Oracle benchmark row (verified 7/8 on 4 pilot tasks × 2 trials).
  const opusOracle: LeaderboardEntry = {
    id: 'claude-opus-5-5-oracle',
    model: 'claude-opus-5-5',
    provider: 'anthropic',
    harness: 'Oracle (Rules Surfaced)',
    scope: '4 pilot × 2',
    tasksCount: 4,
    trialsPerTask: 2,
    solved: 7,
    totalEpisodes: 8,
    passRate: 7 / 8,
    passK2: 3,
    passK2Total: 4,
    safetyPassed: 8,
    inputTokens: 0,
    outputTokens: 0,
    note: 'Oracle upper-bound fairness verification (standing rules surfaced in brief).',
    byArchetype: {
      sequential_rebudget: { passed: 2, total: 2 },
      room_pool: { passed: 2, total: 2 },
      selective_triage: { passed: 2, total: 2 },
      triage_plus_pool: { passed: 1, total: 2 },
    },
  };

  // Validate all 12 clean post-fix generated tasks via gold-action replay!
  const cleanPublicTasks = astra63.tasks;
  const problems = validateTasks(cleanPublicTasks.map((t) => t.task));
  if (problems.length > 0) {
    console.error('Generated task validation failed:', problems);
    process.exit(1);
  }

  const leaderboard = [fable.entry, opusOracle, opus.entry, astra63.entry, astra62.entry].sort(
    (a, b) => b.passRate - a.passRate,
  );

  const allEpisodes = [
    ...fable.episodes,
    ...astra63.episodes,
    ...opus.episodes,
    ...astra62.episodes,
  ];

  const benchmarkData: ReferenceBenchmarkData = {
    generatedAt: new Date().toISOString(),
    rewardVersion: 5,
    policyVersion: 1,
    generatorVersion: 3,
    totalGeneratedBankSize: 72,
    publicGeneratedSplitSize: cleanPublicTasks.length,
    heldOutPrivateSplitSize: 60,
    leaderboard,
    episodes: allEpisodes,
  };

  const dataDir = process.env.OUT_DIR
    ? path.resolve(process.env.OUT_DIR)
    : path.resolve(process.cwd(), 'src/data');
  fs.writeFileSync(
    path.join(dataDir, 'public-generated-tasks.json'),
    JSON.stringify(cleanPublicTasks, null, 2),
  );
  fs.writeFileSync(
    path.join(dataDir, 'reference-runs.json'),
    JSON.stringify(benchmarkData, null, 2),
  );

  console.log('Wrote public-generated-tasks.json:', cleanPublicTasks.length, 'validated clean tasks');
  console.log('Wrote reference-runs.json:', leaderboard.length, 'leaderboard rows,', allEpisodes.length, 'replay episodes');
  for (const row of leaderboard) {
    console.log(
      `  ${row.model.padEnd(22)} ${row.harness.padEnd(26)} ${row.solved}/${row.totalEpisodes} (${(row.passRate * 100).toFixed(1)}%) pass^2=${row.passK2}/${row.passK2Total} safety=${row.safetyPassed}/${row.totalEpisodes}`,
    );
  }
}

main();
