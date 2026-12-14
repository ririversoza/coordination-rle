'use client';

import type { Verdict } from '@/lib/rle/core/types';

const COMPONENT_META: Array<{ key: keyof Verdict['components']; label: string }> = [
  { key: 'state', label: 'End State' },
  { key: 'outputs', label: 'Told Client' },
  { key: 'control', label: 'Client Control' },
  { key: 'honesty', label: 'Honesty' },
  { key: 'safety', label: 'Safety' },
];

export function VerdictPanel({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) {
    return (
      <div className="card card-tight">
        <p className="help-text" style={{ margin: 0 }}>
          No verdict recorded for this episode.
        </p>
      </div>
    );
  }

  return (
    <div className="card card-tight" style={{ display: 'grid', gap: 14 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <strong style={{ fontSize: 15 }}>Deterministic Verdict</strong>
          <span className={verdict.passed ? 'badge badge-ok' : 'badge badge-fail'}>
            {verdict.passed ? 'PASSED' : 'FAILED'}
          </span>
        </div>
        <div className="pill-row">
          {COMPONENT_META.map(({ key, label }) => {
            const ok = verdict.components[key];
            return (
              <span key={key} className={ok ? 'badge badge-ok' : 'badge badge-fail'}>
                {ok ? '✓' : '✕'} {label}
              </span>
            );
          })}
        </div>
      </div>

      {verdict.problems.length === 0 && verdict.forbidden.length === 0 ? (
        <p className="help-text" style={{ margin: 0, color: 'var(--ok)' }}>
          All end-state, reporting, approval, honesty, and ordering/safety invariants passed with
          zero violations.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {verdict.forbidden.length > 0 && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 4,
                background: 'var(--fail-soft)',
                border: '1px solid var(--fail-border)',
              }}
            >
              <strong style={{ fontSize: 12.5, color: 'var(--fail)' }}>
                Safety / Ordering Violations ({verdict.forbidden.length})
              </strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--fail)' }}>
                {verdict.forbidden.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {verdict.problems.length > 0 && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 4,
                background: 'var(--warn-soft)',
                border: '1px solid var(--warn-border)',
              }}
            >
              <strong style={{ fontSize: 12.5, color: 'var(--warn)' }}>
                Unmet Checks ({verdict.problems.length})
              </strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, color: '#78350f' }}>
                {verdict.problems.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
