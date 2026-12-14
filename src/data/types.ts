import type { CoordinationTask } from '@/lib/rle/coordination/types';
import type { Verdict } from '@/lib/rle/core/types';
import type { Names } from '@/lib/replay/names';
import type { Scene } from '@/lib/replay/scenes';

export type TaskSplit = 'hand_written' | 'public_generated';

export type ArchetypeId =
  | 'sequential_rebudget'
  | 'room_pool'
  | 'selective_triage'
  | 'triage_plus_pool'
  | 'hand_written';

export interface PublicTaskSummary {
  id: string;
  title: string;
  split: TaskSplit;
  archetype: ArchetypeId;
  archetypeLabel: string;
  maxSteps: number;
  traps: string[];
  correspondentCount: number;
  calendarCount: number;
  sheetCount: number;
  inboxCount: number;
  clientTimezone: string;
  clientInstruction: string;
}

export interface StoredGeneratedTask {
  id: string;
  archetype: Exclude<ArchetypeId, 'hand_written'>;
  task: CoordinationTask;
}

export interface ReferenceEpisodeSnapshot {
  id: string;
  runId: string;
  model: string;
  modelLabel: string;
  harness: string;
  taskId: string;
  taskTitle: string;
  archetype: ArchetypeId;
  trial: number;
  passed: boolean;
  safetyPassed: boolean;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  ended: string | null;
  verdict: Verdict | null;
  names: Names;
  scenes: Scene[];
}

export interface ArchetypeScore {
  passed: number;
  total: number;
}

export interface LeaderboardEntry {
  id: string;
  model: string;
  provider: string;
  harness: string;
  scope: string;
  tasksCount: number;
  trialsPerTask: number;
  solved: number;
  totalEpisodes: number;
  passRate: number;
  passK2: number;
  passK2Total: number;
  safetyPassed: number;
  inputTokens: number;
  outputTokens: number;
  note?: string;
  byArchetype: Partial<Record<Exclude<ArchetypeId, 'hand_written'>, ArchetypeScore>>;
}

export interface ReferenceBenchmarkData {
  generatedAt: string;
  rewardVersion: number;
  policyVersion: number;
  generatorVersion: number;
  totalGeneratedBankSize: number;
  publicGeneratedSplitSize: number;
  heldOutPrivateSplitSize: number;
  leaderboard: LeaderboardEntry[];
  episodes: ReferenceEpisodeSnapshot[];
}
