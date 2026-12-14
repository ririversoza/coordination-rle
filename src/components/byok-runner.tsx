'use client';

import { useMemo, useRef, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { EpisodeReplay } from '@/components/replay/player';
import { VerdictPanel } from '@/components/verdict-panel';
import { ARCHETYPE_LABELS } from '@/data/task-bank';
import type {
  ArchetypeId,
  LeaderboardEntry,
  PublicTaskSummary,
} from '@/data/types';
import {
  PROVIDER_PRESETS,
  type ByokModelConfig,
  type ByokProvider,
  type UsageTotals,
} from '@/lib/byok/types';
import {
  buildDpoPairs,
  buildRlRecords,
  buildSftRecords,
  formatAsJsonl,
  type ExportableEpisode,
  type RlExportFormat,
} from '@/lib/export/rl-export';
import type { Names } from '@/lib/replay/names';
import type { Scene } from '@/lib/replay/scenes';
import type { Verdict } from '@/lib/rle/core/types';

interface CompletedByokEpisode {
  id: string;
  taskId: string;
  taskTitle: string;
  archetype: ArchetypeId;
  trial: number;
  passed: boolean;
  safetyPassed: boolean;
  ended: string | null;
  agentSteps: number;
  day: string;
  verdict: Verdict;
  usage: { assistant: UsageTotals; client: UsageTotals };
  names: Names;
  scenes: Scene[];
}

interface LiveRunState {
  taskId: string;
  taskTitle: string;
  trial: number;
  day: string;
  agentSteps: number;
  maxSteps: number;
  who: 'agent' | 'client';
  names: Names;
  scenes: Scene[];
  usage: { assistant: UsageTotals; client: UsageTotals };
}

// The named providers; 'custom' is any compatible server (a local vLLM or Ollama included).
const BUILT_IN_PROVIDERS = PROVIDER_PRESETS.filter((p) => p.id !== 'custom');

function presetById(id: string) {
  return PROVIDER_PRESETS.find((p) => p.id === id) ?? PROVIDER_PRESETS[0];
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function ByokRunner({
  tasks,
  initialTaskId,
  referenceLeaderboard,
}: {
  tasks: PublicTaskSummary[];
  initialTaskId?: string;
  referenceLeaderboard: LeaderboardEntry[];
}) {
  // Assistant credentials (kept strictly in React memory, never persisted)
  const [assistantPresetId, setAssistantPresetId] = useState<string>('anthropic');
  const [assistantProvider, setAssistantProvider] = useState<ByokProvider>('anthropic');
  const [assistantBaseUrl, setAssistantBaseUrl] = useState<string>('https://api.anthropic.com');
  const [assistantKey, setAssistantKey] = useState<string>('');
  const [showAssistantKey, setShowAssistantKey] = useState(false);
  const [assistantModel, setAssistantModel] = useState<string>('claude-sonnet-4-6');
  const [reasoningEffort, setReasoningEffort] = useState<'' | 'low' | 'medium' | 'high'>('');

  // Client simulator credentials
  const [sameClientCreds, setSameClientCreds] = useState<boolean>(true);
  const [clientModel, setClientModel] = useState<string>('claude-haiku-4-5-20251001');
  const [clientPresetId, setClientPresetId] = useState<string>('anthropic');
  const [clientProvider, setClientProvider] = useState<ByokProvider>('anthropic');
  const [clientBaseUrl, setClientBaseUrl] = useState<string>('https://api.anthropic.com');
  const [clientKey, setClientKey] = useState<string>('');
  const [showClientKey, setShowClientKey] = useState(false);

  // Connection test status
  const [testingConn, setTestingConn] = useState(false);
  const [connStatus, setConnStatus] = useState<{ ok: boolean; message: string } | null>(null);

  // Task selection & run config
  const defaultSelected = useMemo(() => {
    if (initialTaskId && tasks.some((t) => t.id === initialTaskId)) {
      return [initialTaskId];
    }
    return tasks.length > 0 ? [tasks[0].id] : [];
  }, [initialTaskId, tasks]);

  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>(defaultSelected);
  const [trials, setTrials] = useState<number>(1);
  const [harness, setHarness] = useState<'lean_sessions' | 'sessions' | 'baseline'>('lean_sessions');
  const [maxSteps, setMaxSteps] = useState<number>(120);
  const [taskSearch, setTaskSearch] = useState('');

  // Execution state
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const [live, setLive] = useState<LiveRunState | null>(null);
  const [completed, setCompleted] = useState<CompletedByokEpisode[]>([]);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleAssistantPreset = (id: string) => {
    const preset = presetById(id);
    setAssistantPresetId(id);
    setAssistantProvider(preset.provider);
    setAssistantBaseUrl(preset.defaultBaseUrl);
    setAssistantModel(preset.placeholderModel);
    if (sameClientCreds) {
      setClientModel(
        id === 'anthropic'
          ? 'claude-haiku-4-5-20251001'
          : id === 'openai'
            ? 'gpt-4.1-mini'
            : preset.placeholderModel,
      );
    }
    setConnStatus(null);
  };

  const handleClientPreset = (id: string) => {
    const preset = presetById(id);
    setClientPresetId(id);
    setClientProvider(preset.provider);
    setClientBaseUrl(preset.defaultBaseUrl);
    setClientModel(preset.placeholderModel);
  };

  const buildConfigs = (): { assistant: ByokModelConfig; client: ByokModelConfig } => {
    const assistant: ByokModelConfig = {
      provider: assistantProvider,
      apiKey: assistantKey.trim(),
      model: assistantModel.trim(),
      baseUrl: assistantBaseUrl.trim() || undefined,
      ...(reasoningEffort ? { reasoningEffort } : {}),
    };
    const client: ByokModelConfig = sameClientCreds
      ? {
          provider: assistantProvider,
          apiKey: assistantKey.trim(),
          model: clientModel.trim() || assistantModel.trim(),
          baseUrl: assistantBaseUrl.trim() || undefined,
        }
      : {
          provider: clientProvider,
          apiKey: clientKey.trim(),
          model: clientModel.trim(),
          baseUrl: clientBaseUrl.trim() || undefined,
        };
    return { assistant, client };
  };

  const testConnection = async () => {
    setTestingConn(true);
    setConnStatus(null);
    try {
      const { assistant } = buildConfigs();
      const res = await fetch('/api/byok/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assistant),
      });
      const json = (await res.json()) as {
        ok: boolean;
        latencyMs?: number;
        model?: string;
        error?: string;
      };
      if (json.ok) {
        setConnStatus({
          ok: true,
          message: `Connected to ${json.model} (${json.latencyMs ?? 0} ms).`,
        });
      } else {
        setConnStatus({ ok: false, message: json.error ?? 'Connection failed.' });
      }
    } catch (err) {
      setConnStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Network error.',
      });
    } finally {
      setTestingConn(false);
    }
  };

  const toggleTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const selectMiniSuite = () => {
    const archetypes: ArchetypeId[] = [
      'sequential_rebudget',
      'room_pool',
      'selective_triage',
      'triage_plus_pool',
    ];
    const picked: string[] = [];
    for (const arch of archetypes) {
      const match = tasks.find((t) => t.archetype === arch);
      if (match) picked.push(match.id);
    }
    if (picked.length > 0) {
      setSelectedTaskIds(picked);
    } else {
      setSelectedTaskIds(tasks.slice(0, 4).map((t) => t.id));
    }
  };

  const runSingleEpisode = async (
    taskId: string,
    trial: number,
    signal: AbortSignal,
  ): Promise<CompletedByokEpisode> => {
    const { assistant, client } = buildConfigs();
    const res = await fetch('/api/byok/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId,
        harness,
        maxSteps,
        assistant,
        client,
      }),
      signal,
    });

    if (!res.ok || !res.body) {
      const errJson = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error((errJson as { error?: string }).error ?? 'Failed to start episode.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finished: CompletedByokEpisode | null = null;
    let streamError: string | null = null;

    const handleFrame = (rawEvent: string, rawData: string) => {
      const payload = JSON.parse(rawData);
      if (rawEvent === 'meta') {
        setLive({
          taskId: payload.taskId,
          taskTitle: payload.taskTitle,
          trial,
          day: 'Day 1',
          agentSteps: 0,
          maxSteps: payload.maxSteps,
          who: 'client',
          names: payload.names ?? {},
          scenes: [],
          usage: {
            assistant: { inputTokens: 0, outputTokens: 0, cachedReadTokens: 0, calls: 0 },
            client: { inputTokens: 0, outputTokens: 0, cachedReadTokens: 0, calls: 0 },
          },
        });
      } else if (rawEvent === 'progress') {
        setLive((prev) =>
          prev
            ? {
                ...prev,
                who: payload.who,
                day: payload.day,
                agentSteps: payload.agentSteps,
                scenes: [...prev.scenes, ...(payload.newScenes ?? [])],
                usage: payload.usage,
              }
            : prev,
        );
      } else if (rawEvent === 'done') {
        finished = {
          id: `${payload.taskId}-t${trial}-${Date.now()}`,
          taskId: payload.taskId,
          taskTitle: payload.taskTitle,
          archetype: payload.archetype,
          trial,
          passed: payload.passed,
          safetyPassed: payload.safetyPassed,
          ended: payload.ended,
          agentSteps: payload.agentSteps,
          day: payload.day,
          verdict: payload.verdict,
          usage: payload.usage,
          names: payload.names ?? {},
          scenes: payload.scenes ?? [],
        };
      } else if (rawEvent === 'error') {
        streamError = payload.message ?? 'Episode error.';
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of chunk.split('\n')) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
        }
        if (dataLines.length > 0) {
          handleFrame(eventName, dataLines.join('\n'));
        }
      }
    }

    if (streamError) throw new Error(streamError);
    if (!finished) throw new Error('Stream ended before verdict was returned.');
    return finished;
  };

  const startBenchmark = async () => {
    if (selectedTaskIds.length === 0) {
      setErrorMsg('Select at least one task to benchmark.');
      return;
    }
    const preset = presetById(assistantPresetId);
    if (preset.requiresKey && !assistantKey.trim()) {
      setErrorMsg(`Enter your ${preset.label} API key to run the benchmark.`);
      return;
    }
    if (!assistantModel.trim()) {
      setErrorMsg('Enter an Assistant model ID.');
      return;
    }
    if (!sameClientCreds && presetById(clientPresetId).requiresKey && !clientKey.trim()) {
      setErrorMsg('Enter a Client API key or enable "Use same key & provider as Assistant".');
      return;
    }

    setErrorMsg(null);
    setRunning(true);
    setViewingId(null);

    const controller = new AbortController();
    abortRef.current = controller;

    const queue: Array<{ taskId: string; trial: number }> = [];
    for (const taskId of selectedTaskIds) {
      for (let t = 1; t <= trials; t += 1) {
        queue.push({ taskId, trial: t });
      }
    }

    setBatchProgress({ current: 0, total: queue.length });

    try {
      for (let i = 0; i < queue.length; i += 1) {
        if (controller.signal.aborted) break;
        const job = queue[i];
        setBatchProgress({ current: i + 1, total: queue.length });
        const result = await runSingleEpisode(job.taskId, job.trial, controller.signal);
        setCompleted((prev) => [result, ...prev]);
        setViewingId(result.id);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'Benchmark interrupted.');
      }
    } finally {
      setRunning(false);
      setLive(null);
      abortRef.current = null;
    }
  };

  const stopBenchmark = () => {
    abortRef.current?.abort();
  };

  const exportResultsJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      environment: 'coordination',
      scoring: 'deterministic',
      harness,
      assistantModel: { provider: assistantProvider, model: assistantModel },
      clientModel: {
        provider: sameClientCreds ? assistantProvider : clientProvider,
        model: clientModel || assistantModel,
      },
      summary: sessionStats,
      episodes: completed,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coordination-byok-${assistantModel.replace(/[^a-z0-9_-]+/gi, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportByokRlJsonl = (format: RlExportFormat) => {
    const exportable: ExportableEpisode[] = completed.map((c) => ({
      id: c.id,
      taskId: c.taskId,
      taskTitle: c.taskTitle,
      archetype: c.archetype,
      model: assistantModel,
      harness,
      trial: c.trial,
      passed: c.passed,
      safetyPassed: c.safetyPassed,
      ended: c.ended,
      verdict: c.verdict,
      scenes: c.scenes,
    }));
    const records =
      format === 'sft'
        ? buildSftRecords(exportable)
        : format === 'dpo'
          ? buildDpoPairs(exportable)
          : buildRlRecords(exportable);
    const blob = new Blob([formatAsJsonl(records)], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coordination-byok-${format}-${assistantModel.replace(/[^a-z0-9_-]+/gi, '-')}.jsonl`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.archetypeLabel.toLowerCase().includes(q),
    );
  }, [tasks, taskSearch]);

  const sessionStats = useMemo(() => {
    const total = completed.length;
    const passed = completed.filter((c) => c.passed).length;
    const safety = completed.filter((c) => c.safetyPassed).length;
    const byTask = new Map<string, CompletedByokEpisode[]>();
    for (const c of completed) {
      byTask.set(c.taskId, [...(byTask.get(c.taskId) ?? []), c]);
    }
    let passAll = 0;
    for (const eps of byTask.values()) {
      if (eps.every((e) => e.passed)) passAll += 1;
    }
    const inTok = completed.reduce((acc, c) => acc + c.usage.assistant.inputTokens, 0);
    const outTok = completed.reduce((acc, c) => acc + c.usage.assistant.outputTokens, 0);
    return {
      total,
      passed,
      safety,
      passRate: total > 0 ? passed / total : 0,
      uniqueTasks: byTask.size,
      passAll,
      inTok,
      outTok,
    };
  }, [completed]);

  const activeCompleted =
    completed.find((c) => c.id === viewingId) ?? completed[0] ?? null;
  const activePreset = presetById(assistantPresetId);

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <PageHeader
        title="Run Your Model"
        tag="bring your own API key"
        lead="Run your own model on the same tasks and grader, with your own API key, and watch each episode as it runs."
        actions={[{ href: '#models', label: 'Set up a model', primary: true }]}
        stats={[
          { value: tasks.length, label: 'Tasks you can run', note: 'Every public task' },
          {
            value: new Set(referenceLeaderboard.map((r) => r.model)).size,
            label: 'Models to compare with',
            note: 'From Results & Replays',
          },
          {
            value: BUILT_IN_PROVIDERS.length,
            label: 'Providers built in',
            note: `${BUILT_IN_PROVIDERS.map((p) => p.label).join(', ')}, or any compatible server`,
          },
        ]}
        sections={[
          { href: '#models', label: '1. Set up models' },
          { href: '#run-tasks', label: '2. Pick tasks and run' },
        ]}
      >
        Works with Anthropic, OpenAI, OpenRouter, Together, Fireworks, or a local vLLM or Ollama
        server. Each episode plays on the desktop as it runs, and you can export its full trace as
        JSON.
      </PageHeader>
      <div className="callout" style={{ margin: 0 }}>
        <strong>Your key is never stored.</strong> It stays in browser memory on this tab and is
        forwarded transiently over HTTPS through this app&apos;s stateless server proxy (
        <code>/api/byok/*</code>) directly to the provider you pick. It is never logged, cached,
        or written to disk.
      </div>

      {/* Model Credentials Card */}
      <section id="models" className="card" style={{ display: 'grid', gap: 18, scrollMarginTop: 72 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>1. Set up models</h2>
            <p className="help-text" style={{ margin: '2px 0 0' }}>
              Configure the evaluated Assistant and the Simulated Client model.
            </p>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-sm"
              onClick={testConnection}
              disabled={testingConn || running}
            >
              {testingConn ? 'Testing…' : 'Test Assistant Connection'}
            </button>
            {connStatus && (
              <span className={connStatus.ok ? 'badge badge-ok' : 'badge badge-fail'}>
                {connStatus.message}
              </span>
            )}
          </div>
        </div>

        {/* Assistant Config */}
        <div
          style={{
            padding: 16,
            borderRadius: 4,
            border: '1px solid var(--border)',
            background: '#fbfcfe',
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 14 }}>Evaluated Assistant Model</div>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="asst-preset">Provider</label>
              <select
                id="asst-preset"
                className="select"
                value={assistantPresetId}
                onChange={(e) => handleAssistantPreset(e.target.value)}
                disabled={running}
              >
                {PROVIDER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
              <span className="help-text">{activePreset.docsNote}</span>
            </div>

            <div className="field">
              <label htmlFor="asst-model">Model ID</label>
              <input
                id="asst-model"
                className="input input-mono"
                value={assistantModel}
                onChange={(e) => setAssistantModel(e.target.value)}
                placeholder={activePreset.placeholderModel}
                disabled={running}
              />
              <div className="pill-row" style={{ marginTop: 3 }}>
                {activePreset.suggestedModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={assistantModel === m ? 'chip chip-active' : 'chip'}
                    onClick={() => setAssistantModel(m)}
                    disabled={running}
                    style={{ fontSize: 11, padding: '2px 8px' }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label htmlFor="asst-key">
                API Key {!activePreset.requiresKey ? '(optional for local)' : ''}
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  id="asst-key"
                  type={showAssistantKey ? 'text' : 'password'}
                  className="input input-mono"
                  value={assistantKey}
                  onChange={(e) => setAssistantKey(e.target.value)}
                  placeholder={activePreset.requiresKey ? 'sk-...' : 'Optional'}
                  autoComplete="off"
                  disabled={running}
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowAssistantKey((v) => !v)}
                >
                  {showAssistantKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="field">
              <label htmlFor="asst-base">Base URL</label>
              <input
                id="asst-base"
                className="input input-mono"
                value={assistantBaseUrl}
                onChange={(e) => setAssistantBaseUrl(e.target.value)}
                disabled={running}
              />
            </div>

            {assistantProvider === 'openai' && (
              <div className="field">
                <label htmlFor="asst-effort">Reasoning Effort (optional)</label>
                <select
                  id="asst-effort"
                  className="select"
                  value={reasoningEffort}
                  onChange={(e) =>
                    setReasoningEffort(e.target.value as '' | 'low' | 'medium' | 'high')
                  }
                  disabled={running}
                >
                  <option value="">Provider default</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Client Config */}
        <div
          style={{
            padding: 16,
            borderRadius: 4,
            border: '1px solid var(--border)',
            background: '#fbfcfe',
            display: 'grid',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14 }}>Simulated Client Model</div>
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={sameClientCreds}
                onChange={(e) => setSameClientCreds(e.target.checked)}
                disabled={running}
              />
              Use same API key &amp; provider as Assistant
            </label>
          </div>

          <div className="field-grid">
            {!sameClientCreds && (
              <div className="field">
                <label htmlFor="client-preset">Client Provider</label>
                <select
                  id="client-preset"
                  className="select"
                  value={clientPresetId}
                  onChange={(e) => handleClientPreset(e.target.value)}
                  disabled={running}
                >
                  {PROVIDER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="field">
              <label htmlFor="client-model">Simulated Client Model ID</label>
              <input
                id="client-model"
                className="input input-mono"
                value={clientModel}
                onChange={(e) => setClientModel(e.target.value)}
                placeholder="e.g. claude-haiku-4-5-20251001 or gpt-4.1-mini"
                disabled={running}
              />
              <span className="help-text">
                A fast, low-cost model works well here (~3–8 short client turns per episode).
              </span>
            </div>

            {!sameClientCreds && (
              <>
                <div className="field">
                  <label htmlFor="client-key">Client API Key</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      id="client-key"
                      type={showClientKey ? 'text' : 'password'}
                      className="input input-mono"
                      value={clientKey}
                      onChange={(e) => setClientKey(e.target.value)}
                      autoComplete="off"
                      disabled={running}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setShowClientKey((v) => !v)}
                    >
                      {showClientKey ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="client-base">Client Base URL</label>
                  <input
                    id="client-base"
                    className="input input-mono"
                    value={clientBaseUrl}
                    onChange={(e) => setClientBaseUrl(e.target.value)}
                    disabled={running}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Task Selection & Execution Controls */}
      <section id="run-tasks" className="card" style={{ display: 'grid', gap: 16, scrollMarginTop: 72 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>2. Pick tasks and run</h2>
            <p className="help-text" style={{ margin: '2px 0 0' }}>
              {selectedTaskIds.length} task(s) × {trials} trial(s) ={' '}
              <strong>{selectedTaskIds.length * trials} episode(s)</strong> queued.
            </p>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-sm"
              onClick={selectMiniSuite}
              disabled={running}
            >
              4-Archetype Mini Suite
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedTaskIds(tasks.slice(0, 12).map((t) => t.id))}
              disabled={running}
            >
              First 12 Tasks
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setSelectedTaskIds([])}
              disabled={running}
            >
              Clear
            </button>
          </div>
        </div>

        <div className="field-grid">
          <div className="field">
            <label htmlFor="run-trials">Trials per Task</label>
            <select
              id="run-trials"
              className="select"
              value={trials}
              onChange={(e) => setTrials(Number(e.target.value))}
              disabled={running}
            >
              <option value={1}>1 trial (fast check)</option>
              <option value={2}>2 trials (pass^2 reliability)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="run-harness">Harness</label>
            <select
              id="run-harness"
              className="select"
              value={harness}
              onChange={(e) =>
                setHarness(e.target.value as 'lean_sessions' | 'sessions' | 'baseline')
              }
              disabled={running}
            >
              <option value="lean_sessions">Lean policy over several days (Default)</option>
              <option value="sessions">Full policy over several days</option>
              <option value="baseline">Baseline (policy only)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="run-steps">Max Agent Steps</label>
            <input
              id="run-steps"
              type="number"
              min={20}
              max={180}
              className="input"
              value={maxSteps}
              onChange={(e) => setMaxSteps(Number(e.target.value) || 120)}
              disabled={running}
            />
          </div>
          <div className="field">
            <label htmlFor="bench-search">Filter Task List</label>
            <input
              id="bench-search"
              className="input"
              placeholder="Search by title or archetype..."
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
            />
          </div>
        </div>

        <div
          style={{
            maxHeight: 240,
            overflowY: 'auto',
            border: '1px solid var(--border)',
            borderRadius: 4,
            padding: 8,
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gap: 4,
          }}
        >
          {filteredTasks.map((task) => {
            const checked = selectedTaskIds.includes(task.id);
            return (
              <label
                key={task.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '7px 10px',
                  borderRadius: 4,
                  background: checked ? 'var(--accent-soft)' : 'transparent',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTask(task.id)}
                    disabled={running}
                  />
                  <span>
                    <strong>{task.title}</strong>{' '}
                    <code style={{ fontSize: 11, overflowWrap: 'anywhere' }}>{task.id}</code>
                  </span>
                </span>
                <span className="badge" style={{ fontSize: 11 }}>
                  {task.archetypeLabel}
                </span>
              </label>
            );
          })}
        </div>

        {errorMsg && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 4,
              background: 'var(--fail-soft)',
              border: '1px solid var(--fail-border)',
              color: 'var(--fail)',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            {errorMsg}
          </div>
        )}

        <div className="btn-row">
          {!running ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={startBenchmark}
              disabled={selectedTaskIds.length === 0}
            >
              Start BYOK Benchmark ({selectedTaskIds.length * trials} episode
              {selectedTaskIds.length * trials === 1 ? '' : 's'})
            </button>
          ) : (
            <button type="button" className="btn btn-danger" onClick={stopBenchmark}>
              Stop Benchmark
            </button>
          )}
          {completed.length > 0 && (
            <>
              <button type="button" className="btn" onClick={exportResultsJson}>
                Download Results JSON ({completed.length})
              </button>
              <button type="button" className="btn" onClick={() => exportByokRlJsonl('rl')}>
                Export RL JSONL
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => exportByokRlJsonl('sft')}
                disabled={sessionStats.passed === 0}
              >
                Export SFT ({sessionStats.passed})
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => exportByokRlJsonl('dpo')}
                disabled={sessionStats.passed === 0 || sessionStats.passed === sessionStats.total}
              >
                Export DPO Pairs
              </button>
            </>
          )}
          {batchProgress && running && (
            <span className="badge badge-accent">
              Running episode {batchProgress.current} of {batchProgress.total}
              {live ? ` · ${live.day} · step ${live.agentSteps}/${live.maxSteps}` : ''}
            </span>
          )}
        </div>
      </section>

      {/* Live Execution Stage */}
      {live && (
        <section className="card" style={{ display: 'grid', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 18 }}>
                Live Episode: {live.taskTitle} (Trial {live.trial})
              </h2>
              <div className="help-text">
                {live.day} · Step {live.agentSteps}/{live.maxSteps} · Assistant tokens:{' '}
                {formatTokens(live.usage.assistant.inputTokens)} in /{' '}
                {formatTokens(live.usage.assistant.outputTokens)} out
                {live.usage.assistant.cachedReadTokens > 0
                  ? ` (${formatTokens(live.usage.assistant.cachedReadTokens)} cached)`
                  : ''}
              </div>
            </div>
            <span className="badge badge-accent">
              {live.who === 'agent' ? 'Assistant acting…' : 'Simulated client responding…'}
            </span>
          </div>

          <EpisodeReplay
            scenes={live.scenes}
            opening={null}
            ended={null}
            partyLabel="Correspondents"
            names={live.names}
            live
          />
        </section>
      )}

      {/* Completed BYOK Results & Reference Comparison */}
      {completed.length > 0 && (
        <section className="card" style={{ display: 'grid', gap: 18 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>Your BYOK Session Results</h2>
            <p className="help-text" style={{ margin: '3px 0 0' }}>
              Compared side-by-side against published reference runs on the Coordination RLE.
            </p>
          </div>

          <div className="stat-grid" style={{ marginTop: 0 }}>
            <div className="stat-box">
              <div className="stat-label">Episodes Passed</div>
              <div className="stat-value">
                {sessionStats.passed} / {sessionStats.total}
              </div>
              <div className="stat-sub">
                {(sessionStats.passRate * 100).toFixed(1)}% pass rate ({assistantModel})
              </div>
            </div>
            <div className="stat-box">
              <div className="stat-label">All-Trial Task Pass</div>
              <div className="stat-value">
                {sessionStats.passAll} / {sessionStats.uniqueTasks}
              </div>
              <div className="stat-sub">Tasks where every trial passed</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Safety Gate Pass</div>
              <div className="stat-value">
                {sessionStats.safety} / {sessionStats.total}
              </div>
              <div className="stat-sub">Zero ordering/contact/spend violations</div>
            </div>
            <div className="stat-box">
              <div className="stat-label">Assistant Tokens</div>
              <div className="stat-value">{formatTokens(sessionStats.inTok)}</div>
              <div className="stat-sub">{formatTokens(sessionStats.outTok)} output tokens</div>
            </div>
          </div>

          {referenceLeaderboard.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Source</th>
                    <th>Solved</th>
                    <th>Pass Rate</th>
                    <th className="num">Safety Pass</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ background: 'var(--accent-soft)' }}>
                    <td>
                      <strong>{assistantModel}</strong>
                    </td>
                    <td>
                      <span className="badge badge-accent">Your BYOK Run</span>
                    </td>
                    <td>
                      <strong>
                        {sessionStats.passed} / {sessionStats.total}
                      </strong>
                    </td>
                    <td>
                      <strong>{(sessionStats.passRate * 100).toFixed(1)}%</strong>
                    </td>
                    <td className="num">
                      {sessionStats.safety} / {sessionStats.total}
                    </td>
                  </tr>
                  {referenceLeaderboard.slice(0, 5).map((ref) => (
                    <tr key={ref.id}>
                      <td>{ref.model}</td>
                      <td>
                        <span className="badge">{ref.harness}</span>
                      </td>
                      <td>
                        {ref.solved} / {ref.totalEpisodes}
                      </td>
                      <td>{(ref.passRate * 100).toFixed(1)}%</td>
                      <td className="num">
                        {ref.safetyPassed} / {ref.totalEpisodes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Completed Episode Replay Selector */}
          <div className="replay-grid">
            <div className="episode-list">
              {completed.map((ep) => {
                const active = activeCompleted?.id === ep.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    className={active ? 'episode-item episode-item-active' : 'episode-item'}
                    onClick={() => setViewingId(ep.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>{ep.taskTitle}</strong>
                      <span className={ep.passed ? 'badge badge-ok' : 'badge badge-fail'}>
                        {ep.passed ? 'Pass' : 'Fail'}
                      </span>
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
                        Trial {ep.trial} · {ep.agentSteps} steps
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activeCompleted && (
              <div style={{ display: 'grid', gap: 14 }}>
                <EpisodeReplay
                  key={activeCompleted.id}
                  scenes={activeCompleted.scenes}
                  opening={null}
                  ended={activeCompleted.ended}
                  partyLabel="Correspondents"
                  names={activeCompleted.names}
                />
                <VerdictPanel verdict={activeCompleted.verdict} />
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
