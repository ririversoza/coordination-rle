// The replay's desktop after its first n scenes: what each window shows. A pure fold over the
// scenes, so the player can jump to any step (scrub, step back) without replaying animations.

import { officeTab, settled, type OfficeView } from './office';
import { withoutCodes } from './plain';
import {
  emailParts,
  isEmailSend,
  type ApprovalOutcome,
  type Email,
  type Json,
  type MailRow,
  type OutgoingEmail,
  type Scene,
} from './scenes';

export type Window = 'chat' | 'browser' | 'party' | 'notes';

type ChatItem =
  | { kind: 'client'; text: string; auto: boolean }
  | { kind: 'assistant'; text: string }
  | { kind: 'approval'; ask: string; outcome: ApprovalOutcome; result: string };

type PartyItem = { from: 'assistant' | 'party'; text?: string; data?: Json; error?: string };

type Tab =
  | { key: 'mail'; title: string }
  | { key: string; title: string; tool: string; query?: string; data: Json; view?: OfficeView };

export type Desk = {
  focus: Window | null;
  chat: ChatItem[];
  mail: {
    query: string | null;
    rows: MailRow[];
    note?: string;
    // False when the listing on screen came from a replay saved without its rows.
    listed: boolean;
    open: Email | null;
    // An email the assistant opened whose text this replay does not hold.
    unsaved: string | null;
    // Every email the assistant sent, oldest first, with what the mail system answered.
    sent: SentEmail[];
    // The email the newest step sent, shown in its compose window.
    compose: SentEmail | null;
    // Every email the assistant opened so far, by ID: what a click on its row can show.
    read: Record<string, Email>;
  };
  tabs: Tab[];
  activeTab: string;
  // One thread per vendor or store, in the order first contacted.
  threads: { id: string; party: string; items: PartyItem[] }[];
  activeThread: string | null;
  notes: string[];
  day: number;
  // What the assistant was shown when the newest scene opened a working day: notes, answers the
  // client gave meanwhile and the chat so far. Only while that scene is the newest.
  dayOpening: string | null;
  handOff: string | null;
  // The newest refused or unknown call, shown as a notice until the next scene.
  notice: { tool: string; text: string } | null;
};

export type SentEmail = OutgoingEmail & { result?: string; error?: string };

export const MAIL_TAB = 'mail';

export const EMPTY_DESK: Desk = {
  focus: null,
  chat: [],
  mail: {
    query: null,
    rows: [],
    listed: true,
    open: null,
    unsaved: null,
    read: {},
    sent: [],
    compose: null,
  },
  tabs: [{ key: MAIL_TAB, title: 'Inbox' }],
  activeTab: MAIL_TAB,
  threads: [],
  activeThread: null,
  notes: [],
  day: 1,
  dayOpening: null,
  handOff: null,
  notice: null,
};

// The window a scene happens in: where the cursor goes and which window comes to the front.
export function windowOf(scene: Scene): Window | null {
  switch (scene.kind) {
    case 'client':
    case 'say':
    case 'approval':
      return 'chat';
    case 'mail_search':
    case 'mail_open':
    case 'page':
      return 'browser';
    case 'party':
      return isEmailSend(scene) ? 'browser' : 'party';
    case 'think':
    case 'end_day':
      return 'notes';
    default:
      return null;
  }
}

function withTab(desk: Desk, tab: Tab): Desk {
  // Only the tab this step changed keeps its highlight.
  const calm = desk.tabs.map((t) => ('view' in t && t.view ? { ...t, view: settled(t.view) } : t));
  const at = calm.findIndex((t) => t.key === tab.key);
  const tabs = at < 0 ? [...calm, tab] : calm.map((t, index) => (index === at ? tab : t));
  return { ...desk, tabs, activeTab: tab.key };
}

// A party's thread takes the newest name the replay knows for it.
function withPartyItems(desk: Desk, id: string, party: string, items: PartyItem[]): Desk {
  const known = desk.threads.some((t) => t.id === id);
  const threads = known
    ? desk.threads.map((t) => (t.id === id ? { id, party, items: [...t.items, ...items] } : t))
    : [...desk.threads, { id, party, items }];
  return { ...desk, threads, activeThread: id };
}

// The tool a scene without its own tool name stands for, as the Trace table names it.
const TOOL_OF: Record<string, string> = {
  mail_search: 'search_inbox',
  mail_open: 'read_email',
  think: 'think',
  end_day: 'end_workday',
  hand_off: 'hand_off_to_human',
  approval: 'request_client_approval',
};

function apply(before: Desk, scene: Scene): Desk {
  const focus = windowOf(scene) ?? before.focus;
  const desk: Desk = { ...before, focus, notice: null, dayOpening: null };
  // A refused call changes nothing on screen but the notice.
  const refused = scene.error !== undefined && scene.kind !== 'party' && scene.kind !== 'approval';
  const noticed = (next: Desk): Desk =>
    scene.error && scene.kind !== 'party'
      ? {
          ...next,
          notice: { tool: 'tool' in scene ? scene.tool : TOOL_OF[scene.kind], text: scene.error },
        }
      : next;
  if (refused) return noticed(desk);
  switch (scene.kind) {
    case 'client':
      return {
        ...desk,
        chat: [...desk.chat, { kind: 'client', text: scene.text, auto: scene.auto }],
      };
    case 'say':
      return { ...desk, chat: [...desk.chat, { kind: 'assistant', text: scene.text }] };
    case 'approval':
      return noticed({
        ...desk,
        chat: [
          ...desk.chat,
          { kind: 'approval', ask: scene.ask, outcome: scene.outcome, result: scene.result },
        ],
      });
    case 'mail_search':
      return {
        ...desk,
        activeTab: MAIL_TAB,
        mail: {
          query: scene.query,
          rows: scene.rows,
          note: scene.note,
          listed: scene.rows.length > 0 || scene.count !== undefined,
          open: null,
          unsaved: null,
          read: desk.mail.read,
          sent: desk.mail.sent,
          compose: null,
        },
      };
    case 'mail_open':
      return {
        ...desk,
        activeTab: MAIL_TAB,
        mail: {
          ...desk.mail,
          open: scene.email,
          unsaved: scene.email ? null : scene.emailId,
          compose: null,
          read: scene.email ? { ...desk.mail.read, [scene.emailId]: scene.email } : desk.mail.read,
        },
      };
    case 'page': {
      const office = officeTab(
        desk.tabs.map((t) => ({ key: t.key, title: t.title, view: 'view' in t ? t.view : undefined })),
        scene,
      );
      if (office) return withTab(desk, { ...office, tool: scene.tool, data: scene.data });
      return withTab(desk, {
        key: scene.tab,
        title: scene.title,
        tool: scene.tool,
        query: scene.query,
        data: scene.data,
      });
    }
    case 'party':
      if (isEmailSend(scene)) {
        const { headerLength: _, ...email } = emailParts(scene.outgoing);
        const reply = typeof scene.reply === 'string' ? withoutCodes(scene.reply) : undefined;
        const sent: SentEmail = { ...email, result: scene.error ? undefined : reply, error: scene.error };
        return {
          ...desk,
          activeTab: MAIL_TAB,
          mail: { ...desk.mail, sent: [...desk.mail.sent, sent], compose: sent },
        };
      }
      return withPartyItems(desk, scene.partyId, scene.party, [
        { from: 'assistant', text: scene.outgoing },
        scene.error ? { from: 'party', error: scene.error } : { from: 'party', data: scene.reply },
      ]);
    case 'think':
      return { ...desk, notes: [...desk.notes, scene.text] };
    case 'end_day':
      return { ...desk, notes: scene.note ? [...desk.notes, scene.note] : desk.notes };
    case 'new_day':
      return { ...desk, day: desk.day + 1, dayOpening: scene.opening };
    case 'hand_off':
      return { ...desk, handOff: scene.summary };
    case 'other':
      return { ...desk, notice: { tool: scene.tool, text: scene.error ?? scene.result } };
  }
}

export function deskAt(scenes: readonly Scene[], count: number, start: Desk = EMPTY_DESK): Desk {
  return scenes.slice(0, count).reduce(apply, start);
}
