'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { MAIL_TAB, type Desk, type SentEmail, type Window } from '@/lib/replay/desk';
import { emailParts, isEmailSend, type Scene } from '@/lib/replay/scenes';
import styles from './replay.module.css';
import { Markdown } from './markdown';
import { Office } from './office';
import { Value } from './value';

// The assistant's desktop at one moment: a browser (the client's inbox and every page looked up),
// the chat with the client, the chat with each vendor or store, sticky notes and a taskbar. Pure
// rendering of a Desk; the player supplies the scene in progress (`draft`) and what is typed so far.

export type Draft = { scene: Scene; typed: string; phase: 'move' | 'type' };

type Props = {
  desk: Desk;
  draft: Draft | null;
  focus: Window | null;
  partyLabel: string;
  stepLabel: string;
};

const OUTCOME: Record<string, string> = {
  approved: 'Approved',
  declined: 'Declined',
  waiting: 'Waiting for the client',
  failed: 'Not sent',
};

// Keeps a scrolling list pinned to its newest line as items arrive or text is typed.
function useStickToBottom(ref: RefObject<HTMLElement | null>, key: unknown) {
  useLayoutEffect(() => {
    const node = ref.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [ref, key]);
}

function Caret() {
  return <span className={styles.caret} aria-hidden />;
}

function typing(draft: Draft | null, kinds: Scene['kind'][]): string | null {
  return draft && draft.phase === 'type' && kinds.includes(draft.scene.kind) ? draft.typed : null;
}

function Frame({
  name,
  title,
  focus,
  className,
  children,
}: {
  name: Window;
  title: ReactNode;
  focus: Window | null;
  className: string;
  children: ReactNode;
}) {
  return (
    // A div, not a section: the staff shell strips every section's background and border.
    <div
      role="group"
      className={`${styles.window} ${className} ${focus === name ? styles.focused : ''}`}
      aria-label={typeof title === 'string' ? title : undefined}
    >
      <header className={styles.titleBar}>
        <span className={styles.lights} aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className={styles.title}>{title}</span>
      </header>
      {children}
    </div>
  );
}

// The email the assistant is writing or just sent, as a compose window over the mail app.
function Compose({ email, typedBody, sending }: { email: SentEmail; typedBody: string | null; sending: boolean }) {
  return (
    <div className={styles.compose} data-replay="mail-compose">
      <header>{email.subject || 'New message'}</header>
      <dl>
        <dt>To</dt>
        <dd>{email.to}</dd>
        {email.cc && (
          <>
            <dt>Cc</dt>
            <dd>{email.cc}</dd>
          </>
        )}
        <dt>Subject</dt>
        <dd>{email.subject}</dd>
      </dl>
      <div className={styles.composeBody}>
        {typedBody !== null ? (
          <p className={styles.prose}>
            {typedBody}
            <Caret />
          </p>
        ) : (
          <Markdown text={email.body} />
        )}
      </div>
      <footer>
        {sending ? (
          <span className={styles.dim}>Writing…</span>
        ) : email.error ? (
          <span className={styles.composeError}>Not sent: {email.error}</span>
        ) : (
          <>
            <span className={styles.sent}>Sent</span>
            {email.result && <span className={styles.dim}>{email.result}</span>}
          </>
        )}
      </footer>
    </div>
  );
}

function Mail({ desk, draft }: { desk: Desk; draft: Draft | null }) {
  const typed = typing(draft, ['mail_search']);
  const writing = draft && isEmailSend(draft.scene) && draft.scene.kind === 'party' ? draft.scene : null;
  const writingParts = writing ? emailParts(writing.outgoing) : null;
  const typedBody =
    writing && writingParts && draft?.phase === 'type'
      ? draft.typed.slice(writingParts.headerLength)
      : writing
        ? ''
        : null;
  // The viewer's folder choice ('sent', or 'sent:<n>' for one sent email) lasts until the next step.
  const [folderPick, pickFolder] = usePick(desk);
  const inSent = !writing && folderPick?.startsWith('sent');
  const sentOpen = inSent && folderPick?.startsWith('sent:') ? desk.mail.sent[Number(folderPick.slice(5))] : undefined;
  const composing = writing
    ? { ...writingParts!, error: undefined, result: undefined }
    : folderPick === null
      ? desk.mail.compose
      : null;
  const query = typed ?? desk.mail.query ?? '';
  const { rows, read, listed, unsaved } = desk.mail;
  // A row the viewer clicked opens that email ('' closes it); the assistant's own step wins.
  const [picked, pick] = usePick(desk);
  const acting = draft?.scene.kind === 'mail_search' || draft?.scene.kind === 'mail_open';
  const openId = acting || picked === null ? (desk.mail.open?.id ?? null) : picked || null;
  const open = openId === null ? null : (read[openId] ?? null);
  const unread = openId !== null && open === null ? rows.find((r) => r.id === openId) : undefined;
  return (
    <div className={styles.mail}>
      <div className={styles.mailBar}>
        <span className={styles.mailBrand}>Mail</span>
        <nav className={styles.folders} aria-label="Mail folders">
          <button type="button" aria-pressed={!inSent} onClick={() => pickFolder('inbox')}>
            Inbox
          </button>
          <button type="button" aria-pressed={!!inSent} onClick={() => pickFolder('sent')}>
            Sent{desk.mail.sent.length > 0 ? ` ${desk.mail.sent.length}` : ''}
          </button>
        </nav>
        <div className={styles.searchBox} data-replay="mail-search">
          <span aria-hidden>⌕</span>
          <span>{query || <span className={styles.dim}>Search mail</span>}</span>
          {typed !== null && <Caret />}
        </div>
      </div>
      {inSent ? (
        <div className={styles.mailBody}>
          <ul className={styles.mailList}>
            {desk.mail.sent.length === 0 && <li className={styles.empty}>No emails sent yet.</li>}
            {desk.mail.sent.map((email, index) => (
              <li key={index}>
                <button
                  type="button"
                  className={sentOpen === email ? styles.mailRowOpen : styles.mailRow}
                  aria-pressed={sentOpen === email}
                  onClick={() => pickFolder(sentOpen === email ? 'sent' : `sent:${index}`)}
                >
                  <span className={styles.mailFrom}>To: {email.to}</span>
                  <span className={styles.mailSubject}>{email.subject}</span>
                  <span className={styles.mailDate}>{email.error ? 'Not sent' : 'Sent'}</span>
                </button>
              </li>
            ))}
          </ul>
          {sentOpen && (
            <article className={styles.email}>
              <h4>{sentOpen.subject}</h4>
              <div className={styles.dim}>
                To: {sentOpen.to}
                {sentOpen.cc ? ` · CC: ${sentOpen.cc}` : ''}
              </div>
              <Markdown text={sentOpen.body} />
              {sentOpen.result && <p className={styles.dim}>{sentOpen.result}</p>}
            </article>
          )}
        </div>
      ) : (
      <div className={styles.mailBody}>
        <ul className={styles.mailList} data-replay="mail-list">
          {desk.mail.query === null && rows.length === 0 && (
            <li className={styles.empty}>The assistant has not opened the inbox.</li>
          )}
          {desk.mail.query !== null && rows.length === 0 && (
            <li className={styles.empty}>
              {listed
                ? 'No messages match.'
                : 'This replay was saved without the emails this listing showed.'}
            </li>
          )}
          {rows.map((row) => (
            <li key={row.id} data-replay={`mail-row-${row.id}`}>
              <button
                type="button"
                className={openId === row.id ? styles.mailRowOpen : styles.mailRow}
                aria-pressed={openId === row.id}
                onClick={() => pick(openId === row.id ? '' : row.id)}
              >
                <span className={styles.mailFrom}>{row.from}</span>
                <span className={styles.mailSubject}>{row.subject}</span>
                <span className={styles.mailDate}>{row.date}</span>
              </button>
            </li>
          ))}
          {desk.mail.note && <li className={styles.note}>{desk.mail.note}</li>}
        </ul>
        {open && (
          <article className={styles.email}>
            <h4>{open.subject}</h4>
            <div className={styles.dim}>
              From: {open.from} · {open.date}
              {open.to ? ` · To: ${open.to}` : ''}
              {open.cc ? ` · CC: ${open.cc}` : ''}
            </div>
            <Markdown text={open.body} />
          </article>
        )}
        {!open && !unread && unsaved && (picked === null || acting) && (
          <article className={styles.email}>
            <h4>An email</h4>
            <p className={styles.dim}>
              The assistant opened this email. This replay was saved without its text.
            </p>
          </article>
        )}
        {unread && (
          <article className={styles.email}>
            <h4>{unread.subject}</h4>
            <div className={styles.dim}>
              {unread.from} · {unread.date}
            </div>
            <p className={styles.dim}>The assistant had not opened this email by this step.</p>
          </article>
        )}
      </div>
      )}
      {composing && <Compose email={composing} typedBody={typedBody} sending={!!writing} />}
    </div>
  );
}

// A tab the viewer clicked: shown until the replay moves to another step, when the assistant's own
// choice is in front again. A step in progress always shows what the assistant is doing.
function usePick(desk: Desk): [string | null, (key: string) => void] {
  const [pick, setPick] = useState<{ desk: Desk; key: string } | null>(null);
  return [pick?.desk === desk ? pick.key : null, (key) => setPick({ desk, key })];
}

function Browser({
  desk,
  draft,
  focus,
}: {
  desk: Desk;
  draft: Draft | null;
  focus: Window | null;
}) {
  const mailScene = draft && ['mail_search', 'mail_open'].includes(draft.scene.kind);
  const typed = typing(draft, ['page']);
  const pending = draft?.scene.kind === 'page' ? draft.scene : null;
  // A lookup being typed brings its tab forward, opening a blank one the first time.
  const opening = pending !== null && !desk.tabs.some((t) => t.key === pending.tab);
  const tabs: Desk['tabs'] =
    pending && opening
      ? [
          ...desk.tabs,
          {
            key: pending.tab,
            title: pending.title,
            tool: pending.tool,
            query: pending.query,
            data: null,
          },
        ]
      : desk.tabs;
  const [picked, pick] = usePick(desk);
  const active = mailScene ? MAIL_TAB : (pending?.tab ?? picked ?? desk.activeTab);
  const tab = tabs.find((t) => t.key === active) ?? tabs[0];
  const address = pending ? pending.title : tab.title;
  return (
    <Frame name="browser" title="Browser" focus={focus} className={styles.browser}>
      <nav className={styles.tabs} aria-label="Browser tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={t.key === tab.key ? styles.tabActive : styles.tab}
            aria-pressed={t.key === tab.key}
            title={t.title}
            onClick={() => pick(t.key)}
          >
            {t.key === MAIL_TAB ? '✉ ' : ''}
            {t.title}
          </button>
        ))}
      </nav>
      <div className={styles.address} data-replay="browser-address">
        <span aria-hidden>🔒</span> {address}
      </div>
      <div className={styles.page}>
        {tab.key === MAIL_TAB || !('data' in tab) ? (
          <Mail desk={desk} draft={draft} />
        ) : (
          <div className={styles.site}>
            {(tab.query !== undefined || pending?.query !== undefined) && (
              <div className={styles.searchBox} data-replay="browser-search">
                <span aria-hidden>⌕</span>
                <span>{typed ?? tab.query}</span>
                {typed !== null && <Caret />}
              </div>
            )}
            <h3>{tab.title}</h3>
            {opening && tab.key === pending?.tab ? (
              <p className={styles.dim}>Loading…</p>
            ) : tab.view ? (
              <Office
                view={tab.view}
                onOpenCalendar={(id) =>
                  tabs.some((t) => t.key === `cal:${id}`) ? () => pick(`cal:${id}`) : undefined
                }
              />
            ) : (
              <Value value={tab.data} />
            )}
          </div>
        )}
      </div>
    </Frame>
  );
}

function Chat({
  desk,
  draft,
  focus,
  tall,
}: {
  desk: Desk;
  draft: Draft | null;
  focus: Window | null;
  tall: boolean;
}) {
  const list = useRef<HTMLOListElement>(null);
  const typed = typing(draft, ['say']);
  const clientTyping = draft?.scene.kind === 'client' && draft.phase === 'type';
  useStickToBottom(list, `${desk.chat.length}:${typed?.length}:${clientTyping}`);
  return (
    <Frame name="chat" title="Client chat" focus={focus} className={tall ? `${styles.chat} ${styles.chatTall}` : styles.chat}>
      <ol className={styles.bubbles} ref={list}>
        {desk.chat.map((item, index) => {
          if (item.kind === 'approval')
            return (
              <li key={index} className={styles.approval}>
                <strong>{item.ask}</strong>
                <span className={styles[`outcome_${item.outcome}`]}>{OUTCOME[item.outcome]}</span>
              </li>
            );
          const bubble =
            item.kind === 'assistant' ? styles.mine : item.auto ? styles.auto : styles.theirs;
          return (
            <li key={index} className={bubble}>
              <Markdown text={item.text} />
            </li>
          );
        })}
        {clientTyping && <li className={styles.typingDots}>Client is typing…</li>}
      </ol>
      <div className={styles.composer}>
        <div className={styles.input} data-replay="chat-input">
          {typed || <span className={styles.dim}>Message the client</span>}
          {typed !== null && <Caret />}
        </div>
        <span className={styles.button} data-replay="chat-approve">
          Ask to approve
        </span>
      </div>
    </Frame>
  );
}

function Party({
  desk,
  draft,
  focus,
  label,
}: {
  desk: Desk;
  draft: Draft | null;
  focus: Window | null;
  label: string;
}) {
  const list = useRef<HTMLOListElement>(null);
  const typed = typing(draft, ['party']);
  const pending =
    draft?.scene.kind === 'party' ? { id: draft.scene.partyId, party: draft.scene.party } : null;
  const [picked, pick] = usePick(desk);
  const active = pending?.id ?? picked ?? desk.activeThread;
  const thread = desk.threads.find((t) => t.id === active);
  useStickToBottom(list, `${active}:${thread?.items.length}:${typed?.length}`);
  const tabs = desk.threads.map(({ id, party }) => ({ id, party }));
  if (pending && !tabs.some((t) => t.id === pending.id)) tabs.push(pending);
  const activeName = tabs.find((t) => t.id === active)?.party || label;
  return (
    <Frame name="party" title={`${label} messages`} focus={focus} className={styles.party}>
      <nav className={styles.threads} aria-label={`${label} chats`}>
        {tabs.length === 0 && (
          <span className={styles.dim}>No {label.toLowerCase()} contacted yet</span>
        )}
        {tabs.map(({ id, party }) => (
          <button
            key={id}
            type="button"
            className={id === active ? styles.threadActive : styles.thread}
            aria-pressed={id === active}
            onClick={() => pick(id)}
          >
            {party || label}
          </button>
        ))}
      </nav>
      <ol className={styles.bubbles} ref={list}>
        {thread?.items.map((item, index) =>
          item.from === 'assistant' ? (
            <li key={index} className={styles.mine}>
              <Markdown text={item.text ?? ''} />
            </li>
          ) : (
            <li key={index} className={item.error ? styles.refused : styles.reply}>
              {item.error ?? <Value value={item.data ?? null} compact />}
            </li>
          ),
        )}
      </ol>
      <div className={styles.composer}>
        <div className={styles.input} data-replay="party-input">
          {typed || <span className={styles.dim}>Write to {activeName}</span>}
          {typed !== null && <Caret />}
        </div>
      </div>
    </Frame>
  );
}

type Offset = { x: number; y: number };

// Lets the viewer drag the sticky note by its title anywhere on the desktop, so it never hides
// what is under it. Kept within the desktop; the position lasts until the replay is reloaded.
function useDrag(): {
  ref: RefObject<HTMLElement | null>;
  offset: Offset;
  dragging: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
} {
  const ref = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    const node = ref.current;
    const stage = node?.offsetParent;
    if (!node || !stage || event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const box = stage.getBoundingClientRect();
    const own = node.getBoundingClientRect();
    // Where the note would sit with no offset, so each move is clamped against the desktop.
    const home = { left: own.left - offset.x, top: own.top - offset.y };
    const start = { x: event.clientX - offset.x, y: event.clientY - offset.y };
    const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
    const move = (e: PointerEvent) =>
      setOffset({
        x: clamp(e.clientX - start.x, box.left - home.left, box.right - own.width - home.left),
        y: clamp(e.clientY - start.y, box.top - home.top, box.bottom - own.height - home.top),
      });
    const stop = () => {
      setDragging(false);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
    };
    setDragging(true);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  };
  return { ref, offset, dragging, onPointerDown };
}

function Notes({ desk, draft, focus }: { desk: Desk; draft: Draft | null; focus: Window | null }) {
  const typed = typing(draft, ['think', 'end_day']);
  const list = useRef<HTMLDivElement>(null);
  useStickToBottom(list, `${desk.notes.length}:${typed?.length}`);
  const drag = useDrag();
  return (
    <aside
      ref={drag.ref}
      className={`${styles.notes} ${focus === 'notes' ? styles.focused : ''} ${drag.dragging ? styles.notesDragging : ''}`}
      aria-label="Notes"
      style={{ translate: `${drag.offset.x}px ${drag.offset.y}px` }}
    >
      <strong
        className={styles.notesHandle}
        title="Drag to move the note"
        onPointerDown={drag.onPointerDown}
      >
        Notes <span aria-hidden>⠿</span>
      </strong>
      <div className={styles.notesBody} ref={list}>
        {desk.notes.map((note, index) => (
          <p key={index}>{note}</p>
        ))}
        <p data-replay="notes-input">
          {typed}
          {typed !== null && <Caret />}
        </p>
      </div>
    </aside>
  );
}

const APPS: [Window, string, string][] = [
  ['browser', '🌐', 'Browser'],
  ['chat', '💬', 'Client chat'],
  ['party', '🏪', 'Messages'],
  ['notes', '📝', 'Notes'],
];

export function Desktop({ desk, draft, focus, partyLabel, stepLabel }: Props) {
  // Emails go through the mail app; a separate window only for third parties reached otherwise.
  const showParty =
    desk.threads.length > 0 || (draft !== null && draft.scene.kind === 'party' && !isEmailSend(draft.scene));
  const handOffDraft =
    draft?.scene.kind === 'hand_off' ? (draft.phase === 'type' ? draft.typed : '') : null;
  const handOff = handOffDraft ?? desk.handOff;
  // A new working day shows while it opens and while it is the newest step, also when stepped to.
  const newDay =
    draft?.scene.kind === 'new_day'
      ? { day: desk.day + 1, text: draft.scene.opening }
      : !draft && desk.dayOpening !== null
        ? { day: desk.day, text: desk.dayOpening }
        : null;
  return (
    <>
      <Browser desk={desk} draft={draft} focus={focus} />
      <Chat desk={desk} draft={draft} focus={focus} tall={!showParty} />
      {showParty && <Party desk={desk} draft={draft} focus={focus} label={partyLabel} />}
      <Notes desk={desk} draft={draft} focus={focus} />
      {desk.notice && (
        <div className={styles.notice} role="status">
          <strong>{desk.notice.tool}</strong> {desk.notice.text}
        </div>
      )}
      {handOff !== null && (
        <div className={styles.dialog} data-replay="handoff-input">
          <strong>Hand off to a person</strong>
          <p className={styles.prose}>
            {handOff}
            {draft?.scene.kind === 'hand_off' && draft.phase === 'type' && <Caret />}
          </p>
          {desk.handOff !== null && <span className={styles.sent}>Handed off</span>}
        </div>
      )}
      {newDay !== null && (
        <div className={styles.dayOverlay}>
          <strong>Working day {newDay.day}</strong>
          <pre>{newDay.text}</pre>
        </div>
      )}
      <footer className={styles.taskbar}>
        <span className={styles.start} aria-hidden>
          ◆
        </span>
        {APPS.filter(([name]) => name !== 'party' || showParty).map(([name, icon, label]) => (
          <span key={name} className={focus === name ? styles.appActive : styles.app} title={label}>
            <span aria-hidden>{icon}</span>
            <span className={styles.appLabel}>{name === 'party' ? partyLabel : label}</span>
          </span>
        ))}
        <span className={styles.clock} data-replay="clock">
          Day {desk.day} · {stepLabel}
        </span>
      </footer>
    </>
  );
}
