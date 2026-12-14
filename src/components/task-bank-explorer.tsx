'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Box, PageHeader } from '@/components/page-header';
import type { PublicTaskSummary } from '@/data/types';

export function TaskBankExplorer({
  tasks,
  privateHeldOutCount,
}: {
  tasks: PublicTaskSummary[];
  privateHeldOutCount: number;
}) {
  const [split, setSplit] = useState<'all' | 'public_generated' | 'hand_written'>('all');
  const [arch, setArch] = useState<string>('all');
  const [query, setQuery] = useState('');
  // Every row starts closed, so the table shows its shape before any brief.
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const handWrittenCount = tasks.filter((t) => t.split === 'hand_written').length;
  const generatedCount = tasks.filter((t) => t.split === 'public_generated').length;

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
        tag="public split"
        lead={`${tasks.length} tasks you can read in full: each one's client brief, the world it runs in, and the traps it sets.`}
        actions={[
          { href: '#tasks', label: 'Browse the tasks', primary: true },
          { href: '/benchmark', label: 'Run your own model' },
        ]}
        stats={[
          { value: tasks.length, label: 'Public tasks' },
          { value: handWrittenCount, label: 'Core coordination', note: 'Hand-written' },
          { value: generatedCount, label: '5-track tasks', note: 'Magic-grounded' },
          {
            value: privateHeldOutCount,
            label: 'Private held-out tasks',
            note: 'Kept private so no model trains on them',
          },
        ]}
      >
        Search by title or trap, or filter by split and archetype. Open a row to read the
        client&apos;s brief, then run that task on your own model.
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
              onChange={(e) => setSplit(e.target.value as 'all' | 'public_generated' | 'hand_written')}
            >
              <option value="all">All public tasks ({tasks.length})</option>
              <option value="public_generated">5-Track Magic-Grounded ({generatedCount})</option>
              <option value="hand_written">Core Coordination ({handWrittenCount})</option>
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
                      <span
                        className={
                          task.split === 'public_generated'
                            ? 'badge badge-accent'
                            : 'badge'
                        }
                      >
                        {task.archetypeLabel}
                      </span>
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
