'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Box, PageHeader } from '@/components/page-header';
import type { PublicTaskSummary } from '@/data/types';

export function TaskBankExplorer({
  tasks,
  privateFiveTrackCount,
  privateAdversarialCount,
}: {
  tasks: PublicTaskSummary[];
  privateFiveTrackCount: number;
  privateAdversarialCount: number;
}) {
  const [split, setSplit] = useState<'all' | 'released_eval' | 'public_adversarial' | 'hand_written'>('all');
  const [arch, setArch] = useState<string>('all');
  const [query, setQuery] = useState('');
  // Every row starts closed, so the table shows its shape before any brief.
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handWrittenCount = tasks.filter((t) => t.split === 'hand_written').length;
  const releasedEvalCount = tasks.filter((t) => t.split === 'released_eval').length;
  const publicAdversarialCount = tasks.filter((t) => t.split === 'public_adversarial').length;
  const privateTotal = privateFiveTrackCount + privateAdversarialCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (split !== 'all' && t.split !== split) return false;
      if (arch !== 'all' && t.archetype !== arch) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.id.toLowerCase().includes(q) &&
        !t.traps.some((trap) => trap.toLowerCase().includes(q)) &&
        !t.clientInstruction.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, split, arch, query]);

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <PageHeader
        title="Task Bank"
        tag="public + released splits"
        lead={`${tasks.length} inspectable tasks across Public Core (${handWrittenCount}), Public Adversarial Samples (${publicAdversarialCount}), and Released Evaluation (${releasedEvalCount}) — while ${privateTotal} Private Holdout tasks remain strictly offline.`}
        actions={[
          { href: '#tasks', label: 'Browse the tasks', primary: true },
          { href: '/benchmark', label: 'Run your own model' },
        ]}
        stats={[
          { value: handWrittenCount, label: 'Public Core', note: 'Development & BYOK' },
          { value: publicAdversarialCount, label: 'Public Adversarial', note: 'Edge-case samples (2 of 10)' },
          {
            value: releasedEvalCount,
            label: 'Released Evaluation',
            note: 'Evaluated blind, then released for replay inspection',
          },
          {
            value: privateTotal,
            label: 'Private Holdout',
            note: `${privateFiveTrackCount} 5-track + ${privateAdversarialCount} adversarial (unpublished)`,
          },
        ]}
      >
        Search by title or trap, or filter by split and archetype. Open a row to read the
        client&apos;s brief, then run that task on your own model. Tasks labeled{' '}
        <strong>Released Evaluation</strong> correspond directly to the published matched benchmark
        results on <Link href="/results">Results &amp; Replays</Link>.
      </PageHeader>

      <Box id="tasks" title="Tasks" meta={`${filtered.length} of ${tasks.length} shown`}>
        <div className="field-grid">
          <div className="field">
            <label htmlFor="task-search">Search tasks or traps</label>
            <input
              id="task-search"
              className="input"
              placeholder="e.g. freeze, timezone, room pool, payment, cc..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="split-filter">Split</label>
            <select
              id="split-filter"
              className="select"
              value={split}
              onChange={(e) =>
                setSplit(
                  e.target.value as 'all' | 'released_eval' | 'public_adversarial' | 'hand_written',
                )
              }
            >
              <option value="all">All inspectable tasks ({tasks.length})</option>
              <option value="released_eval">Released Evaluation — 5-Track ({releasedEvalCount})</option>
              <option value="public_adversarial">Public Adversarial Samples ({publicAdversarialCount})</option>
              <option value="hand_written">Public Core — Development ({handWrittenCount})</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="arch-select">Archetype</label>
            <select
              id="arch-select"
              className="select"
              value={arch}
              onChange={(e) => setArch(e.target.value)}
            >
              <option value="all">All archetypes</option>
              <option value="sequential_rebudget">Sequential Rebudget</option>
              <option value="room_pool">Room Pool Cascade</option>
              <option value="selective_triage">Selective Triage</option>
              <option value="triage_plus_pool">Triage + Pool</option>
              <option value="adversarial_edge_case">Adversarial Edge Case</option>
              <option value="hand_written">Core Coordination</option>
            </select>
          </div>
        </div>


        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Split / Archetype</th>
                <th>World Scale</th>
                <th>Active Traps</th>
                <th className="num">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => {
                const open = expandedId === task.id;
                return (
                  <tr
                    key={task.id}
                    onClick={() => setExpandedId(open ? null : task.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{task.title}</div>
                      <code style={{ fontSize: 11, wordBreak: 'break-all' }}>
                        {task.id.length > 26 ? `${task.id.slice(0, 18)}…${task.id.slice(-4)}` : task.id}
                      </code>
                      <div className="row-hint">{open ? '▾ Hide the brief' : '▸ Read the brief'}</div>
                      {open && (
                        <div
                          style={{
                            marginTop: 10,
                            padding: '10px 12px',
                            borderRadius: 4,
                            background: 'var(--surface-subtle)',
                            border: '1px solid var(--border)',
                            fontSize: 12.5,
                            color: 'var(--ink-secondary)',
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>
                            Simulated Client Brief ({task.clientTimezone} · max {task.maxSteps}{' '}
                            steps · <code>{task.id}</code>)
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap' }}>{task.clientInstruction}</div>
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' }}>
                        <span
                          className={
                            task.split === 'released_eval'
                              ? 'badge badge-accent'
                              : task.split === 'public_adversarial'
                                ? 'badge badge-warn'
                                : 'badge'
                          }
                        >
                          {task.archetypeLabel}
                        </span>
                        <span className="help-text" style={{ fontSize: 11 }}>
                          {task.split === 'released_eval'
                            ? 'Released Evaluation'
                            : task.split === 'public_adversarial'
                              ? 'Public Adversarial Dev'
                              : 'Public Core Dev'}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {task.correspondentCount} parties · {task.calendarCount} cals
                      {task.sheetCount > 0 ? ` · ${task.sheetCount} sheets` : ''} · {task.inboxCount}{' '}
                      emails
                    </td>
                    <td>
                      <div className="pill-row">
                        {task.traps.slice(0, 3).map((trap) => (
                          <span key={trap} className="badge" style={{ fontSize: 11 }}>
                            {trap}
                          </span>
                        ))}
                        {task.traps.length > 3 && (
                          <span className="badge" style={{ fontSize: 11 }}>
                            +{task.traps.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="num" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/benchmark?task=${encodeURIComponent(task.id)}`}
                        className="btn btn-sm btn-primary"
                      >
                        Run it
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Box>
    </div>
  );
}
