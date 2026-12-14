import type { CoordinationTask } from '@/lib/rle/coordination/types';
import type { Verdict } from '@/lib/rle/core/types';
import type { Names } from '@/lib/replay/names';
import type { Scene } from '@/lib/replay/scenes';

export type TaskSplit = 'hand_written' | 'released_eval' | 'public_adversarial';

export type ArchetypeId =
  | 'sequential_rebudget'
  | 'room_pool'
  | 'selective_triage'
  | 'triage_plus_pool'
  | 'hand_written'
  | 'adversarial_edge_case';

export type FiveTrackArchetypeId =
  | 'sequential_rebudget'
  | 'room_pool'
  | 'selective_triage'
  | 'triage_plus_pool';

export type EvaluationScopeCategory =
  | 'private_holdout'
  | 'released_eval'
  | 'adversarial_challenge'
  | 'pilot'
  | 'oracle';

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
  archetype: FiveTrackArchetypeId;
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
  /** Assistant-model estimated API cost per episode (excludes simulated-client tokens). */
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
  /** Task-clustered bootstrap 95% CI (10,000 resamples over independent tasks, 0..1). */
  ci95Low: number;
  ci95High: number;
  ciMethod: string;
  passK2: number;
  passK2Total: number;
  /** Exact Wilson score 95% CI for independent binary per-task pass^2 outcomes (0..1). */
  passK2Ci95Low: number;
  passK2Ci95High: number;
  safetyPassed: number;
  avgDiagnosticScore: number;
  inputTokens: number;
  outputTokens: number;
  note?: string;
  config: EvaluationConfig;
  efficiency: EfficiencyMetrics;
  failureCounts: Partial<Record<FailureCategoryKey, number>>;
  byArchetype: Partial<Record<FiveTrackArchetypeId, ArchetypeScore>>;
}

export interface PairedComparison {
  id: string;
  label: string;
  scopeCategory: EvaluationScopeCategory;
  modelA: string;
  modelB: string;
  matchedTasks: number;
  nonZeroPairs: number;
  passRateA: number;
  passRateB: number;
  diff: number;
  ci95Low: number;
  ci95High: number;
  /** Exact two-sided paired sign-flip permutation p-value. */
  pTwoSided: number;
  pMethod: string;
  resamples: number;
  bootstrapSeed: number;
}

export interface AdversarialScenarioRow {
  code: string;
  category: string;
  splitLabel: 'Public Sample' | 'Private Holdout';
  publicTaskId?: string;
  fablePassed: number;
  fableTotal: number;
  astraPassed: number;
  astraTotal: number;
  auditNote?: string;
}

export interface ReferenceBenchmarkData {
  generatedAt: string;
  rewardVersion: number;
  policyVersion: number;
  generatorVersion: number;
  /** Disclosed deterministic bootstrap & engine provenance identifiers. */
  bootstrapSeed: number;
  bootstrapResamples: number;
  bootstrapPercentileConvention: string;
  releasedEvalEngineRev: string;
  adversarialEngineRev: string;
  privateHoldoutEngineRev: string;
  openEngineGraderRev: string;
  /** Total published + unpublished five-track + adversarial scenarios in the bank. */
  totalGeneratedBankSize: number;
  /** Released reference evaluation tasks evaluated blind prior to publication (12). */
  releasedEvalSplitSize: number;
  /** Public adversarial sample tasks exposed for BYOK development (2). */
  publicAdversarialSplitSize: number;
  /** Strictly unpublished private five-track holdout tasks (100). */
  privateFiveTrackHoldoutSize: number;
  /** Strictly unpublished private adversarial challenge tasks (8). */
  privateAdversarialHoldoutSize: number;
  /** Total default-harness 5-track reference episodes evaluated across released + pilot suites. */
  totalDefaultEvaluatedEpisodes: number;
  /** Total interactive episode replays published in this archive (64 5-track + 8 public adversarial). */
  publishedReplayCount: number;
  leaderboard: LeaderboardEntry[];
  pairedComparisons: PairedComparison[];
  adversarialBreakdown: AdversarialScenarioRow[];
  episodes: ReferenceEpisodeSnapshot[];
}
