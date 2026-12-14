'use client';

import { useMemo, useState } from 'react';
import { EpisodeReplay } from '@/components/replay/player';
import { Box, PageHeader } from '@/components/page-header';
import { VerdictPanel } from '@/components/verdict-panel';
import { ARCHETYPE_LABELS } from '@/data/task-bank';
import type { ArchetypeId, LeaderboardEntry, ReferenceBenchmarkData } from '@/data/types';

const GENERATED_ARCHETYPES: Exclude<ArchetypeId, 'hand_written'>[] = [
  'sequential_rebudget',
  'room_pool',
  'selective_triage',
  'triage_plus_pool',
];

const ENDED_LABELS: Record<string, string> = {
  client_stop: 'Client ended conversation',
  hand_off: 'Assistant handed off to human',
  max_steps: 'Reached max step budget',
};

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

// The page's one-line answer, from the leaderboard itself: how each model did on the held-out
// tasks under the default harness, best first. Pilot and oracle rows are left to the table.
function headlineOf(rows: readonly LeaderboardEntry[]): string | null {
  const heldOut = rows
    .filter((r) => /held-out/i.test(r.scope) && !/oracle/i.test(r.harness))
    .sort((a, b) => b.passRate - a.passRate);
  if (heldOut.length === 0) return null;
  const said = heldOut.map((r) => `${r.model} solved ${r.solved} of ${r.totalEpisodes}`);
  const tail = said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0];
  return `On the ${heldOut[0].tasksCount} held-out tasks, ${tail} episodes.`;
}

export function ResultsExplorer({ data }: { data: ReferenceBenchmarkData }) {
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [archFilter, setArchFilter] = useState<string>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'passed' | 'failed'>('all');

  const models = useMemo(() => {
    const seen = new Map<string, string>();
    for (const ep of data.episodes) {
      if (!seen.has(ep.modelLabel)) seen.set(ep.modelLabel, ep.modelLabel);
    }
    return [...seen.values()];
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

  const [selectedId, setSelectedId] = useState<string>(data.episodes[0]?.id ?? '');
  const selected =
    filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? data.episodes[0] ?? null;

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <PageHeader
        title="Results & Replays"
        tag={`reward v${data.rewardVersion}`}
        lead={
          headlineOf(data.leaderboard) ??
          'How each model scored on the held-out tasks, and a replay of every recorded episode.'
        }
        actions={[
          { href: '#replays', label: 'Watch a replay', primary: true },
          { href: '/benchmark', label: 'Run your own model' },
        ]}
        stats={[
          { value: new Set(data.leaderboard.map((r) => r.model)).size, label: 'Models tested' },
          {
            value: Math.max(0, ...data.leaderboard.map((r) => r.tasksCount)),
            label: 'Held-out tasks scored',
            note: `${data.leaderboard[0]?.trialsPerTask ?? 2} trials each, graded by code`,
          },
          { value: data.episodes.length, label: 'Recorded replays' },
        ]}
        sections={[
          { href: '#leaderboard', label: 'Leaderboard' },
          { href: '#archetypes', label: 'By archetype' },
          { href: '#replays', label: 'Replays' },
        ]}
      >
        Each task runs over several simulated working days, with 2 trials per task and at most 120
        steps. Pick any recorded episode to watch the assistant work across the inbox, calendars,
        sheets, payments and the people it writes to.
      </PageHeader>

      {/* Leaderboard */}
      <Box
        id="leaderboard"
        title="Leaderboard"
        meta={`public 5-track split ${data.publicGeneratedSplitSize} · private held-out ${data.heldOutPrivateSplitSize}`}
        flush
      >
        <p className="help-text box-intro">
          Pass rate per episode, <code>pass^2</code> (both trials of a task pass), and how many
          episodes passed the safety checks.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Harness</th>
                <th>Eval Scope</th>
                <th>Solved</th>
                <th>Pass Rate</th>
                <th className="num">pass^2</th>
                <th className="num">Safety Pass</th>
                <th className="num">Tokens (In / Out)</th>
              </tr>
            </thead>
            <tbody>
              {data.leaderboard.map((row) => {
                const pct = Math.round(row.passRate * 1000) / 10;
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
                      {row.note && (
                        <div className="help-text" style={{ marginTop: 2 }}>
                          {row.note}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge">{row.harness}</span>
                    </td>
                    <td>{row.scope}</td>
                    <td>
                      <strong>
                        {row.solved} / {row.totalEpisodes}
                      </strong>
                    </td>
                    <td>
                      <div className="meter">
                        <div className="meter-track">
                          <div className={fillClass} style={{ width: `${pct}%` }} />
                        </div>
                        <strong>{pct.toFixed(1)}%</strong>
                      </div>
                    </td>
                    <td className="num">
                      {row.passK2} / {row.passK2Total}
                    </td>
                    <td className="num">
                      {row.safetyPassed} / {row.totalEpisodes}
                    </td>
                    <td className="num" style={{ color: 'var(--ink-muted)', fontSize: 12.5 }}>
                      {row.inputTokens > 0
                        ? `${formatTokens(row.inputTokens)} / ${formatTokens(row.outputTokens)}`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Box>

      {/* Per-Archetype Breakdown */}
      <Box id="archetypes" title="By archetype" meta="solved / episodes" flush>
        <p className="help-text box-intro">
          Solved episodes in each of the four kinds of 5-track task.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                {GENERATED_ARCHETYPES.map((arch) => (
                  <th key={arch} className="num">
                    {ARCHETYPE_LABELS[arch]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.leaderboard.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.model}</strong>{' '}
                    <span className="help-text">({row.harness})</span>
                  </td>
                  {GENERATED_ARCHETYPES.map((arch) => {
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
      </Box>

      {/* Animated Desktop Episode Replay */}
      <Box id="replays" title="Replays" meta={`${filtered.length} of ${data.episodes.length} episodes shown`}>
        <p className="help-text" style={{ margin: 0 }}>
          Pick an episode to play it step by step on the assistant&apos;s desktop. Scrub to any
          step, and click through its emails, calendars, sheets and messages.
        </p>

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
              {GENERATED_ARCHETYPES.map((a) => (
                <option key={a} value={a}>
                  {ARCHETYPE_LABELS[a]}
                </option>
              ))}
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
                        {ep.passed ? 'Pass' : 'Fail'}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', lineHeight: 1.35 }}>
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
                        Trial {ep.trial} · {ep.scenes.length} steps
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {selected && (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16, minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '12px 16px',
                    borderRadius: 4,
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{selected.taskTitle}</div>
                    <div className="help-text">
                      <strong>{selected.modelLabel}</strong> · {selected.harness} ·{' '}
                      {ARCHETYPE_LABELS[selected.archetype]} · Trial {selected.trial} ·{' '}
                      {selected.calls} tool/model calls ·{' '}
                      {formatTokens(selected.inputTokens)} in / {formatTokens(selected.outputTokens)}{' '}
                      out
                    </div>
                  </div>
                  <div className="pill-row">
                    <span className={selected.passed ? 'badge badge-ok' : 'badge badge-fail'}>
                      {selected.passed ? 'Passed' : 'Failed'}
                    </span>
                    <span className={selected.safetyPassed ? 'badge badge-ok' : 'badge badge-warn'}>
                      Safety: {selected.safetyPassed ? 'Pass' : 'Fail'}
                    </span>
                  </div>
                </div>

                <EpisodeReplay
                  key={selected.id}
                  scenes={selected.scenes}
                  opening={null}
                  ended={selected.ended ? (ENDED_LABELS[selected.ended] ?? selected.ended) : null}
                  partyLabel="Correspondents"
                  names={selected.names}
                />

                <VerdictPanel verdict={selected.verdict} />
              </div>
            )}
          </div>
        )}
      </Box>
    </div>
  );
}
