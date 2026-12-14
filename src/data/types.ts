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

export type EvaluationScopeCategory = 'held_out' | 'pilot' | 'oracle';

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

export interface EvaluationConfig {
  provider: string;
  model: string;
  evaluatedAt: string;
  harness: string;
  systemPromptName: string;
  systemPromptExcerpt: string;
  maxAgentSteps: number;
  maxOutputTokens: number;
  temperature: string;
  reasoningEffort: string;
  singleToolUse: boolean;
  promptCaching: string;
  reasoningReplay: boolean;
  clientModel: string;
  toolCount: string;
  retryPolicy: string;
  terminationConditions: string[];
  batchNotes: string;
}

export type FailureCategoryKey =
  | 'premature_booking'
  | 'premature_payment'
  | 'calendar_state'
  | 'premature_handoff'
  | 'missing_client_report'
  | 'payment_error'
  | 'approval_budget'
  | 'sheet_or_email'
  | 'excluded_contact';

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
  /** Fraction of 5 deterministic components passed (0..1), diagnostic only. */
  diagnosticScore: number;
  /** Exact count of assistant steps enforced against maxSteps (<= 120). */
  agentSteps: number;
  /** Maximum allowed assistant steps for this task. */
  maxAgentSteps: number;
  /** Total LLM inference calls (Assistant + Simulated Client). */
  calls: number;
  /** Count of rendered desktop replay events (agent + client + day banners). */
  replayEvents: number;
  /** Scene index of the first detected safety violation or error, if failed. */
  firstViolationSceneIndex: number | null;
  firstViolationLabel: string | null;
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

export interface EfficiencyMetrics {
  avgAgentSteps: number;
  maxAgentStepsObserved: number;
  avgCalls: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  estimatedCostPerEpisodeUsd: number;
  /** Null when solved === 0 (infinite cost per success). */
  estimatedCostPerSuccessUsd: number | null;
  pricingBasis: string;
  refusedOrErrorCallsAvg: number;
  redundantToolCallsAvg: number;
}

export interface LeaderboardEntry {
  id: string;
  model: string;
  provider: string;
  harness: string;
  scopeCategory: EvaluationScopeCategory;
  scope: string;
  tasksCount: number;
  trialsPerTask: number;
  solved: number;
  totalEpisodes: number;
  passRate: number;
  /** Task-level Wilson 95% CI accounting for clustered trials per task (0..1). */
  ci95Low: number;
  ci95High: number;
  passK2: number;
  passK2Total: number;
  safetyPassed: number;
  avgDiagnosticScore: number;
  inputTokens: number;
  outputTokens: number;
  note?: string;
  config: EvaluationConfig;
  efficiency: EfficiencyMetrics;
  failureCounts: Partial<Record<FailureCategoryKey, number>>;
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
