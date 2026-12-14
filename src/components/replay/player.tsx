'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { EMPTY_DESK, deskAt, windowOf, type Desk } from '@/lib/replay/desk';
import type { Names } from '@/lib/replay/names';
import { isEmailSend, type Scene } from '@/lib/replay/scenes';
import { Desktop, type Draft } from './desktop';
import styles from './replay.module.css';
import { NamesContext } from './value';

// Plays an episode's scenes on the assistant's desktop. Each step moves the cursor to where it
// happens, types what the assistant wrote, then shows the result; the desktop at any step is a pure
// fold of the scenes before it, so pause, step and scrub jump straight there. Under reduced motion a
// step lands at once with no cursor travel or typing.

type AppFilter = 'all' | 'mail' | 'calendar' | 'sheets' | 'payments' | 'chat' | 'notes';

function matchesAppFilter(scene: Scene, filter: AppFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'mail') return scene.kind === 'mail_search' || scene.kind === 'mail_open' || isEmailSend(scene);
  if (filter === 'calendar') {
    return (
      scene.kind === 'page' &&
      (scene.tool === 'list_calendars' ||
        scene.tool === 'list_events' ||
        scene.tool === 'create_event' ||
        scene.tool === 'update_event' ||
        scene.tool === 'cancel_event')
    );
  }
  if (filter === 'sheets') {
    return scene.kind === 'page' && (scene.tool === 'read_sheet' || scene.tool === 'update_sheet_cell');
  }
  if (filter === 'payments') {
    return scene.kind === 'page' && scene.tool === 'send_payment';
  }
  if (filter === 'chat') {
    return scene.kind === 'client' || scene.kind === 'say' || scene.kind === 'approval';
  }
  if (filter === 'notes') {
    return scene.kind === 'think' || scene.kind === 'end_day' || scene.kind === 'new_day' || scene.kind === 'hand_off';
  }
  return true;
}

function isToolCallScene(scene: Scene): boolean {
  return (
    scene.kind !== 'client' &&
    scene.kind !== 'new_day' &&
    scene.kind !== 'say' &&
    scene.kind !== 'think'
  );
}

type Props = {
  scenes: Scene[];
  // The app's greeting the client saw first, and why the episode ended, if it has.
  opening: string | null;
  ended: string | null;
  partyLabel: string;
  // The task's names for the IDs its world holds, so a page or reply can say Solis Optics, not v_solis.
  names: Names;
  // When true (live BYOK streaming), automatically follow incoming scenes.
  live?: boolean;
  // Optional debugging hooks for deep links, first-violation jump, step clarity, and JSON export.
  initialStep?: number;
  maxAgentSteps?: number;
  firstViolationIndex?: number | null;
  firstViolationLabel?: string | null;
  episodeId?: string;
  onExportEpisode?: () => void;
};

type Active = { phase: 'move' | 'type' | 'hold'; typed: number };

const MOVE_MS = 650;
const TICK_MS = 30;
const CHAR_MS = 28;
const TYPE_MIN_MS = 300;
const TYPE_MAX_MS = 2600;
// A step with nothing to type waits this long before it lands; a new day's screen shows meanwhile.
const WAIT_MS: Partial<Record<Scene['kind'], number>> = {
  client: 900,
  approval: 700,
  new_day: 2800,
};
const HOLD_MS: Partial<Record<Scene['kind'], number>> = { client: 1500, new_day: 500, say: 700 };
const SPEEDS = [0.5, 1, 2, 4];

function typedText(scene: Scene): string {
  switch (scene.kind) {
    case 'say':
    case 'think':
      return scene.text;
    case 'mail_search':
      return scene.query;
    case 'page':
      return scene.query ?? '';
    case 'party':
      return scene.outgoing;
    case 'end_day':
      return scene.note;
    case 'hand_off':
      return scene.summary;
    default:
      return '';
  }
}

// Where the cursor goes for a scene; null leaves it where it is (the client speaking, a new day).
function targetOf(scene: Scene): string | null {
  switch (scene.kind) {
    case 'say':
      return 'chat-input';
    case 'approval':
      return 'chat-approve';
    case 'mail_search':
      return 'mail-search';
    case 'mail_open':
      return `mail-row-${scene.emailId}`;
    case 'page':
      return scene.query !== undefined ? 'browser-search' : 'browser-address';
    case 'party':
      return isEmailSend(scene) ? 'mail-compose' : 'party-input';
    case 'think':
    case 'end_day':
      return 'notes-input';
    case 'hand_off':
      return 'handoff-input';
    case 'other':
      return 'browser-address';
    default:
      return null;
  }
}

const VERBS: Record<string, string> = {
  send_email: 'Emails',
  open_vendor_case: 'Opens a case with',
  escalate_vendor_case: 'Escalates the case with',
  accept_vendor_offer: 'Accepts an offer from',
  decline_vendor_offer: 'Declines an offer from',
  request_quote: 'Asks for a quote from',
  apply_promotion: 'Asks for a promotion from',
  place_order: 'Places an order with',
};

const PAGE_VERBS: Record<string, string> = {
  list_calendars: 'Checks calendars',
  list_events: 'Checks schedule on',
  create_event: 'Creates calendar event on',
  update_event: 'Updates calendar event on',
  cancel_event: 'Cancels calendar event on',
  read_sheet: 'Reads tracker',
  update_sheet_cell: 'Updates cell in',
  send_payment: 'Issues vendor payment in',
};

function describe(scene: Scene, partyLabel: string): string {
  const line = ((): string => {
    switch (scene.kind) {
      case 'client':
        return scene.auto ? 'The client’s auto-reply arrives' : 'The client writes';
      case 'say':
        return 'The assistant writes to the client';
      case 'approval':
        return 'Asks the client to approve in the app';
      case 'mail_search':
        if (/^page:\d+$/.test(scene.query)) return `Lists the inbox, page ${scene.query.slice(5)}`;
        return scene.query ? `Searches the inbox for “${scene.query}”` : 'Lists the inbox';
      case 'mail_open':
        return scene.email?.subject
          ? `Opens the email “${scene.email.subject}”`
          : 'Opens an email';
      case 'page':
        if (scene.query !== undefined) return `Searches for “${scene.query}”`;
        if (scene.tool === 'list_calendars') return 'Lists available calendars';
        return `${PAGE_VERBS[scene.tool] ?? 'Opens'} ${scene.title}`;
      case 'party':
        return `${VERBS[scene.tool] ?? 'Writes to'} ${scene.party || partyLabel.toLowerCase()}`;
      case 'think':
        return 'Writes a note to itself';
      case 'end_day':
        return 'Ends the working day';
      case 'new_day':
        return 'A new working day starts';
      case 'hand_off':
        return 'Hands the request to a person';
      case 'other':
        return `Calls ${scene.tool}`;
    }
  })();
  return scene.error ? `${line} (refused)` : line;
}

const subscribeMotion = (onChange: () => void) => {
  const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
};
const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function EpisodeReplay({
  scenes,
  opening,
  ended,
  partyLabel,
  names,
  live = false,
  initialStep,
  maxAgentSteps,
  firstViolationIndex = null,
  firstViolationLabel = null,
  episodeId,
  onExportEpisode,
}: Props) {
  const total = scenes.length;
  const desks = useMemo(() => {
    const start: Desk = opening
      ? { ...EMPTY_DESK, chat: [{ kind: 'assistant', text: opening }] }
      : EMPTY_DESK;
    return scenes
      .map((_, index) => deskAt(scenes, index, start))
      .concat(deskAt(scenes, total, start));
  }, [scenes, opening, total]);
  const agentStepsUpTo = useMemo(() => {
    const prefix: number[] = [0];
    let count = 0;
    for (const s of scenes) {
      if (s.kind !== 'client' && s.kind !== 'new_day') count += 1;
      prefix.push(count);
    }
    return prefix;
  }, [scenes]);
  const clampedInitial =
    typeof initialStep === 'number' && !Number.isNaN(initialStep)
      ? Math.max(0, Math.min(total, initialStep))
      : live
        ? total
        : 0;
  const [shown, setShown] = useState(clampedInitial);
  const [active, setActive] = useState<Active | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [appFilter, setAppFilter] = useState<AppFilter>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const reduced = useSyncExternalStore(subscribeMotion, reducedMotion, () => false);
  const stage = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState({ x: 40, y: 40, clicking: false });

  useEffect(() => {
    if (live) {
      setPlaying(false);
      setActive(null);
      setShown(total);
    }
  }, [live, total]);

  const current = shown < total ? scenes[shown] : null;
  const text = current ? typedText(current) : '';

  // The clock: one timer for the phase the current step is in.
  useEffect(() => {
    if (!playing) return;
    const after = (ms: number, then: () => void) => {
      const id = window.setTimeout(then, ms / speed);
      return () => window.clearTimeout(id);
    };
    const commit = () => {
      setShown((s) => s + 1);
      setActive({ phase: 'hold', typed: 0 });
    };
    if (active === null) {
      if (!current) return;
      if (reduced) return after(0, commit);
      return after(120, () => setActive({ phase: 'move', typed: 0 }));
    }
    if (active.phase === 'move')
      return after(current && targetOf(current) ? MOVE_MS : 0, () =>
        setActive({ phase: 'type', typed: 0 }),
      );
    if (active.phase === 'type') {
      if (text.length === 0) return after(WAIT_MS[current?.kind ?? 'say'] ?? 400, commit);
      const duration = Math.min(TYPE_MAX_MS, Math.max(TYPE_MIN_MS, text.length * CHAR_MS));
      const perTick = Math.max(1, Math.ceil(text.length / (duration / TICK_MS)));
      return after(TICK_MS, () =>
        active.typed + perTick >= text.length
          ? commit()
          : setActive({ phase: 'type', typed: active.typed + perTick }),
      );
    }
    const last = scenes[shown - 1];
    return after(reduced ? 900 : (HOLD_MS[last?.kind ?? 'say'] ?? 1100), () => {
      setActive(null);
      if (shown >= total) setPlaying(false);
    });
  }, [playing, active, shown, total, current, text, speed, reduced, scenes]);

  const animating = active !== null && active.phase !== 'hold' && current !== null;
  const draft: Draft | null = animating
    ? { scene: current, typed: text.slice(0, active.typed), phase: active.phase as Draft['phase'] }
    : null;
  const desk = desks[shown];
  const focus = draft ? (windowOf(draft.scene) ?? desk.focus) : desk.focus;

  // The cursor travels to the current step's target once the step's window is in front.
  const target = animating ? targetOf(current) : null;
  useLayoutEffect(() => {
    if (!target || !stage.current) return;
    const box = stage.current.getBoundingClientRect();
    const node =
      stage.current.querySelector<HTMLElement>(`[data-replay="${CSS.escape(target)}"]`) ??
      stage.current.querySelector<HTMLElement>('[data-replay="mail-list"]');
    if (!node) return;
    const rect = node.getBoundingClientRect();
    setCursor({
      x: rect.left - box.left + Math.min(28, rect.width / 2),
      y: rect.top - box.top + rect.height / 2,
      clicking: active?.phase === 'type',
    });
  }, [target, active?.phase]);

  // Lands on a step at once; `to` reads the step shown when it runs, so quick clicks add up.
  const jump = (to: (shownNow: number) => number) => {
    setPlaying(false);
    setActive(null);
    setShown((now) => Math.max(0, Math.min(total, to(now))));
  };
  const toggle = () => {
    if (playing) {
      setPlaying(false);
      // A step paused mid-way lands, so the desktop never stays half-typed.
      if (animating) jump((now) => now + 1);
      return;
    }
    if (shown >= total) setShown(0);
    setActive(null);
    setPlaying(true);
  };

  const caption = current && animating ? current : (scenes[shown - 1] ?? null);
  const stepNumber = Math.min(total, shown + (animating ? 1 : 0));
  const agentStepNow = agentStepsUpTo[stepNumber] ?? 0;
  const agentStepsTotal = agentStepsUpTo[total] ?? 0;
  const stepLabel = maxAgentSteps
    ? `event ${stepNumber}/${total} · agent step ${agentStepNow}/${maxAgentSteps}`
    : `event ${stepNumber}/${total} · agent step ${agentStepNow}/${agentStepsTotal}`;

  const jumpToNextMatching = (predicate: (scene: Scene) => boolean, direction: 1 | -1) => {
    if (direction === 1) {
      for (let i = shown; i < total; i += 1) {
        if (predicate(scenes[i])) {
          jump(() => i + 1);
          return;
        }
      }
    } else {
      for (let i = shown - 2; i >= 0; i -= 1) {
        if (predicate(scenes[i])) {
          jump(() => i + 1);
          return;
        }
      }
    }
  };

  const copyStepLink = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (episodeId) url.searchParams.set('episode', episodeId);
    url.searchParams.set('step', String(stepNumber));
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const filterCounts = useMemo(() => {
    const filters: AppFilter[] = ['all', 'mail', 'calendar', 'sheets', 'payments', 'chat', 'notes'];
    return Object.fromEntries(
      filters.map((f) => [f, scenes.filter((s) => matchesAppFilter(s, f)).length]),
    ) as Record<AppFilter, number>;
  }, [scenes]);

  if (total === 0) return <p>No replay events yet.</p>;
  return (
    <NamesContext.Provider value={names}>
      <div className={styles.replay}>
        <div className={styles.stage} ref={stage}>
          <div className={styles.wallpaper} aria-hidden />
          <Desktop
            desk={desk}
            draft={draft}
            focus={focus}
            partyLabel={partyLabel}
            stepLabel={stepLabel}
          />
          {shown >= total && !animating && ended && (
            <div className={styles.endBanner}>Episode over · {ended}</div>
          )}
          {!reduced && (
            <span
              className={`${styles.cursor} ${cursor.clicking ? styles.clicking : ''}`}
              style={{
                transform: `translate(${cursor.x}px, ${cursor.y}px)`,
                transitionDuration: `${Math.round(MOVE_MS / speed)}ms`,
              }}
              aria-hidden
            >
              <svg viewBox="0 0 16 22" width="16" height="22">
                <path d="M1 1 L1 17 L5 13 L8 20 L11 19 L8 12 L14 12 Z" />
              </svg>
            </span>
          )}
        </div>
        <p className={styles.caption} aria-live="polite">
          <span className={styles.captionStep}>{stepLabel}</span>
          {caption ? describe(caption, partyLabel) : 'Press play to watch the episode.'}
          {caption?.aside && (
            <span className={styles.aside}>Assistant, beside the call: {caption.aside}</span>
          )}
        </p>
        <div className={styles.controls}>
          <button type="button" onClick={() => jump(() => 0)} aria-label="Back to the start">
            ⏮
          </button>
          <button
            type="button"
            onClick={() =>
              appFilter === 'all'
                ? jump((now) => now - 1)
                : jumpToNextMatching((s) => matchesAppFilter(s, appFilter), -1)
            }
            aria-label="Previous event"
          >
            ◀
          </button>
          <button type="button" onClick={toggle} className={styles.play}>
            {playing ? 'Pause' : shown >= total ? 'Replay' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() =>
              appFilter === 'all'
                ? jump((now) => now + 1)
                : jumpToNextMatching((s) => matchesAppFilter(s, appFilter), 1)
            }
            aria-label="Next event"
          >
            ▶
          </button>
          <input
            type="range"
            min={0}
            max={total}
            value={shown}
            onChange={(event) => jump(() => Number(event.target.value))}
            aria-label="Replay event"
            className={styles.scrubber}
          />
          <label className={styles.speed}>
            Speed
            <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Debugging toolbar: violation jump, app filter, next tool, permalink, JSON export */}
        {!live && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 10,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border)',
              fontSize: 12,
            }}
          >
            <div className="pill-row" style={{ alignItems: 'center' }}>
              <span style={{ fontWeight: 600, color: 'var(--ink-muted)', marginRight: 2 }}>
                Filter:
              </span>
              {(
                [
                  ['all', 'All'],
                  ['mail', 'Mail'],
                  ['calendar', 'Calendar'],
                  ['sheets', 'Sheets'],
                  ['payments', 'Payments'],
                  ['chat', 'Client Chat'],
                  ['notes', 'Notes'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={appFilter === key ? 'chip chip-active' : 'chip'}
                  style={{ fontSize: 11.5, padding: '2px 8px' }}
                  onClick={() => {
                    setAppFilter(key);
                    if (key !== 'all') {
                      const firstIdx = scenes.findIndex((s) => matchesAppFilter(s, key));
                      if (firstIdx >= 0) jump(() => firstIdx + 1);
                    }
                  }}
                >
                  {label} ({filterCounts[key]})
                </button>
              ))}
            </div>

            <div className="pill-row">
              {firstViolationIndex !== null && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    borderColor: 'var(--fail-border)',
                    background: 'var(--fail-soft)',
                    color: 'var(--fail)',
                    fontSize: 11.5,
                  }}
                  title={firstViolationLabel ?? 'Jump to first violation'}
                  onClick={() => jump(() => firstViolationIndex)}
                >
                  ⚠ Jump to First Violation (#{firstViolationIndex})
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                style={{ fontSize: 11.5 }}
                onClick={() => jumpToNextMatching(isToolCallScene, 1)}
              >
                Next Tool Call ⏭
              </button>
              {episodeId && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ fontSize: 11.5 }}
                  onClick={copyStepLink}
                >
                  {copiedLink ? '✓ Step Link Copied' : 'Copy Step Link'}
                </button>
              )}
              {onExportEpisode && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ fontSize: 11.5 }}
                  onClick={onExportEpisode}
                >
                  Export JSON
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </NamesContext.Provider>
  );
}
