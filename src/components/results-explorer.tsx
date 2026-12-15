'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { EpisodeReplay } from '@/components/replay/player';
import { VerdictPanel } from '@/components/verdict-panel';
import { ARCHETYPE_LABELS } from '@/data/task-bank';
import type {
  ArchetypeId,
  EpisodeReplayPayload,
  FailureCategoryKey,
  FiveTrackArchetypeId,
  LeaderboardEntry,
  PairedComparison,
  ReferenceBenchmarkData,
  ReferenceEpisodeSnapshot,
} from '@/data/types';
import type { Scene } from '@/lib/replay/scenes';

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

type BoardTab = 'five_track' | 'client_only' | 'crossover' | 'adversarial' | 'oracle' | 'analytics';

const REPLAY_CACHE = new Map<string, EpisodeReplayPayload>();

function useReplayPayload(episode: ReferenceEpisodeSnapshot | null): {
  scenes: Scene[] | null;
  loading: boolean;
  error: string | null;
} {
  const inlineScenes = episode?.scenes ?? null;
  const cached = episode ? (REPLAY_CACHE.get(episode.id)?.scenes ?? null) : null;
  const [loaded, setLoaded] = useState<{ id: string; scenes: Scene[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!episode || inlineScenes || cached) return;
    let active = true;
    setError(null);
    fetch(`/replays/${encodeURIComponent(episode.id)}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<EpisodeReplayPayload>;
      })
      .then((payload) => {
        REPLAY_CACHE.set(episode.id, payload);
        if (active) setLoaded({ id: episode.id, scenes: payload.scenes });
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load replay');
      });
    return () => {
      active = false;
    };
  }, [episode, inlineScenes, cached]);

  if (!episode) return { scenes: null, loading: false, error: null };
  if (inlineScenes) return { scenes: inlineScenes, loading: false, error: null };
  if (cached) return { scenes: cached, loading: false, error: null };
  if (loaded && loaded.id === episode.id) return { scenes: loaded.scenes, loading: false, error: null };
  return { scenes: null, loading: !error, error };
}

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

function exportEpisodeJson(ep: ReferenceEpisodeSnapshot, scenes: Scene[] | null) {
  const full = scenes ? { ...ep, scenes } : ep;
  const blob = new Blob([JSON.stringify(full, null, 2)], { type: 'application/json' });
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
          <strong>Evaluation Scope:</strong> {cfg.batchNotes}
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
                  {cfg.singleToolUse
                    ? 'Single tool call per agent step (enforced across all providers)'
                    : 'Multi-tool'}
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
  const holmText =
    cmp.pHolmAdjusted !== undefined
      ? cmp.pHolmAdjusted < 0.0001
        ? '< 0.0001'
        : cmp.pHolmAdjusted.toFixed(4)
      : null;
  const effectiveP = cmp.pHolmAdjusted ?? cmp.pTwoSided;
  const sigNote =
    effectiveP < 0.05
      ? 'conditional on these tasks at α = 0.05'
      : 'not significant at α = 0.05';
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
      ({cmp.resamples.toLocaleString()} resamples, seed <code>{cmp.bootstrapSeed}</code>) · Exact
      paired sign-flip permutation{' '}
      <code>p {cmp.pTwoSided < 0.0001 ? pText : `= ${pText}`}</code>
      {holmText !== null && (
        <>
          {' '}
          (Holm-Bonferroni adjusted across {cmp.comparisonFamilySize ?? 3} pairs:{' '}
          <code>p_adj {cmp.pHolmAdjusted! < 0.0001 ? holmText : `= ${holmText}`}</code>)
        </>
      )}{' '}
      · {sigNote}.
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
                    {row.efficiency.maxAgentStepsObserved}/{row.config.maxAgentSteps})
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
  const [boardTab, setBoardTab] = useState<BoardTab>('five_track');
  const [configModalRow, setConfigModalRow] = useState<LeaderboardEntry | null>(null);

  // Replay explorer state
  const [replayMode, setReplayMode] = useState<'single' | 'compare'>('single');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [archFilter, setArchFilter] = useState<string>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'passed' | 'failed'>('all');

  const fiveTrackRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'five_track'),
    [data.leaderboard],
  );
  const clientOnlyRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'client_only'),
    [data.leaderboard],
  );
  const crossoverRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'crossover'),
    [data.leaderboard],
  );
  const adversarialRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'adversarial'),
    [data.leaderboard],
  );
  const oracleRows = useMemo(
    () => data.leaderboard.filter((r) => r.scopeCategory === 'oracle'),
    [data.leaderboard],
  );

  const fiveTrackPairedCmps = useMemo(
    () => data.pairedComparisons.filter((c) => c.scopeCategory === 'five_track'),
    [data.pairedComparisons],
  );
  const clientOnlyPairedCmps = useMemo(
    () => data.pairedComparisons.filter((c) => c.scopeCategory === 'client_only'),
    [data.pairedComparisons],
  );
  const crossoverPairedCmps = useMemo(
    () => data.pairedComparisons.filter((c) => c.scopeCategory === 'crossover'),
    [data.pairedComparisons],
  );
  const adversarialPairedCmp = useMemo(
    () => data.pairedComparisons.find((c) => c.scopeCategory === 'adversarial'),
    [data.pairedComparisons],
  );

  // Prospective 2x2 matched client-only crossover matrix (Anthropic claude-sonnet-5-5 vs OpenAI gpt-6.1-sol)
  const clientOnlyMatrix = useMemo(() => {
    return ['claude-fable-5-2', 'gpt-6.3-astra'].map((model) => {
      const sonnet = clientOnlyRows.find(
        (r) => r.model === model && r.config.clientModel.includes('claude-sonnet-5-5'),
      );
      const sol = clientOnlyRows.find(
        (r) => r.model === model && r.config.clientModel.includes('gpt-6.1-sol'),
      );
      return { model, sonnet, sol };
    });
  }, [clientOnlyRows]);

  // Matched 12-task subset comparison: Claude client baseline vs OpenAI gpt-4.1 crossover on exact same 12 tasks
  const crossoverComparison = useMemo(() => {
    const crossEps = data.episodes.filter((e) => e.modelLabel.includes('(gpt-4.1 client)'));
    const crossTaskIds = new Set(crossEps.map((e) => e.taskId));
    return ['claude-fable-5-2', 'gpt-6.3-astra', 'claude-opus-5-5'].map((model) => {
      const claudeSub = data.episodes.filter(
        (e) => e.modelLabel === model && crossTaskIds.has(e.taskId),
      );
      const openaiSub = crossEps.filter((e) => e.modelLabel === `${model} (gpt-4.1 client)`);
      const claudePass = claudeSub.filter((e) => e.passed).length;
      const openaiPass = openaiSub.filter((e) => e.passed).length;
      const claudeHandoffs = claudeSub.filter((e) => e.ended === 'hand_off').length;
      const openaiHandoffs = openaiSub.filter((e) => e.ended === 'hand_off').length;
      return {
        model,
        claudePass,
        claudeTotal: claudeSub.length,
        openaiPass,
        openaiTotal: openaiSub.length,
        claudeHandoffs,
        openaiHandoffs,
      };
    });
  }, [data.episodes]);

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

  const { scenes: selectedScenes, loading: scenesLoading, error: scenesError } = useReplayPayload(
    replayMode === 'single' ? selected : null,
  );

  // All 34 shared tasks (24 5-track + 10 adversarial) for Side-by-Side Comparison
  const comparableTasks = useMemo(() => {
    const groups = new Map<
      string,
      {
        taskId: string;
        taskTitle: string;
        archetype: ArchetypeId;
        episodes: ReferenceEpisodeSnapshot[];
      }
    >();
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
        const aAdv = a.archetype === 'adversarial_edge_case' ? 1 : 0;
        const bAdv = b.archetype === 'adversarial_edge_case' ? 1 : 0;
        return bMixed - aMixed || aAdv - bAdv || a.taskTitle.localeCompare(b.taskTitle);
      });
  }, [data.episodes]);

  const [compareTaskId, setCompareTaskId] = useState<string>(comparableTasks[0]?.taskId ?? '');
  const [compareLeftId, setCompareLeftId] = useState<string>('');
  const [compareRightId, setCompareRightId] = useState<string>('');
  const compareGroup =
    comparableTasks.find((g) => g.taskId === compareTaskId) ?? comparableTasks[0] ?? null;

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

  const sharedFiveTrackCount = comparableTasks.filter(
    (g) => g.archetype !== 'adversarial_edge_case',
  ).length;
  const sharedAdvCount = comparableTasks.filter(
    (g) => g.archetype === 'adversarial_edge_case',
  ).length;

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <section className="hero" style={{ marginBottom: 0 }}>
        <div className="eyebrow">
          <span>3-Model Matched Benchmark</span>
          <span>·</span>
          <span>24 Five-Track + 12 Prospective Client-Only Crossover + 12 gpt-4.1 Crossover + 10 Adversarial</span>
          <span>·</span>
          <span>{data.publishedReplayCount} Published Replays</span>
        </div>
        <h1>Benchmark Results, Analytics &amp; Episode Replays</h1>
        <p className="hero-sub">
          Evaluated December 14, 2026 by <strong>Riri Versoza, Magic Labs Research</strong> across
          24 balanced 5-track tasks (144 episodes), a 12-task <strong>prospective client-only
          crossover</strong> isolating Anthropic <code>claude-sonnet-5-5</code> vs. OpenAI{' '}
          <code>gpt-6.1-sol</code> clients under frozen grader <code>v1.0.0</code> (96 episodes),
          a 12-task OpenAI <code>gpt-4.1</code> crossover (72 episodes), and 10 adversarial edge
          cases (40 episodes). Every score is deterministically reproducible under frozen grader{' '}
          <code>v1.0.0</code> via <code>npm run rescore</code> on{' '}
          <a
            href="https://github.com/ririversoza/coordination-rle"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>{' '}
          (with full <a href="/run-provenance.json">run provenance &amp; SHA-256 checksums</a>),
          task-clustered bootstrap 95% CIs (seed <code>{data.bootstrapSeed}</code>), Wilson score{' '}
          <code>pass^2</code> intervals, Holm-Bonferroni adjusted exact paired permutation tests,
          and{' '}
          <strong>
            100% interactive replay coverage ({data.publishedReplayCount}/{data.publishedReplayCount})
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

      {/* Tabbed Benchmark Scopes + Failure & Efficiency Analytics */}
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
                ['five_track', `5-Track Benchmark 24×2 (${fiveTrackRows.length})`],
                ['client_only', `Client-Only Crossover 12×2 · Prospective (${clientOnlyRows.length})`],
                ['crossover', `gpt-4.1 Crossover 12×2 (${crossoverRows.length})`],
                ['adversarial', `Adversarial Suite 10×2 (${adversarialRows.length})`],
                ['oracle', 'Context Ablation (Oracle)'],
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
            Released: {data.releasedFiveTrackCount} 5-track + {data.releasedAdversarialCount}{' '}
            adversarial · Private Holdout: {data.privateHoldoutCount}
          </span>
        </div>

        {boardTab === 'five_track' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                5-Track Benchmark (24 balanced tasks × 2 trials = 48 episodes/model · 144 episodes):
              </strong>{' '}
              6 parameterizations per archetype across 4 workflow templates (Sequential Rebudget,
              Room Pool Cascade, Selective Triage, and Triage + Pool) — evaluated blind prior to
              publication and now released in full for side-by-side inspection and local{' '}
              <code>npm run rescore</code> verification. Because all 24 tasks instantiate 4 core
              templates, paired permutation tests below are conditional on these 24 tasks and
              descriptive for broader cross-domain generalization. An additional{' '}
              <strong>{data.privateHoldoutCount} five-track tasks</strong> remain strictly offline
              in the Private Holdout split.
            </div>
            <LeaderboardTable rows={fiveTrackRows} onInspectConfig={setConfigModalRow} />
            <div style={{ display: 'grid', gap: 8 }}>
              {fiveTrackPairedCmps.map((cmp) => (
                <PairedBootstrapCallout key={cmp.id} cmp={cmp} />
              ))}
            </div>
            <div className="help-text" style={{ marginTop: 2 }}>
              <strong>Grader Freeze (<code>v1.0.0</code>) &amp; Provenance Note:</strong> All{' '}
              {data.publishedReplayCount} published verdicts are deterministically verified by the
              frozen <code>v1.0.0</code> <code>engine.ts</code> grader (enforcing meeting duration,
              slot-specific agreement, post-booking confirmation emails, post-action client
              reporting, numeric boundaries, exact-cent payments, and overnight double-booking
              safety). Because these rules were tightened after the initial 256 runs, the 24-task
              baseline, <code>gpt-4.1</code> crossover, and adversarial totals are retrospective
              evidence; the 96-episode <strong>Client-Only Crossover</strong> was run and scored
              prospectively under frozen <code>v1.0.0</code> with zero post-hoc re-grading. Earlier
              pilot Context Ablation (Oracle) summaries are not part of the{' '}
              {data.publishedReplayCount}-episode replay archive. See{' '}
              <a
                href="https://github.com/ririversoza/coordination-rle/blob/main/CHANGELOG.md"
                target="_blank"
                rel="noreferrer"
              >
                CHANGELOG.md
              </a>{' '}
              and <a href="/run-provenance.json">run-provenance.json</a> for the complete correction
              ledger and run metadata.
            </div>
          </div>
        )}

        {boardTab === 'client_only' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                Prospective Client-Only Crossover (12 matched tasks × 2 trials × 4 arms = 96
                episodes · Frozen Grader <code>v1.0.0</code>):
              </strong>{' '}
              To isolate simulated-client vendor bias cleanly, all 4 arms held everything identical
              — the exact same 12 tasks (3 per archetype), assistant reasoning effort pinned to{' '}
              <code>medium</code>, byte-identical deterministic scripted opening briefs,
              anti-handoff client prompt, and frozen grader <code>v1.0.0</code> scored prospectively
              at run time — varying <strong>only</strong> the simulated client between{' '}
              <strong>Anthropic <code>claude-sonnet-5-5</code></strong> and{' '}
              <strong>OpenAI <code>gpt-6.1-sol</code></strong>.{' '}
              <strong>Finding:</strong> Swapping the simulated client had zero effect on{' '}
              <code>claude-fable-5-2</code> (<strong>22/24 = 91.7%</strong> under both clients; Δ =
              0.0 pp, raw <code>p = 1.0000</code>) and a small non-significant shift on{' '}
              <code>gpt-6.3-astra</code> (<strong>11/24 = 45.8%</strong> →{' '}
              <strong>13/24 = 54.2%</strong>; Δ = +8.3 pp, raw <code>p = 0.7656</code>). Fable led
              under both clients (+45.8 pp under Sonnet 5.5, raw <code>p = 0.0156</code>, Holm{' '}
              <code>p_adj = 0.0313</code>; +37.5 pp under GPT-6.1 Sol, raw <code>p = 0.0625</code>,
              Holm <code>p_adj = 0.0625</code>).
            </div>
            <div className="table-wrap">
              <table className="data-table" style={{ fontSize: 13 }}>
                <thead>
                  <tr>
                    <th>Assistant Model (effort = medium · Same 12 Tasks)</th>
                    <th className="num">Anthropic claude-sonnet-5-5 Client</th>
                    <th className="num">OpenAI gpt-6.1-sol Client</th>
                    <th className="num">Within-Model Shift (Sol − Sonnet)</th>
                  </tr>
                </thead>
                <tbody>
                  {clientOnlyMatrix.map((row) => {
                    const sPass = row.sonnet?.solved ?? 0;
                    const sTot = row.sonnet?.totalEpisodes ?? 24;
                    const gPass = row.sol?.solved ?? 0;
                    const gTot = row.sol?.totalEpisodes ?? 24;
                    const diffPp = ((gPass / Math.max(1, gTot) - sPass / Math.max(1, sTot)) * 100).toFixed(1);
                    return (
                      <tr key={row.model}>
                        <td>
                          <strong>{row.model}</strong>
                        </td>
                        <td className="num">
                          <strong>
                            {sPass}/{sTot} ({((sPass / Math.max(1, sTot)) * 100).toFixed(1)}%)
                          </strong>{' '}
                          · pass^2 {row.sonnet?.passK2 ?? 0}/{row.sonnet?.passK2Total ?? 12}
                        </td>
                        <td className="num">
                          <strong>
                            {gPass}/{gTot} ({((gPass / Math.max(1, gTot)) * 100).toFixed(1)}%)
                          </strong>{' '}
                          · pass^2 {row.sol?.passK2 ?? 0}/{row.sol?.passK2Total ?? 12}
                        </td>
                        <td className="num">
                          {Number(diffPp) > 0 ? `+${diffPp}` : diffPp} pp
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <LeaderboardTable rows={clientOnlyRows} onInspectConfig={setConfigModalRow} />
            <div style={{ display: 'grid', gap: 8 }}>
              {clientOnlyPairedCmps.map((cmp) => (
                <PairedBootstrapCallout key={cmp.id} cmp={cmp} />
              ))}
            </div>
          </div>
        )}

        {boardTab === 'crossover' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                Alternative-Configuration Crossover (12 balanced tasks × 2 trials = 24
                episodes/model · 72 episodes):
              </strong>{' '}
              First 3 sorted task IDs per archetype re-evaluated with the simulated client swapped
              off Anthropic to <strong>OpenAI <code>gpt-4.1</code> (<code>temperature = 0</code>)</strong>,
              assistant reasoning effort pinned identically to <code>medium</code> across all 3
              models, 100% byte-identical deterministic scripted opening briefs, and anti-handoff
              client constraint. <strong>Result:</strong> <code>claude-fable-5-2</code> also led
              under this configuration (18/24 = 75.0% vs. Astra 10/24 = 41.7% and Opus 5/24 =
              20.8%), while unexpected hand-offs fell to 3/72 episodes total. Because four
              experimental variables changed simultaneously relative to the 24-task baseline, this is
              a descriptive robustness check and does not isolate client-vendor bias alone.
            </div>
            <LeaderboardTable rows={crossoverRows} onInspectConfig={setConfigModalRow} />
            <div style={{ display: 'grid', gap: 8 }}>
              {crossoverPairedCmps.map((cmp) => (
                <PairedBootstrapCallout key={cmp.id} cmp={cmp} />
              ))}
            </div>
            <div className="table-wrap">
              <table className="data-table" style={{ fontSize: 13 }}>
                <thead>
                  <tr>
                    <th>Model (Same 12 Tasks)</th>
                    <th className="num">Claude Client (sonnet-5-5 · default effort)</th>
                    <th className="num">OpenAI Client (gpt-4.1 temp=0 · effort=medium)</th>
                    <th className="num">Hand-offs (Before → After Anti-Handoff Fix)</th>
                  </tr>
                </thead>
                <tbody>
                  {crossoverComparison.map((row) => (
                    <tr key={row.model}>
                      <td>
                        <strong>{row.model}</strong>
                      </td>
                      <td className="num">
                        {row.claudePass}/{row.claudeTotal} (
                        {((row.claudePass / Math.max(1, row.claudeTotal)) * 100).toFixed(1)}%)
                      </td>
                      <td className="num">
                        <strong>
                          {row.openaiPass}/{row.openaiTotal} (
                          {((row.openaiPass / Math.max(1, row.openaiTotal)) * 100).toFixed(1)}%)
                        </strong>
                      </td>
                      <td className="num">
                        {row.claudeHandoffs}/{row.claudeTotal} →{' '}
                        <strong>
                          {row.openaiHandoffs}/{row.openaiTotal}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {boardTab === 'adversarial' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>
                Adversarial Edge-Case Suite (10 distinct scenarios × 2 trials = 20 episodes/model):
              </strong>{' '}
              Tests genuine rule comprehension beyond template memorization—covering conflicting
              authorities, revoked approvals, mid-episode attendee withdrawals, partial vendor
              cancellations, post-approval budget cuts, 3-memo clause reinstatements, deadline
              cutoffs, compliance deadlocks, unsolvable multi-timezone schedules, and lifted spend
              freezes. All 40 episodes are inspectable side-by-side below.
            </div>
            <LeaderboardTable rows={adversarialRows} onInspectConfig={setConfigModalRow} />
            <PairedBootstrapCallout cmp={adversarialPairedCmp} />
            {data.adversarialBreakdown && data.adversarialBreakdown.length > 0 && (
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Adversarial Reasoning Challenge</th>
                      <th className="num">claude-fable-5-2</th>
                      <th className="num">gpt-6.3-astra</th>
                      <th className="num">Inspect</th>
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
                        <td className="num">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setCompareTaskId(item.taskId);
                              setCompareLeftId('');
                              setCompareRightId('');
                              setReplayMode('compare');
                              document
                                .getElementById('replay-section')
                                ?.scrollIntoView({ behavior: 'smooth' });
                            }}
                          >
                            Compare →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {boardTab === 'oracle' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="callout" style={{ margin: 0 }}>
              <strong>Context-Engineering Ablation (Standing Rules Surfaced Up Front):</strong>{' '}
              Surfacing standing inbox rules in the opening brief improved{' '}
              <code>gpt-6.3-astra</code>&apos;s success rate by{' '}
              <strong>+12.5 pp (58.3% → 70.8%, 12 tasks)</strong> and improved{' '}
              <code>claude-opus-5-5</code> by{' '}
              <strong>+37.5 pp (50.0% → 87.5%, 4 tasks)</strong>. The remaining gap relative to{' '}
              <code>claude-fable-5-2</code> Default (93.8%) suggests that factors beyond rule
              discovery—including long-horizon execution, state tracking, and escalation
              judgment—contribute to failures.{' '}
              <em>
                Note: aggregate summary from earlier pilot ablation runs; individual Oracle episode
                replays are not included in the 256-episode published archive below.
              </em>
            </div>
            <LeaderboardTable rows={oracleRows} onInspectConfig={setConfigModalRow} />
          </div>
        )}

        {boardTab === 'analytics' && (
          <div style={{ display: 'grid', gap: 22 }}>
            {/* Failure Category Distribution across the 3 flagship 24x2 models */}
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>
                Failure Mode Distribution — 5-Track Benchmark (48 Episodes per Model)
              </h3>
              <p className="help-text" style={{ margin: '0 0 12px' }}>
                Structured violation categories extracted from deterministic verdicts across all 24
                matched 5-track tasks (× 2 trials). A single failed episode may trip multiple
                categories.
              </p>
              <div className="table-wrap">
                <table className="data-table" style={{ fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th>Failure Category</th>
                      {fiveTrackRows.map((r) => (
                        <th key={r.id} className="num">
                          {r.model}
                          <div style={{ fontWeight: 400, textTransform: 'none', fontSize: 11 }}>
                            ({r.totalEpisodes} ep)
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {FAILURE_ORDER.filter((cat) =>
                      fiveTrackRows.some((r) => (r.failureCounts[cat] ?? 0) > 0),
                    ).map((cat) => (
                      <tr key={cat}>
                        <td>
                          <strong>{FAILURE_LABELS[cat]}</strong>
                        </td>
                        {fiveTrackRows.map((r) => {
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
                Execution &amp; Economic Efficiency — 5-Track Benchmark (Cost per Successful Episode)
              </h3>
              <p className="help-text" style={{ margin: '0 0 12px' }}>
                Separates <strong>Agent Steps</strong> (capped at 120) from{' '}
                <strong>Total LLM Calls</strong> (Assistant + Simulated Client).{' '}
                <strong>Cost Scope:</strong> Estimated API costs reflect the{' '}
                <strong>evaluated assistant model only</strong> (excluding simulated-client{' '}
                <code>claude-sonnet-5-5</code> orchestration tokens); end-to-end wall-clock latency
                is measured live in the BYOK Runner.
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
                    {fiveTrackRows.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.model}</strong>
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
                                r.efficiency.estimatedCostPerSuccessUsd < 3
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
          </div>
        )}
      </section>

      {/* Per-Archetype Breakdown (5-Track 24x2) */}
      <section className="card">
        <h2 style={{ margin: '0 0 4px', fontSize: 19 }}>Per-Archetype Breakdown (5-Track 24×2)</h2>
        <p className="help-text" style={{ margin: '0 0 14px' }}>
          Solved episodes across all four Magic-grounded 5-track archetypes (12 episodes per
          archetype per model).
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
              {fiveTrackRows.map((row) => (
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
      <section id="replay-section" className="card" style={{ display: 'grid', gap: 18 }}>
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
              100% coverage across all {sharedFiveTrackCount} five-track tasks (144 episodes across
              Fable 5.2, Astra 6.3, and Opus 5.5) and all {sharedAdvCount} adversarial edge-case
              tasks (40 episodes across Fable 5.2 and Astra 6.3).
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
              Side-by-Side Comparison ({comparableTasks.length} tasks: {sharedFiveTrackCount}{' '}
              5-track + {sharedAdvCount} adv)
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
                  <option value="adversarial_edge_case">Adversarial Edge Case</option>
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

                    {scenesLoading ? (
                      <div
                        className="card"
                        style={{
                          padding: 36,
                          textAlign: 'center',
                          color: 'var(--ink-muted)',
                          fontSize: 13.5,
                        }}
                      >
                        Loading desktop replay ({selected.replayEvents} events)…
                      </div>
                    ) : scenesError ? (
                      <div className="callout callout-warn">
                        Could not load replay trace: {scenesError}
                      </div>
                    ) : selectedScenes ? (
                      <EpisodeReplay
                        key={selected.id}
                        scenes={selectedScenes}
                        opening={null}
                        ended={
                          selected.ended ? (ENDED_LABELS[selected.ended] ?? selected.ended) : null
                        }
                        partyLabel="Correspondents"
                        names={selected.names}
                        episodeId={selected.id}
                        initialStep={selected.id === initialEpisodeId ? initialStep : undefined}
                        maxAgentSteps={selected.maxAgentSteps}
                        firstViolationIndex={selected.firstViolationSceneIndex}
                        firstViolationLabel={selected.firstViolationLabel}
                        onExportEpisode={() => exportEpisodeJson(selected, selectedScenes)}
                      />
                    ) : null}

                    <VerdictPanel verdict={selected.verdict} />
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          /* Side-by-Side Model / Trial Comparison View (All 34 Tasks: 24 5-Track + 10 Adversarial) */
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="field-grid">
              <div className="field">
                <label htmlFor="compare-task">
                  Shared Task ({comparableTasks.length} tasks: {sharedFiveTrackCount} 5-Track +{' '}
                  {sharedAdvCount} Adversarial)
                </label>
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
                            setModelFilter('all');
                            setArchFilter('all');
                            setVerdictFilter('all');
                            setSelectedId(ep.id);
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
