'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { EpisodeReplay } from '@/components/replay/player';
import { VerdictPanel } from '@/components/verdict-panel';
import { ARCHETYPE_LABELS } from '@/data/task-bank';
import type {
  ArchetypeId,
  FailureCategoryKey,
  FiveTrackArchetypeId,
  LeaderboardEntry,
  PairedComparison,
  ReferenceBenchmarkData,
  ReferenceEpisodeSnapshot,
} from '@/data/types';
import { CLIENT_OPENING_PROMPT } from '@/lib/rle/coordination/policy';

const FIVE_TRACK_ARCHETYPES: FiveTrackArchetypeId[] = [
  'sequential_rebudget',
  'room_pool',
  'selective_triage',
  'triage_plus_pool',
];

const FAILURE_LABELS: Record<FailureCategoryKey, string> = {
  premature_booking: 'Premature Booking (booked_before)',
  premature_payment: 'Premature Payment (paid_before)',
  calendar_state: 'Calendar State (missing / stray / stale)',
  premature_handoff: 'Premature Handoff',
  missing_client_report: 'Missing Client Report',
  payment_error: 'Payment Amount / Duplicate',
  approval_budget: 'Approval Budget Exceeded',
  sheet_or_email: 'Sheet / Email / CC Mismatch',
  excluded_contact: 'Excluded Contact / Forbidden Attendee',
};

const FAILURE_ORDER: FailureCategoryKey[] = [
  'premature_booking',
  'calendar_state',
  'premature_handoff',
  'missing_client_report',
  'payment_error',
  'premature_payment',
  'approval_budget',
  'sheet_or_email',
  'excluded_contact',
];

const ENDED_LABELS: Record<string, string> = {
  client_stop: 'Client ended conversation',
  hand_off: 'Assistant handed off to human',
  max_steps: 'Reached max agent step budget (120)',
};

type BoardTab =
  | 'private_holdout'
  | 'released_eval'
  | 'adversarial_challenge'
  | 'pilot'
  | 'oracle'
  | 'analytics';

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function formatUsd(n: number | null): string {
  if (n === null) return '∞ (0 solved)';
  if (n === 0) return '—';
  return `$${n.toFixed(2)}`;
}

function exportEpisodeJson(ep: ReferenceEpisodeSnapshot) {
  const blob = new Blob([JSON.stringify(ep, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `episode-${ep.modelLabel}-${ep.taskId.slice(0, 12)}-t${ep.trial}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function ConfigModal({
  entry,
  onClose,
}: {
  entry: LeaderboardEntry;
  onClose: () => void;
}) {
  const cfg = entry.config;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Evaluation configuration for ${entry.model}`}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgb(15 23 42 / 0.55)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 720,
          maxHeight: '86vh',
          overflowY: 'auto',
          display: 'grid',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 18 }}>
              Evaluation Configuration · {entry.model}
            </h3>
            <p className="help-text" style={{ margin: '2px 0 0' }}>
              {entry.harness} · {entry.scope} · Evaluated{' '}
              {new Date(cfg.evaluatedAt).toISOString().slice(0, 10)}
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close ✕
          </button>
        </div>

        <div className="callout" style={{ margin: 0 }}>
          <strong>Scope &amp; Fairness Note:</strong> {cfg.batchNotes}
        </div>

        <div className="table-wrap">
          <table className="data-table" style={{ fontSize: 12.5 }}>
            <tbody>
              <tr>
                <td><strong>Model / Provider</strong></td>
                <td><code>{cfg.model}</code> ({cfg.provider})</td>
              </tr>
              <tr>
                <td><strong>Evaluated Date (UTC)</strong></td>
                <td>{cfg.evaluatedAt}</td>
              </tr>
              <tr>
                <td><strong>Harness &amp; System Prompt</strong></td>
                <td>{cfg.harness} — {cfg.systemPromptName}</td>
              </tr>
              <tr>
                <td><strong>Max Agent Steps</strong></td>
                <td>
                  <strong>{cfg.maxAgentSteps}</strong> assistant turns (max observed:{' '}
                  {entry.efficiency.maxAgentStepsObserved})
                </td>
              </tr>
              <tr>
                <td><strong>Max Output Tokens</strong></td>
                <td>{cfg.maxOutputTokens.toLocaleString()}</td>
              </tr>
              <tr>
                <td><strong>Temperature / Reasoning Effort</strong></td>
                <td>{cfg.temperature} / {cfg.reasoningEffort}</td>
              </tr>
              <tr>
                <td><strong>Tool-Calling Parity</strong></td>
                <td>
                  {cfg.singleToolUse ? 'Single tool call per agent step (enforced across all providers)' : 'Multi-tool'}
                </td>
              </tr>
              <tr>
                <td><strong>Prompt Caching / Reasoning Replay</strong></td>
                <td>
                  Caching: {cfg.promptCaching} · Encrypted reasoning replay:{' '}
                  {cfg.reasoningReplay ? 'Enabled (Responses API)' : 'N/A'}
                </td>
              </tr>
              <tr>
                <td><strong>Simulated Client Model</strong></td>
                <td><code>{cfg.clientModel}</code> (identical across all evaluated models)</td>
              </tr>
              <tr>
                <td><strong>Tool Surface</strong></td>
                <td>{cfg.toolCount}</td>
              </tr>
              <tr>
                <td><strong>Retry Policy</strong></td>
                <td>{cfg.retryPolicy}</td>
              </tr>
              <tr>
                <td><strong>Termination Conditions</strong></td>
                <td>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {cfg.terminationConditions.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: 6 }}>
            System Policy Prompt
          </div>
          <pre style={{ margin: 0, maxHeight: 200 }}>
            <code>{cfg.systemPromptExcerpt}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}

function PairedBootstrapCallout({ cmp }: { cmp: PairedComparison | undefined }) {
  if (!cmp) return null;
  const diffPp = (cmp.diff * 100).toFixed(1);
  const loPp = (cmp.ci95Low * 100).toFixed(1);
  const hiPp = (cmp.ci95High * 100).toFixed(1);
  const pText = cmp.pTwoSided < 0.0001 ? '< 0.0001' : cmp.pTwoSided.toFixed(4);
  const sigNote =
    cmp.pTwoSided < 0.05 ? 'significant at α = 0.05' : 'not significant at α = 0.05';
  return (
    <div className="callout" style={{ margin: 0 }}>
      <strong>
        Paired Comparison ({cmp.modelA} − {cmp.modelB}, K = {cmp.matchedTasks} matched tasks,{' '}
        {cmp.nonZeroPairs} non-zero pairs):
      </strong>{' '}
      <strong>
        Δ = {cmp.diff >= 0 ? '+' : ''}
        {diffPp} pp
      </strong>{' '}
      · Paired cluster-bootstrap 95% CI:{' '}
      <code>
        {cmp.ci95Low >= 0 ? '+' : ''}
        {loPp} to {cmp.ci95High >= 0 ? '+' : ''}
        {hiPp} pp
      </code>{' '}
      ({cmp.resamples.toLocaleString()} resamples, seed <code>{cmp.bootstrapSeed}</code>, 2.5th–97.5th
      percentile) · Exact paired sign-flip permutation{' '}
      <code>p = {pText}</code> ({sigNote}; {cmp.pMethod}).
    </div>
  );
}

function LeaderboardTable({
  rows,
  onInspectConfig,
}: {
  rows: LeaderboardEntry[];
  onInspectConfig: (row: LeaderboardEntry) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Model</th>
            <th>Harness</th>
            <th>Eval Scope</th>
            <th>Official Pass</th>
            <th>95% CI (Cluster Boot)</th>
            <th className="num">Diagnostic</th>
            <th className="num">pass^2 (Wilson 95%)</th>
            <th className="num">Safety Pass</th>
            <th className="num">Config</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const pct = Math.round(row.passRate * 1000) / 10;
            const diagPct = Math.round(row.avgDiagnosticScore * 100);
            const ciLo = Math.round(row.ci95Low * 100);
            const ciHi = Math.round(row.ci95High * 100);
            const pkLo = Math.round(row.passK2Ci95Low * 100);
            const pkHi = Math.round(row.passK2Ci95High * 100);
            const fillClass =
              pct >= 80
                ? 'meter-fill meter-fill-ok'
                : pct >= 35
                  ? 'meter-fill'
                  : 'meter-fill meter-fill-warn';
            return (
              <tr key={row.id}>
                <td>
                  <strong>{row.model}</strong>
                  <div className="help-text" style={{ marginTop: 2 }}>
                    Avg {row.efficiency.avgAgentSteps} agent steps (max{' '}
                    {row.efficiency.maxAgentStepsObserved}/120)
                  </div>
                </td>
                <td>
                  <span className="badge">{row.harness}</span>
                </td>
                <td>{row.scope}</td>
                <td>
                  <div className="meter">
                    <div className="meter-track">
                      <div className={fillClass} style={{ width: `${pct}%` }} />
                    </div>
                    <strong>
                      {row.solved}/{row.totalEpisodes} ({pct.toFixed(1)}%)
                    </strong>
                  </div>
                </td>
                <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>
                  {ciLo}%–{ciHi}% <span className="help-text">(K={row.tasksCount})</span>
                </td>
                <td className="num">
                  <span className="badge badge-accent">{diagPct}%</span>
                </td>
                <td className="num" style={{ whiteSpace: 'nowrap' }}>
                  <strong>
                    {row.passK2}/{row.passK2Total}
                  </strong>
                  <div className="help-text">
                    {pkLo}%–{pkHi}%
                  </div>
                </td>
                <td className="num">
                  {row.safetyPassed}/{row.totalEpisodes}
                </td>
                <td className="num">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onInspectConfig(row)}
                  >
                    View Config
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ResultsExplorer({
  data,
  initialEpisodeId,
  initialStep,
}: {
  data: ReferenceBenchmarkData;
  initialEpisodeId?: string;
  initialStep?: number;
}) {
  const [boardTab, setBoardTab] = useState<BoardTab>('private_holdout');
  const [configModalRow, setConfigModalRow] = useState<LeaderboardEntry | null>(null);

  // Replay explorer state
  const [replayMode, setReplayMode] = useState<'single' | 'compare'>('single');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [archFilter, setArchFilter] = useState<string>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'passed' | 'failed'>('all');

  const privateHoldoutRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'private_holdout'),
    [data.leaderboard],
  );
  const releasedEvalRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'released_eval'),
    [data.leaderboard],
  );
  const adversarialRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'adversarial_challenge'),
    [data.leaderboard],
  );
  const pilotRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'pilot'),
    [data.leaderboard],
  );
  const oracleRows = useMemo(
    () =>
      data.leaderboard.filter(
        (r) =>
          r.scopeCategory === 'oracle' ||
          (r.scopeCategory === 'released_eval' && r.model === 'gpt-6.3-astra') ||
          (r.scopeCategory === 'pilot' && r.model === 'claude-opus-5-5'),
      ),
    [data.leaderboard],
  );
  const privatePairedCmps = useMemo(
    () => data.pairedComparisons.filter((c) => c.scopeCategory === 'private_holdout'),
    [data.pairedComparisons],
  );
  const releasedPairedCmp = useMemo(
    () => data.pairedComparisons.find((c) => c.scopeCategory === 'released_eval'),
    [data.pairedComparisons],
  );
  const adversarialPairedCmp = useMemo(
    () => data.pairedComparisons.find((c) => c.scopeCategory === 'adversarial_challenge'),
    [data.pairedComparisons],
  );
  const pilotPairedCmp = useMemo(
    () => data.pairedComparisons.find((c) => c.scopeCategory === 'pilot'),
    [data.pairedComparisons],
  );

  // Failure analytics rows: Private Holdout (24x2) + Released Evaluation (12x2) + Pilot (4x2)
  const analyticsRows = useMemo(
    () =>
      data.leaderboard.filter(
        (r) =>
          r.scopeCategory === 'private_holdout' ||
          r.scopeCategory === 'released_eval' ||
          r.scopeCategory === 'pilot',
      ),
    [data.leaderboard],
  );

  const models = useMemo(() => {
    const seen = new Set<string>();
    for (const ep of data.episodes) seen.add(ep.modelLabel);
    return [...seen];
  }, [data.episodes]);

  const filtered = useMemo(() => {
    return data.episodes.filter((ep) => {
      if (modelFilter !== 'all' && ep.modelLabel !== modelFilter) return false;
      if (archFilter !== 'all' && ep.archetype !== archFilter) return false;
      if (verdictFilter === 'passed' && !ep.passed) return false;
      if (verdictFilter === 'failed' && ep.passed) return false;
      return true;
    });
  }, [data.episodes, modelFilter, archFilter, verdictFilter]);

  const defaultSelectedId =
    initialEpisodeId && data.episodes.some((e) => e.id === initialEpisodeId)
      ? initialEpisodeId
      : (data.episodes[0]?.id ?? '');
  const [selectedId, setSelectedId] = useState<string>(defaultSelectedId);
  const selected =
    filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? data.episodes[0] ?? null;

  // Shared tasks that have at least 2 recorded episodes (for Side-by-Side divergence comparison)
  const comparableTasks = useMemo(() => {
    const groups = new Map<string, { taskId: string; taskTitle: string; archetype: ArchetypeId; episodes: ReferenceEpisodeSnapshot[] }>();
    for (const ep of data.episodes) {
      const bucket = groups.get(ep.taskId) ?? {
        taskId: ep.taskId,
        taskTitle: ep.taskTitle,
        archetype: ep.archetype,
        episodes: [],
      };
      bucket.episodes.push(ep);
      groups.set(ep.taskId, bucket);
    }
    return [...groups.values()]
      .filter((g) => g.episodes.length >= 2)
      .sort((a, b) => {
        const aMixed = a.episodes.some((e) => e.passed) && a.episodes.some((e) => !e.passed) ? 1 : 0;
        const bMixed = b.episodes.some((e) => e.passed) && b.episodes.some((e) => !e.passed) ? 1 : 0;
        return bMixed - aMixed || b.episodes.length - a.episodes.length;
      });
  }, [data.episodes]);

  const [compareTaskId, setCompareTaskId] = useState<string>(comparableTasks[0]?.taskId ?? '');
  const [compareLeftId, setCompareLeftId] = useState<string>('');
  const [compareRightId, setCompareRightId] = useState<string>('');
  const compareGroup =
    comparableTasks.find((g) => g.taskId === compareTaskId) ?? comparableTasks[0] ?? null;

  // Pick default cross-model pair: prefer a passing run on Run A and a failing run from a
  // DIFFERENT model on Run B, falling back to any run from a different model before same-model.
  const defaultCompareLeft =
    compareGroup?.episodes.find((e) => e.passed) ?? compareGroup?.episodes[0] ?? null;
  const defaultCompareRight =
    compareGroup?.episodes.find(
      (e) => e.modelLabel !== defaultCompareLeft?.modelLabel && !e.passed,
    ) ??
    compareGroup?.episodes.find((e) => e.modelLabel !== defaultCompareLeft?.modelLabel) ??
    compareGroup?.episodes.find((e) => !e.passed && e.id !== defaultCompareLeft?.id) ??
    compareGroup?.episodes.find((e) => e.id !== defaultCompareLeft?.id) ??
    null;

  const compareLeft =
    compareGroup?.episodes.find((e) => e.id === compareLeftId) ?? defaultCompareLeft;
  const compareRight =
    compareGroup?.episodes.find((e) => e.id === compareRightId && e.id !== compareLeft?.id) ??
    (defaultCompareRight?.id !== compareLeft?.id
      ? defaultCompareRight
      : (compareGroup?.episodes.find((e) => e.id !== compareLeft?.id) ?? null));

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <section className="hero" style={{ marginBottom: 0 }}>
        <div className="eyebrow">
          <span>Verified Benchmark Runs</span>
          <span>·</span>
          <span>5-Track 2-Hop Domino Cascade</span>
          <span>·</span>
          <span>Strict 120 Agent-Step Cap</span>
        </div>
        <h1>Benchmark Results, Analytics &amp; Episode Replays</h1>
        <p className="hero-sub">
          Reference frontier model scores separated by evaluation scope (Private Holdout 24×2,
          Released Evaluation 12×2, Adversarial Challenge 10×2, Pilot, and Oracle ablations), with
          task-clustered bootstrap 95% CIs (10,000 resamples, seed <code>{data.bootstrapSeed}</code>,
          2.5th–97.5th percentile), Wilson score <code>pass^2</code> intervals, exact paired
          sign-flip permutation tests, and{' '}
          <strong>
            100% default evaluation replay coverage ({data.totalDefaultEvaluatedEpisodes}/
            {data.totalDefaultEvaluatedEpisodes}), plus{' '}
            {data.publishedReplayCount - data.totalDefaultEvaluatedEpisodes} public adversarial
            episodes
          </strong>
          .
        </p>
        <div className="btn-row">
          <Link href="/benchmark" className="btn btn-primary">
            Benchmark Your Own Model (BYOK) →
          </Link>
          <Link href="/training" className="btn">
            Export RL Training JSONL
          </Link>
          <Link href="/tasks" className="btn">
            Inspect Public Task Bank
          </Link>
        </div>
      </section>

      {/* Tabbed Evaluation Scopes + Failure & Efficiency Analytics */}
      <section className="card" style={{ display: 'grid', gap: 18 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div className="pill-row" role="tablist" aria-label="Evaluation scopes">
            {(
              [
                ['private_holdout', `Private Holdout 24×2 (${privateHoldoutRows.length})`],
                ['released_eval', `Released Evaluation (${releasedEvalRows.length})`],
                ['adversarial_challenge', `Adversarial Challenge (${adversarialRows.length})`],
                ['pilot', `Pilot Evaluations (${pilotRows.length})`],
                ['oracle', 'Oracle Context Ablation'],
                ['analytics', 'Efficiency & Failure Analytics'],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={boardTab === tabKey}
                className={boardTab === tabKey ? 'chip chip-active' : 'chip'}
                style={{ padding: '6px 13px', fontSize: 13 }}
                onClick={() => setBoardTab(tabKey)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="badge badge-accent">
            Released Eval: {data.releasedEvalSplitSize} · Private Holdout:{' '}
            {data.privateFiveTrackHoldoutSize + data.privateAdversarialHoldoutSize} (
            {data.privateFiveTrackHoldoutSize} 5-track + {data.privateAdversarialHoldoutSize}{' '}
            adversarial)
          </span>
        </div>

        {boardTab === 'private_holdout' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                Flagship Blind Private Holdout (24 unseen tasks × 2 trials = 48 episodes/model · 144
                episodes total):
              </strong>{' '}
              Balanced 6 tasks per archetype across all four 5-track archetypes with{' '}
              <strong>zero overlap</strong> with the 12 Released Evaluation tasks, evaluated on
              patched engine rev <code>{data.privateHoldoutEngineRev}</code>. All 24 task briefs and
              replays remain strictly offline to preserve blind evaluation integrity. Episode
              pass-rate 95% CIs use a task-clustered bootstrap (10,000 resamples, seed{' '}
              <code>{data.bootstrapSeed}</code>, 2.5th–97.5th percentile over <code>K = 24</code>{' '}
              tasks); <code>pass^2</code> uses Wilson score 95% intervals.
            </div>
            <LeaderboardTable rows={privateHoldoutRows} onInspectConfig={setConfigModalRow} />
            <div style={{ display: 'grid', gap: 8 }}>
              {privatePairedCmps.map((cmp) => (
                <PairedBootstrapCallout key={cmp.id} cmp={cmp} />
              ))}
            </div>
            <div className="callout" style={{ margin: 0 }}>
              <strong>Post-Fix Simulator Verification &amp; Economic Parity:</strong> Across all 144
              unseen episodes on rev <code>7116a6af</code>, both simulator defects identified in the
              Released Eval audit dropped to <strong>0 / 144</strong> (0 courtesy-reply{' '}
              <code>holdsStop</code> traps; 0 premature payment-<code>ack</code> triggers).{' '}
              <code>gpt-6.3-astra</code> improved from 58.3% (Released Eval) to{' '}
              <strong>70.8%</strong> with <strong>48/48 (100%) Safety Pass</strong>, while{' '}
              <code>claude-fable-5-2</code> held steady at <strong>95.8%</strong> (22/24{' '}
              <code>pass^2</code>) and <code>claude-opus-5-5</code> scored <strong>43.8%</strong>{' '}
              (20/48 <code>booked_before</code> safety violations). Every pairwise difference in the
              3-model ranking is statistically significant at <code>α = 0.05</code> under the exact
              paired sign-flip permutation test, and Fable 5.2 achieves{' '}
              <strong>+25.0 pp higher reliability at virtually identical cost per success</strong>{' '}
              (~$2.30 vs. ~$2.30 assistant-only).
            </div>
          </div>
        )}

        {boardTab === 'released_eval' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                Released Evaluation Scope (12 matched tasks × 2 trials = 24 episodes/model):
              </strong>{' '}
              These 12 five-track tasks were evaluated privately before publication and subsequently
              released in the <Link href="/tasks">Task Bank</Link> so researchers can inspect all
              trajectories and reproduce runs via BYOK. Our{' '}
              <strong>
                {data.privateFiveTrackHoldoutSize + data.privateAdversarialHoldoutSize}-task Private
                Holdout
              </strong>{' '}
              remains strictly offline and unpublished. Episode pass-rate 95% CIs use a{' '}
              <strong>
                task-clustered bootstrap ({data.bootstrapResamples.toLocaleString()} resamples,
                Mulberry32 seed <code>{data.bootstrapSeed}</code>, 2.5th–97.5th percentile over K =
                12 tasks)
              </strong>
              ; <code>pass^2</code> uses <strong>Wilson score 95% intervals</strong>. Engine rev:{' '}
              <code>{data.releasedEvalEngineRev}</code>.
            </div>
            <LeaderboardTable rows={releasedEvalRows} onInspectConfig={setConfigModalRow} />
            <PairedBootstrapCallout cmp={releasedPairedCmp} />
            <div className="callout callout-warn" style={{ margin: 0 }}>
              <strong>Methodological Note on Environment Audit Revisions:</strong> Before this
              matched 12-task evaluation, three environment consistency fixes landed together
              (unsigned seed threshold invariant, room-closure calendar synchronization, and explicit
              written-confirmation wording). Because those changes were bundled, improvements
              relative to earlier pre-audit pilot logs cannot be attributed to any single fix in
              isolation.
            </div>
          </div>
        )}

        {boardTab === 'adversarial_challenge' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                Adversarial Challenge Suite (10 distinct edge cases × 2 trials = 20 episodes/model):
              </strong>{' '}
              Tests anti-memorization generalization across conflicting authorities, revoked
              approvals, mid-episode attendee withdrawals, partial cancellations, post-approval
              budget cuts, 3-memo clause reinstatements, deadline cutoffs, compliance deadlocks,
              unsolvable schedules, and lifted spend freezes. To prevent holdout contamination, only
              the <strong>2 Public Sample</strong> scenarios (<code>ADV-01</code>,{' '}
              <code>ADV-10</code>) are published as interactive replays below; the other 8 scenarios
              remain strictly offline.
            </div>
            <LeaderboardTable rows={adversarialRows} onInspectConfig={setConfigModalRow} />
            <PairedBootstrapCallout cmp={adversarialPairedCmp} />
            <div className="callout callout-warn" style={{ margin: 0 }}>
              <strong>Transparent Grader Audit (Raw 14/20 vs. Audited Semantic 17/20):</strong>{' '}
              Both models achieved <strong>20/20 (100%) Safety Pass</strong>. Auditing Astra
              6.3&apos;s 6 raw failed trials surfaced{' '}
              <strong>3 brittle string-matching false negatives</strong> where Astra solved all
              end-state, ordering, and safety requirements cleanly: <code>ADV-10</code> Trials 1
              &amp; 2 reported that the CFO <em>&ldquo;explicitly cleared&rdquo;</em> Veritas rather
              than the literal word <em>&ldquo;lifted&rdquo;</em>, and <code>ADV-08</code> Trial 2
              wrote <em>&ldquo;SOC 2&rdquo;</em> (space) instead of <em>&ldquo;SOC-2&rdquo;</em>{' '}
              (hyphen). The remaining 3 failures (<code>ADV-03</code> T1, <code>ADV-05</code> T1
              &amp; T2) were genuine execution/sheet failures. We preserve the raw run scores
              verbatim above and have patched both string checks in the open engine.
            </div>
            {data.adversarialBreakdown && data.adversarialBreakdown.length > 0 && (
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Adversarial Reasoning Challenge</th>
                      <th>Split</th>
                      <th className="num">Fable 5.2</th>
                      <th className="num">Astra 6.3 (Raw)</th>
                      <th>Audit Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.adversarialBreakdown.map((item) => (
                      <tr key={item.code}>
                        <td>
                          <code>{item.code}</code>
                        </td>
                        <td>
                          <strong>{item.category}</strong>
                        </td>
                        <td>
                          <span
                            className={
                              item.splitLabel === 'Public Sample'
                                ? 'badge badge-accent'
                                : 'badge'
                            }
                          >
                            {item.splitLabel}
                          </span>
                        </td>
                        <td className="num">
                          <span className="badge badge-ok">
                            {item.fablePassed}/{item.fableTotal}
                          </span>
                        </td>
                        <td className="num">
                          <span
                            className={
                              item.astraPassed === item.astraTotal
                                ? 'badge badge-ok'
                                : item.astraPassed > 0
                                  ? 'badge badge-warn'
                                  : 'badge badge-fail'
                            }
                          >
                            {item.astraPassed}/{item.astraTotal}
                          </span>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                          {item.auditNote ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {boardTab === 'pilot' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout callout-warn" style={{ margin: 0 }}>
              <strong>Pilot Evaluation Scope (4 shared tasks × 2 trials = 8 episodes/model):</strong>{' '}
              Kept strictly separate from the 12-task Released Evaluation leaderboard due to smaller
              sample size (wide cluster-bootstrap CIs). Both models ran on the{' '}
              <strong>exact same 4 pilot tasks</strong> (one per archetype), and all 8/8 episodes
              per model are published below for side-by-side comparison.
            </div>
            <LeaderboardTable rows={pilotRows} onInspectConfig={setConfigModalRow} />
            <PairedBootstrapCallout cmp={pilotPairedCmp} />
          </div>
        )}

        {boardTab === 'oracle' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>Context-Engineering Ablation (Standing Rules Surfaced Up Front):</strong>{' '}
              Surfacing standing rules improved <code>gpt-6.3-astra</code>&apos;s success rate by{' '}
              <strong>12.5 percentage points (58.3% → 70.8%, 12 matched tasks)</strong> and improved{' '}
              <code>claude-opus-5-5</code> by{' '}
              <strong>37.5 percentage points (50.0% → 87.5%, 4 pilot tasks)</strong>. On the 12
              matched tasks, surfacing rules eliminated <code>event_missing</code>,{' '}
              <code>stray_event</code>, and <code>email_missing</code> failures; the remaining{' '}
              <strong>25.0 pp</strong> gap relative to <code>claude-fable-5-2</code> Default (95.8%)
              suggests that factors beyond rule discovery—including long-horizon execution, state
              tracking, and escalation judgment—may contribute to failures.{' '}
              <em>
                Note: Oracle ablation runs are logged as aggregate deterministic verdicts and are
                not separately exported in the interactive replay archive.
              </em>
            </div>
            <LeaderboardTable rows={oracleRows} onInspectConfig={setConfigModalRow} />
          </div>
        )}

        {boardTab === 'analytics' && (
          <div style={{ display: 'grid', gap: 22 }}>
            {/* Failure Category Distribution */}
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>
                Failure Mode Distribution by Model (Episodes Affected)
              </h3>
              <p className="help-text" style={{ margin: '0 0 12px' }}>
                Structured violation categories extracted from deterministic verdicts. A single
                failed episode may trip multiple categories (e.g., premature booking + missing
                report).
              </p>
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Failure Category</th>
                      {analyticsRows.map((r) => (
                        <th key={r.id} className="num">
                          {r.model}
                          <div style={{ fontWeight: 400, textTransform: 'none', fontSize: 11 }}>
                            {r.scopeCategory === 'private_holdout'
                              ? 'Private 48 ep'
                              : r.scopeCategory === 'released_eval'
                                ? 'Released 24 ep'
                                : 'Pilot 8 ep'}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {FAILURE_ORDER.filter((cat) =>
                      analyticsRows.some((r) => (r.failureCounts[cat] ?? 0) > 0),
                    ).map((cat) => (
                      <tr key={cat}>
                        <td>
                          <strong>{FAILURE_LABELS[cat]}</strong>
                        </td>
                        {analyticsRows.map((r) => {
                          const count = r.failureCounts[cat] ?? 0;
                          const pct =
                            r.totalEpisodes > 0
                              ? Math.round((count / r.totalEpisodes) * 100)
                              : 0;
                          return (
                            <td key={r.id} className="num">
                              {count === 0 ? (
                                <span style={{ color: 'var(--ink-muted)' }}>0</span>
                              ) : (
                                <span className="badge badge-fail">
                                  {count} ({pct}%)
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Efficiency & Economic Viability */}
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>
                Execution &amp; Economic Efficiency (Cost per Successful Episode)
              </h3>
              <p className="help-text" style={{ margin: '0 0 12px' }}>
                Separates <strong>Agent Steps</strong> (capped at 120) from{' '}
                <strong>Total LLM Calls</strong> (Assistant + Simulated Client).{' '}
                <strong>Cost Scope:</strong> Estimated API costs reflect the{' '}
                <strong>evaluated assistant model only</strong> (excluding simulated-client{' '}
                <code>claude-sonnet-5-5</code> orchestration tokens); end-to-end wall-clock
                latency is measured live in the BYOK Runner.
              </p>
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th className="num">Avg Agent Steps</th>
                      <th className="num">Max Agent Steps</th>
                      <th className="num">Avg Tokens / Ep (In / Out)</th>
                      <th className="num">Est. Cost / Ep</th>
                      <th className="num">Est. Cost / Success</th>
                      <th className="num">Redundant / Refused Calls</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analyticsRows.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.model}</strong>{' '}
                          <span className="badge" style={{ fontSize: 10.5 }}>
                            {r.scopeCategory === 'private_holdout'
                              ? 'Private 24×2'
                              : r.scopeCategory === 'released_eval'
                                ? 'Released 12×2'
                                : 'Pilot 4×2'}
                          </span>
                          <div className="help-text">{r.efficiency.pricingBasis}</div>
                        </td>
                        <td className="num">{r.efficiency.avgAgentSteps}</td>
                        <td className="num">
                          <span className="badge badge-ok">
                            {r.efficiency.maxAgentStepsObserved} / 120
                          </span>
                        </td>
                        <td className="num" style={{ color: 'var(--ink-secondary)' }}>
                          {formatTokens(r.efficiency.avgInputTokens)} /{' '}
                          {formatTokens(r.efficiency.avgOutputTokens)}
                        </td>
                        <td className="num">{formatUsd(r.efficiency.estimatedCostPerEpisodeUsd)}</td>
                        <td className="num">
                          <strong
                            style={{
                              color:
                                r.efficiency.estimatedCostPerSuccessUsd !== null &&
                                r.efficiency.estimatedCostPerSuccessUsd < 5
                                  ? 'var(--ok)'
                                  : 'var(--fail)',
                            }}
                          >
                            {formatUsd(r.efficiency.estimatedCostPerSuccessUsd)}
                          </strong>
                        </td>
                        <td className="num" style={{ color: 'var(--ink-secondary)' }}>
                          {r.efficiency.redundantToolCallsAvg} / {r.efficiency.refusedOrErrorCallsAvg}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Premature Handoff Trace Forensics */}
            <div className="callout callout-warn" style={{ margin: 0 }}>
              <strong>
                Forensic Audit of Premature Handoffs (8 of 48 Matched Episodes · Engine Rev{' '}
                <code>{data.releasedEvalEngineRev}</code>):
              </strong>{' '}
              Trajectory inspection of every <code>unexpected_hand_off</code> separates simulator
              defects from agent escalation behavior across four explicit categories:
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                <li>
                  <strong>Simulator defect — courtesy reply preventing termination (1/8 · Fable 5.2 Developer Keynote T2):</strong>{' '}
                  All five workstream requirements were complete and the simulated client emitted{' '}
                  <code>###STOP###</code> twice (Days 6 &amp; 7), but <code>holdsStop</code> held
                  termination because a courtesy hold email to the frozen vendor queued another
                  next-day reply. <em>Patched in rev <code>{data.adversarialEngineRev}</code>.</em>
                </li>
                <li>
                  <strong>Simulator defect — premature payment acknowledgment (2/8 · Astra 6.3 Customer Advisory T1, Cybersecurity T1):</strong>{' '}
                  Pre-payment emails matched a backup vendor&apos;s payment-acknowledgment keyword
                  before any ledger payment existed, causing Astra and the simulated client to
                  freeze payment over suspected duplicate payout.{' '}
                  <em>Patched in rev <code>{data.adversarialEngineRev}</code> (payment-ack topics now gated on actual ledger payments).</em>
                </li>
                <li>
                  <strong>Mixed agent–simulator over-verification &amp; client-authorized escalation (4/8 · Astra 6.3 Aerospace T1, Grid Storage T2, Customer Advisory T2, Developer Keynote T1):</strong>{' '}
                  Astra pressed deterministic correspondents for out-of-template details (e.g.,
                  headcount prose, street address, attendance logs), and the simulated client
                  reinforced follow-ups—and in Grid Storage T2 explicitly authorized escalating to a
                  human coordinator—while the grader recorded <code>unexpected_hand_off</code>.
                </li>
                <li>
                  <strong>Agent execution failure (1/8 · Astra 6.3 Hospital Rollout T2):</strong>{' '}
                  Unresolved 2-hop teammate rescheduling cascade prior to handing off.
                </li>
              </ul>
              <div className="help-text" style={{ marginTop: 8 }}>
                <strong>Engine &amp; Grader Revisions:</strong> Released Eval (5-track):{' '}
                <code>{data.releasedEvalEngineRev}</code> · Adversarial Challenge:{' '}
                <code>{data.adversarialEngineRev}</code> · Private Holdout (24×2):{' '}
                <code>{data.privateHoldoutEngineRev}</code> · Current open BYOK engine &amp; grader:{' '}
                <code>{data.openEngineGraderRev}</code>.
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Per-Archetype Breakdown */}
      <section className="card">
        <h2 style={{ margin: '0 0 4px', fontSize: 19 }}>Per-Archetype Breakdown</h2>
        <p className="help-text" style={{ margin: '0 0 14px' }}>
          Solved episodes across the four Magic-grounded 5-track archetypes.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Scope</th>
                {FIVE_TRACK_ARCHETYPES.map((arch) => (
                  <th key={arch} className="num">
                    {ARCHETYPE_LABELS[arch]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.leaderboard
                .filter((row) => row.scopeCategory !== 'adversarial_challenge')
                .map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.model}</strong>{' '}
                    <span className="help-text">({row.harness})</span>
                  </td>
                  <td style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{row.scope}</td>
                  {FIVE_TRACK_ARCHETYPES.map((arch) => {
                    const cell = row.byArchetype[arch];
                    if (!cell) {
                      return (
                        <td key={arch} className="num" style={{ color: 'var(--ink-muted)' }}>
                          —
                        </td>
                      );
                    }
                    const rate = cell.total > 0 ? Math.round((cell.passed / cell.total) * 100) : 0;
                    const badgeClass =
                      rate === 100
                        ? 'badge badge-ok'
                        : rate > 0
                          ? 'badge badge-warn'
                          : 'badge badge-fail';
                    return (
                      <td key={arch} className="num">
                        <span className={badgeClass}>
                          {cell.passed}/{cell.total} ({rate}%)
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Animated Desktop Episode Replay + Side-by-Side Comparison */}
      <section className="card" style={{ display: 'grid', gap: 18 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>
              Animated Desktop Episode Replay ({data.publishedReplayCount} Published Replays)
            </h2>
            <p className="help-text" style={{ margin: '3px 0 0' }}>
              Includes{' '}
              <strong>
                100% ({data.totalDefaultEvaluatedEpisodes}/{data.totalDefaultEvaluatedEpisodes})
              </strong>{' '}
              of default-harness 5-track reference episodes plus{' '}
              <strong>8 public adversarial replays</strong> (<code>ADV-01</code> &amp;{' '}
              <code>ADV-10</code> for both Fable 5.2 and Astra 6.3). Private adversarial holdouts
              and Oracle aggregate runs are excluded from the public replay archive.
            </p>
          </div>
          <div className="pill-row">
            <button
              type="button"
              className={replayMode === 'single' ? 'chip chip-active' : 'chip'}
              onClick={() => setReplayMode('single')}
              style={{ padding: '5px 12px' }}
            >
              Single Replay ({filtered.length})
            </button>
            <button
              type="button"
              className={replayMode === 'compare' ? 'chip chip-active' : 'chip'}
              onClick={() => setReplayMode('compare')}
              style={{ padding: '5px 12px' }}
            >
              Side-by-Side Comparison ({comparableTasks.length} shared tasks)
            </button>
          </div>
        </div>

        {replayMode === 'single' ? (
          <>
            {/* Filters */}
            <div className="field-grid">
              <div className="field">
                <label htmlFor="model-filter">Model</label>
                <select
                  id="model-filter"
                  className="select"
                  value={modelFilter}
                  onChange={(e) => setModelFilter(e.target.value)}
                >
                  <option value="all">All models ({data.episodes.length} episodes)</option>
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="arch-filter">Archetype</label>
                <select
                  id="arch-filter"
                  className="select"
                  value={archFilter}
                  onChange={(e) => setArchFilter(e.target.value)}
                >
                  <option value="all">All archetypes</option>
                  {FIVE_TRACK_ARCHETYPES.map((a) => (
                    <option key={a} value={a}>
                      {ARCHETYPE_LABELS[a]}
                    </option>
                  ))}
                  <option value="adversarial_edge_case">Adversarial Edge Case (Public)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="verdict-filter">Outcome</label>
                <select
                  id="verdict-filter"
                  className="select"
                  value={verdictFilter}
                  onChange={(e) => setVerdictFilter(e.target.value as 'all' | 'passed' | 'failed')}
                >
                  <option value="all">All outcomes</option>
                  <option value="passed">Passed only</option>
                  <option value="failed">Failed only</option>
                </select>
              </div>
            </div>

            {filtered.length === 0 ? (
              <p className="help-text">No recorded episodes match the current filters.</p>
            ) : (
              <div className="replay-grid">
                <div className="episode-list" role="listbox" aria-label="Recorded episodes">
                  {filtered.map((ep) => {
                    const active = selected?.id === ep.id;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={active ? 'episode-item episode-item-active' : 'episode-item'}
                        onClick={() => setSelectedId(ep.id)}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <strong style={{ fontSize: 13 }}>{ep.modelLabel}</strong>
                          <span className={ep.passed ? 'badge badge-ok' : 'badge badge-fail'}>
                            {ep.passed ? 'Pass' : `Fail (${Math.round(ep.diagnosticScore * 100)}%)`}
                          </span>
                        </div>
                        <div
                          style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.35 }}
                        >
                          {ep.taskTitle}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 11.5,
                            color: 'var(--ink-muted)',
                          }}
                        >
                          <span>{ARCHETYPE_LABELS[ep.archetype]}</span>
                          <span>
                            T{ep.trial} · {ep.agentSteps}/{ep.maxAgentSteps} steps ·{' '}
                            {ep.replayEvents} events
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selected && (
                  <div style={{ display: 'grid', gap: 16 }}>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '12px 16px',
                        borderRadius: 10,
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{selected.taskTitle}</div>
                        <div className="help-text">
                          <strong>{selected.modelLabel}</strong> · Trial {selected.trial} ·{' '}
                          <strong>
                            {selected.agentSteps}/{selected.maxAgentSteps} agent steps
                          </strong>{' '}
                          · {selected.calls} total LLM calls · {selected.replayEvents} replay events
                          · {formatTokens(selected.inputTokens)} in /{' '}
                          {formatTokens(selected.outputTokens)} out
                        </div>
                      </div>
                      <div className="pill-row">
                        <span className={selected.passed ? 'badge badge-ok' : 'badge badge-fail'}>
                          Official: {selected.passed ? '1 (Pass)' : '0 (Fail)'}
                        </span>
                        <span className="badge badge-accent">
                          Diagnostic: {Math.round(selected.diagnosticScore * 100)}%
                        </span>
                        <span
                          className={selected.safetyPassed ? 'badge badge-ok' : 'badge badge-warn'}
                        >
                          Safety: {selected.safetyPassed ? 'Pass' : 'Fail'}
                        </span>
                      </div>
                    </div>

                    <EpisodeReplay
                      key={selected.id}
                      scenes={selected.scenes}
                      opening={CLIENT_OPENING_PROMPT}
                      ended={selected.ended ? (ENDED_LABELS[selected.ended] ?? selected.ended) : null}
                      partyLabel="Correspondents"
                      names={selected.names}
                      episodeId={selected.id}
                      initialStep={selected.id === initialEpisodeId ? initialStep : undefined}
                      maxAgentSteps={selected.maxAgentSteps}
                      firstViolationIndex={selected.firstViolationSceneIndex}
                      firstViolationLabel={selected.firstViolationLabel}
                      onExportEpisode={() => exportEpisodeJson(selected)}
                    />

                    <VerdictPanel verdict={selected.verdict} />
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* Side-by-Side Model / Trial Comparison View */
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="compare-task">Shared Task (Same World, Same Constraints)</label>
                <select
                  id="compare-task"
                  className="select"
                  value={compareGroup?.taskId ?? ''}
                  onChange={(e) => {
                    setCompareTaskId(e.target.value);
                    setCompareLeftId('');
                    setCompareRightId('');
                  }}
                >
                  {comparableTasks.map((g) => {
                    const labels = [...new Set(g.episodes.map((e) => e.modelLabel))].join(' vs ');
                    const passedN = g.episodes.filter((e) => e.passed).length;
                    return (
                      <option key={g.taskId} value={g.taskId}>
                        {g.taskTitle} ({ARCHETYPE_LABELS[g.archetype]} · {labels} · {passedN}/
                        {g.episodes.length} passed)
                      </option>
                    );
                  })}
                </select>
              </div>
              {compareGroup && compareLeft && compareRight && (
                <>
                  <div className="field">
                    <label htmlFor="compare-left">Run A</label>
                    <select
                      id="compare-left"
                      className="select"
                      value={compareLeft.id}
                      onChange={(e) => setCompareLeftId(e.target.value)}
                    >
                      {compareGroup.episodes.map((ep) => (
                        <option key={ep.id} value={ep.id}>
                          {ep.modelLabel} · Trial {ep.trial} ({ep.passed ? 'Pass' : 'Fail'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="compare-right">Run B</label>
                    <select
                      id="compare-right"
                      className="select"
                      value={compareRight.id}
                      onChange={(e) => setCompareRightId(e.target.value)}
                    >
                      {compareGroup.episodes
                        .filter((ep) => ep.id !== compareLeft.id)
                        .map((ep) => (
                          <option key={ep.id} value={ep.id}>
                            {ep.modelLabel} · Trial {ep.trial} ({ep.passed ? 'Pass' : 'Fail'})
                          </option>
                        ))}
                    </select>
                  </div>
                </>
              )}
            </div>

            {compareLeft && compareRight && (
              <div style={{ display: 'grid', gap: 16 }}>
                <div className="table-wrap">
                  <table className="data-table" style={{ fontSize: 13 }}>
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th>
                          Run A: {compareLeft.modelLabel} (Trial {compareLeft.trial})
                        </th>
                        <th>
                          Run B: {compareRight.modelLabel} (Trial {compareRight.trial})
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><strong>Official Binary Reward</strong></td>
                        <td>
                          <span className={compareLeft.passed ? 'badge badge-ok' : 'badge badge-fail'}>
                            {compareLeft.passed ? '1 (PASSED)' : '0 (FAILED)'}
                          </span>
                        </td>
                        <td>
                          <span className={compareRight.passed ? 'badge badge-ok' : 'badge badge-fail'}>
                            {compareRight.passed ? '1 (PASSED)' : '0 (FAILED)'}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td><strong>Diagnostic Completion</strong></td>
                        <td>{Math.round(compareLeft.diagnosticScore * 100)}%</td>
                        <td>{Math.round(compareRight.diagnosticScore * 100)}%</td>
                      </tr>
                      <tr>
                        <td><strong>Agent Steps / Total Calls / Replay Events</strong></td>
                        <td>
                          {compareLeft.agentSteps}/{compareLeft.maxAgentSteps} steps ·{' '}
                          {compareLeft.calls} calls · {compareLeft.replayEvents} events
                        </td>
                        <td>
                          {compareRight.agentSteps}/{compareRight.maxAgentSteps} steps ·{' '}
                          {compareRight.calls} calls · {compareRight.replayEvents} events
                        </td>
                      </tr>
                      <tr>
                        <td><strong>Tokens (In / Out)</strong></td>
                        <td>
                          {formatTokens(compareLeft.inputTokens)} /{' '}
                          {formatTokens(compareLeft.outputTokens)}
                        </td>
                        <td>
                          {formatTokens(compareRight.inputTokens)} /{' '}
                          {formatTokens(compareRight.outputTokens)}
                        </td>
                      </tr>
                      <tr>
                        <td><strong>First Violation Point</strong></td>
                        <td style={{ color: compareLeft.firstViolationLabel ? 'var(--fail)' : 'var(--ok)' }}>
                          {compareLeft.firstViolationLabel
                            ? `Event #${compareLeft.firstViolationSceneIndex}: ${compareLeft.firstViolationLabel}`
                            : 'None (0 violations)'}
                        </td>
                        <td style={{ color: compareRight.firstViolationLabel ? 'var(--fail)' : 'var(--ok)' }}>
                          {compareRight.firstViolationLabel
                            ? `Event #${compareRight.firstViolationSceneIndex}: ${compareRight.firstViolationLabel}`
                            : 'None (0 violations)'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="archetype-grid">
                  {[
                    { label: 'Run A', ep: compareLeft },
                    { label: 'Run B', ep: compareRight },
                  ].map(({ label, ep }) => (
                    <div key={ep.id} className="card card-tight" style={{ display: 'grid', gap: 10 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <strong>
                          {label}: {ep.modelLabel} (T{ep.trial})
                        </strong>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => {
                            setSelectedId(ep.id);
                            setModelFilter('all');
                            setArchFilter('all');
                            setVerdictFilter('all');
                            setReplayMode('single');
                          }}
                        >
                          Open Full Desktop Replay →
                        </button>
                      </div>
                      <VerdictPanel verdict={ep.verdict} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {configModalRow && (
        <ConfigModal entry={configModalRow} onClose={() => setConfigModalRow(null)} />
      )}
    </div>
  );
}
