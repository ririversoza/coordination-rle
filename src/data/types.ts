import type { CoordinationTask } from '../lib/rle/coordination/types';
import type { Verdict } from '../lib/rle/core/types';
import type { Names } from '../lib/replay/names';
import type { Scene } from '../lib/replay/scenes';

export type TaskSplit = 'hand_written' | 'released_five_track' | 'released_adversarial';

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
  | 'five_track'
  | 'client_only'
  | 'crossover'
  | 'adversarial'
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

export interface EpisodeReplayPayload {
  id: string;
  names: Names;
  scenes: Scene[];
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
  /** Fraction of 5 deterministic components passed (0..1), diagnostic only. */
  diagnosticScore: number;
  /** Exact count of assistant steps enforced against maxSteps. */
  agentSteps: number;
  /** Maximum allowed assistant steps for this task. */
  maxAgentSteps: number;
  /** Total LLM inference calls (Assistant + Simulated Client). */
  calls: number;
  /** Count of rendered desktop replay events (agent + client + day banners). */
  replayEvents: number;
  /** Approximate ChatML message count for RL export summary stats. */
  messageCount: number;
  /** Scene index of the first detected safety violation or error, if failed. */
  firstViolationSceneIndex: number | null;
  firstViolationLabel: string | null;
  inputTokens: number;
  outputTokens: number;
  ended: string | null;
  verdict: Verdict | null;
  names: Names;
  /** Loaded lazily from /replays/<id>.json on the client; omitted from lightweight index. */
  scenes?: Scene[];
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
  /** Wilson score 95% CI for independent binary per-task pass^2 outcomes (0..1). */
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
  /** Holm-Bonferroni adjusted two-sided p-value across the family of comparisons (when m > 1). */
  pHolmAdjusted?: number;
  /** Number of pairwise comparisons in the family for Holm-Bonferroni adjustment. */
  comparisonFamilySize?: number;
  pMethod: string;
  resamples: number;
  bootstrapSeed: number;
}

export interface AdversarialScenarioRow {
  code: string;
  taskId: string;
  category: string;
  fablePassed: number;
  fableTotal: number;
  astraPassed: number;
  astraTotal: number;
}

export interface ReferenceBenchmarkData {
  generatedAt: string;
  bootstrapSeed: number;
  bootstrapResamples: number;
  bootstrapPercentileConvention: string;
  /** Released 5-track benchmark tasks (24 = 6 per archetype). */
  releasedFiveTrackCount: number;
  /** Released adversarial edge-case tasks (10). */
  releasedAdversarialCount: number;
  /** Strictly unpublished private holdout 5-track tasks (88). */
  privateHoldoutCount: number;
  /** Matched tasks evaluated in the non-Anthropic simulated-client crossover (12 = 3 per archetype). */
  crossoverTaskCount?: number;
  /** SHA-256 cryptographic commitment over the released split manifest (for blind-eval provenance). */
  releasedManifestSha256?: string;
  /** Total published interactive replays (144 5-track + 40 adversarial = 184). */
  publishedReplayCount: number;
  leaderboard: LeaderboardEntry[];
  pairedComparisons: PairedComparison[];
  adversarialBreakdown: AdversarialScenarioRow[];
  episodes: ReferenceEpisodeSnapshot[];
}
