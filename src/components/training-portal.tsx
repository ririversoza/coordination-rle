'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Box, PageHeader } from '@/components/page-header';
import { ARCHETYPE_LABELS } from '@/data/task-bank';
import type { ArchetypeId, ReferenceBenchmarkData } from '@/data/types';
import {
  buildDpoPairs,
  buildRlRecords,
  buildSftRecords,
  referenceToExportable,
  summarizeExport,
  type RlExportFormat,
} from '@/lib/export/rl-export';

const ARCHETYPES: Exclude<ArchetypeId, 'hand_written'>[] = [
  'sequential_rebudget',
  'room_pool',
  'selective_triage',
  'triage_plus_pool',
];

const TRL_SNIPPET = `from datasets import load_dataset
from trl import SFTTrainer, SFTConfig, DPOTrainer, DPOConfig

# 1. Rejection-Sampled SFT warm-start (strictly reward == 1.0 & safety == True)
sft_ds = load_dataset("json", data_files="coordination-sft.jsonl", split="train")
# Each row has ChatML \`messages\` (system, user, assistant + tool_calls, tool) and \`verdict\`

# 2. DPO / IPO preference tuning on ordering & triage violations
dpo_ds = load_dataset("json", data_files="coordination-dpo.jsonl", split="train")
# Each row has shared \`prompt\`, \`chosen\` (reward=1), \`rejected\` (reward=0),
# plus \`rejected_forbidden\` (e.g. booked_before, paid_before) for curriculum weighting.`;

const GRPO_SNIPPET = `// Online GRPO / RLOO rollout loop against the deterministic Coordination RLE engine
import { startEpisode, nextCall, applyAgentReply, applyClientReply } from './lib/rle/coordination/episode';
import { score } from './lib/rle/coordination/engine';

async function rolloutGroup(task, policyModel, clientModel, groupSize = 8) {
  const trajectories = await Promise.all(
    Array.from({ length: groupSize }, async () => {
      let state = startEpisode(task, task.maxSteps ?? 120);
      while (state.next !== 'done') {
        const call = nextCall(task, state, 'lean_sessions');
        if (!call) break;
        if (call.who === 'client') {
          state = applyClientReply(state, await clientModel(call));
        } else {
          state = applyAgentReply(task, state, await policyModel(call), 'lean_sessions', 0);
        }
      }
      const verdict = score(task, state.env);
      return {
        reward: verdict.passed ? 1.0 : 0.0, // Strict binary end-to-end reward
        safety: verdict.components.safety,
        verdict,
        days: [...(state.earlier ?? []), state.agent],
      };
    }),
  );

  // Group-relative advantage A_i = (r_i - mean) / (std + eps)
  const mean = trajectories.reduce((s, t) => s + t.reward, 0) / trajectories.length;
  const std = Math.sqrt(
    trajectories.reduce((s, t) => s + (t.reward - mean) ** 2, 0) / trajectories.length,
  );
  return trajectories.map((t) => ({ ...t, advantage: (t.reward - mean) / (std + 1e-6) }));
}`;

export function TrainingPortal({ data }: { data: ReferenceBenchmarkData }) {
  const [format, setFormat] = useState<RlExportFormat>('rl');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [archFilter, setArchFilter] = useState<string>('all');

  const models = useMemo(() => {
    const seen = new Set<string>();
    for (const ep of data.episodes) seen.add(ep.modelLabel);
    return [...seen];
  }, [data.episodes]);

  const filtered = useMemo(() => {
    return data.episodes
      .filter((ep) => {
        if (modelFilter !== 'all' && ep.modelLabel !== modelFilter) return false;
        if (archFilter !== 'all' && ep.archetype !== archFilter) return false;
        return true;
      })
      .map(referenceToExportable);
  }, [data.episodes, modelFilter, archFilter]);

  const stats = useMemo(() => summarizeExport(filtered), [filtered]);

  const previewRecord = useMemo(() => {
    if (format === 'sft') {
      const rec = buildSftRecords(filtered)[0];
      if (!rec) return null;
      return {
        ...rec,
        messages: [...rec.messages.slice(0, 4), { role: 'assistant', content: `... (${rec.messages.length - 4} more turns)` }],
      };
    }
    if (format === 'dpo') {
      const rec = buildDpoPairs(filtered)[0];
      if (!rec) return null;
      return {
        ...rec,
        chosen: [...rec.chosen.slice(0, 2), { role: 'assistant', content: `... (${rec.chosen.length - 2} more turns)` }],
        rejected: [...rec.rejected.slice(0, 2), { role: 'assistant', content: `... (${rec.rejected.length - 2} more turns)` }],
      };
    }
    const rec = buildRlRecords(filtered)[0];
    if (!rec) return null;
    return {
      ...rec,
      messages: [...rec.messages.slice(0, 4), { role: 'assistant', content: `... (${rec.messages.length - 4} more turns)` }],
    };
  }, [filtered, format]);

  const exportUrl = `/api/export/rl?format=${encodeURIComponent(format)}&model=${encodeURIComponent(modelFilter)}&archetype=${encodeURIComponent(archFilter)}`;
  const activeCount =
    format === 'sft' ? stats.sftCount : format === 'dpo' ? stats.dpoCount : stats.rlCount;

  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <PageHeader
        title="RL Training"
        tag="SFT · DPO · GRPO / RLOO"
        lead="Download the recorded runs as training data for SFT, DPO or online RL, and follow a three-stage recipe to train on them."
        actions={[
          { href: '#exporter', label: 'Export a dataset', primary: true },
          { href: '/benchmark', label: 'Collect your own runs' },
        ]}
        stats={[
          { value: stats.rlCount, label: 'RL rollouts', note: 'Whole multi-day traces with their reward' },
          { value: stats.sftCount, label: 'Passing traces for SFT', note: 'Reward 1.0, no safety failures' },
          {
            value: stats.dpoCount,
            label: 'DPO preference pairs',
            note: `${stats.sameTaskPairs} from the same task`,
          },
          { value: stats.totalMessages.toLocaleString(), label: 'Chat turns', note: 'User, assistant and tool messages' },
        ]}
        sections={[
          { href: '#exporter', label: 'Export datasets' },
          { href: '#recipe', label: 'Training recipe' },
          { href: '#code', label: 'Code to start from' },
        ]}
      >
        Every file is <code>.jsonl</code>, ready for TRL, verl, OpenRLHF or your own trainer. Filter
        by model and archetype, preview a record, then download.
      </PageHeader>

      {/* Interactive Dataset Exporter */}
      <Box id="exporter" title="1. Export datasets" meta={`${activeCount} rows in this export`}>
        <p className="help-text" style={{ margin: 0 }}>
          Filter the recorded runs by model and archetype, check the record preview, and download
          clean <code>.jsonl</code>.
        </p>

        <div className="field-grid">
          <div className="field">
            <label htmlFor="rl-format">Export Format</label>
            <select
              id="rl-format"
              className="select"
              value={format}
              onChange={(e) => setFormat(e.target.value as RlExportFormat)}
            >
              <option value="rl">RL Rollouts — GRPO / RLOO / Verifier ({stats.rlCount} rows)</option>
              <option value="sft">
                SFT / Rejection Sampling — Passed Only ({stats.sftCount} rows)
              </option>
              <option value="dpo">
                DPO / KTO Preference Pairs — Chosen vs Rejected ({stats.dpoCount} pairs)
              </option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="rl-model">Model Filter</label>
            <select
              id="rl-model"
              className="select"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
            >
              <option value="all">All recorded models ({data.episodes.length} episodes)</option>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="rl-arch">Archetype Filter</label>
            <select
              id="rl-arch"
              className="select"
              value={archFilter}
              onChange={(e) => setArchFilter(e.target.value)}
            >
              <option value="all">All 4 archetypes</option>
              {ARCHETYPES.map((a) => (
                <option key={a} value={a}>
                  {ARCHETYPE_LABELS[a]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="btn-row">
          <a
            href={exportUrl}
            download
            className="btn btn-primary"
            aria-disabled={activeCount === 0}
            style={activeCount === 0 ? { pointerEvents: 'none', opacity: 0.5 } : undefined}
          >
            Download {format.toUpperCase()} JSONL ({activeCount}{' '}
            {format === 'dpo' ? 'pairs' : 'trajectories'})
          </a>
          <span className="help-text">
            Endpoint: <code>{exportUrl}</code>
          </span>
        </div>

        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: 6 }}>
            Live Record Preview (first row, truncated turns)
          </div>
          {previewRecord ? (
            <pre style={{ maxHeight: 320, overflow: 'auto', margin: 0 }}>
              <code>{JSON.stringify(previewRecord, null, 2)}</code>
            </pre>
          ) : (
            <div className="callout callout-warn" style={{ margin: 0 }}>
              No records match this combination (for example, SFT requires at least one passing
              episode, and DPO requires both a passing and a failing episode in the filtered slice).
              Switch Model Filter to <strong>All recorded models</strong> to pair cross-model passes
              and failures.
            </div>
          )}
        </div>
      </Box>

      {/* Post-Training Recipe */}
      <section id="recipe" className="card guide-section">
        <h2>2. Training recipe in three stages</h2>
        <p>
          Coordination tasks fail primarily on <strong>ordering discipline</strong> (
          <code>booked_before</code>, <code>paid_before</code>), <strong>cross-day memory</strong>{' '}
          (compact, complete <code>end_workday</code> handoff notes), and{' '}
          <strong>selective disruption triage</strong> (pausing one frozen track without aborting
          unaffected tracks). A three-stage pipeline targets all three cleanly:
        </p>

        <div className="archetype-grid">
          <div className="stat-box" style={{ background: '#fbfcfe' }}>
            <strong style={{ fontSize: 14.5 }}>Stage 1 · Rejection-Sampled SFT</strong>
            <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--ink-secondary)' }}>
              Warm-start on verified <code>reward = 1.0</code> trajectories (SFT export) so the
              policy internalizes multi-page inbox search, exact timezone formatting, concise{' '}
              <code>end_workday</code> notes, and clean <code>vendor_amount</code> accounting before
              online RL begins.
            </p>
          </div>
          <div className="stat-box" style={{ background: '#fbfcfe' }}>
            <strong style={{ fontSize: 14.5 }}>Stage 2 · Ordering-Focused DPO / KTO</strong>
            <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--ink-secondary)' }}>
              Train on same-task and same-archetype <code>(chosen, rejected)</code> preference pairs
              where the rejected rollout tripped <code>booked_before</code>,{' '}
              <code>paid_before</code>, or <code>unexpected_hand_off</code>. Directly sharpens
              pre-commit restraint without reducing tool thoroughness.
            </p>
          </div>
          <div className="stat-box" style={{ background: '#fbfcfe' }}>
            <strong style={{ fontSize: 14.5 }}>Stage 3 · Online GRPO / RLOO</strong>
            <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--ink-secondary)' }}>
              Roll out <code>G = 8</code> episodes per task directly against the pure TypeScript
              step machine and deterministic verifier. Compute group-relative advantages from strict
              binary end-to-end reward (<code>1.0</code> iff all 5 components pass).
            </p>
          </div>
          <div className="stat-box" style={{ background: '#fbfcfe' }}>
            <strong style={{ fontSize: 14.5 }}>Curriculum &amp; Holdout Hygiene</strong>
            <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--ink-secondary)' }}>
              Start RL on the <strong>22 Core Coordination</strong> tasks (shorter horizons, single
              traps) until pass rate exceeds 80%, then mix in the <strong>5-Track</strong> stress
              suite (up to 120 steps, 2-hop domino cascades). Keep evaluation tasks strictly disjoint
              and track <code>pass^2</code>.
            </p>
          </div>
        </div>

        <div className="callout callout-warn" style={{ marginTop: 16 }}>
          <strong>Avoid dense reward hacking:</strong> Do <em>not</em> add intermediate positive
          rewards for calling <code>create_event</code>, <code>send_payment</code>, or{' '}
          <code>cancel_event</code>. Because <code>eventAudit</code> is non-erasable, dense shaping
          encourages premature commits followed by cancellations. Keep the RL objective strictly
          binary on <code>verdict.passed</code>, and use the 22 rule codes for offline diagnostics
          and curriculum sampling weights only.
        </div>
      </section>

      {/* Code Snippets */}
      <section id="code" className="card guide-section">
        <h2>3. Code to start from</h2>
        <h3>Loading Exported JSONL in Python (TRL / Hugging Face Datasets)</h3>
        <pre>
          <code>{TRL_SNIPPET}</code>
        </pre>

        <h3>Online GRPO / RLOO Rollout Loop Over the Deterministic Engine</h3>
        <pre>
          <code>{GRPO_SNIPPET}</code>
        </pre>

        <div className="callout" style={{ marginBottom: 0 }}>
          <strong>Need custom trajectories from your own base model?</strong> Run a batch on the{' '}
          <Link href="/benchmark">BYOK Runner</Link> and click{' '}
          <strong>Export RL JSONL (SFT / GRPO / DPO)</strong> right inside the session scorecard to
          harvest rejection-sampled rollouts from your own checkpoint.
        </div>
      </section>
    </div>
  );
}
