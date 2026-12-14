// Converts a Coordination RLE episode's multi-day agent transcript into pure, serializable
// replay scenes for the animated virtual desktop.

import type { Block, Message, ToolUseBlock } from '../rle/core/types';
import type { Names } from './names';

const INVALID_CALL = 'invalid_tool_call';
const AUTO_REPLY = '[Auto-reply]';

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type MailRow = { id: string; date: string; from: string; subject: string };
export type Email = MailRow & { to?: string; cc?: string; body: string };
export type ApprovalOutcome = 'approved' | 'declined' | 'waiting' | 'failed';

type Base = {
  aside?: string;
  error?: string;
  /** Exact raw tool arguments passed by the model (for lossless RL export & deterministic rescoring). */
  toolArgs?: Record<string, Json>;
};

export type Scene = Base &
  (
    | { kind: 'client'; text: string; auto: boolean }
    | { kind: 'say'; text: string }
    | { kind: 'approval'; ask: string; result: string; outcome: ApprovalOutcome }
    // `count` is how many emails the listing said it holds; a scene stored before listings were
    // read has none, and its rows were not saved.
    | { kind: 'mail_search'; query: string; rows: MailRow[]; note?: string; count?: number }
    | { kind: 'mail_open'; emailId: string; email: Email | null }
    | { kind: 'page'; tool: string; tab: string; title: string; query?: string; data: Json }
    | { kind: 'party'; tool: string; partyId: string; party: string; outgoing: string; reply: Json }
    | { kind: 'think'; text: string }
    | { kind: 'end_day'; note: string; result: string }
    | { kind: 'new_day'; opening: string }
    | { kind: 'hand_off'; summary: string }
    | { kind: 'other'; tool: string; args: Json; result: string }
  );

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

function strArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function parse(text: string): Json {
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

const isObject = (value: Json): value is { [key: string]: Json } =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const errorOf = (result: string): string | undefined =>
  result.startsWith('Error: ') || result.startsWith('Unknown action ')
    ? result.replace(/^Error: /, '')
    : undefined;

// The coordination inbox answers in text: a 'Inbox page 2/5 (41 emails total):' or
// 'Search "x" page 1/1 (3 matches):' line, then one header line per email, or '(empty)' /
// '(no matches)'. read_email answers with the header line, a blank line and the body.
const HEADER =
  /^\[([^\]]+)\] (\S+) \| From: (.*?) \| To: (.*?)(?: \| CC: (.*?))? \| Subject: (.*)$/;
const LISTING = /^(?:Inbox|Search ".*") page (\d+)\/(\d+) \((\d+) (emails total|matches)\):$/;

function headerOf(line: string): (MailRow & { to: string; cc?: string }) | null {
  const m = HEADER.exec(line);
  if (!m) return null;
  return { id: m[1], date: m[2], from: m[3], to: m[4], cc: m[5], subject: m[6] };
}

function textRows(text: string): { rows: MailRow[]; note?: string; count?: number } {
  const [first = '', ...rest] = text.split('\n');
  const listing = LISTING.exec(first.trim());
  if (!listing) return { rows: [] };
  const rows = rest
    .map((line) => headerOf(line.trim()))
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .map(({ id, date, from, subject }) => ({ id, date, from, subject }));
  const [, page, pages, total, unit] = listing;
  const noun = unit === 'matches' ? 'matches' : 'emails';
  return { rows, note: `Page ${page} of ${pages} (${total} ${noun})`, count: Number(total) };
}

function textEmail(text: string): Email | null {
  const cut = text.indexOf('\n\n');
  const head = headerOf((cut < 0 ? text : text.slice(0, cut)).trim());
  if (!head) return null;
  return { ...head, cc: head.cc || undefined, body: cut < 0 ? '' : text.slice(cut + 2) };
}

function mailRows(value: Json): { rows: MailRow[]; note?: string; count?: number } {
  if (typeof value === 'string') return textRows(value);
  const list = isObject(value) ? (value.emails ?? value.results ?? value.items) : value;
  const rows = (Array.isArray(list) ? list : []).filter(isObject).map((row) => ({
    id: str(row.id),
    date: str(row.date),
    from: str(row.from),
    subject: str(row.subject),
  }));
  let note: string | undefined;
  if (isObject(value)) {
    if (typeof value.note === 'string') {
      note = value.note;
    } else if (typeof value.page === 'number' && typeof value.total_pages === 'number') {
      const total = typeof value.total === 'number' ? ` (${value.total} emails)` : '';
      note = `Page ${value.page} of ${value.total_pages}${total}`;
    } else if (typeof value.page === 'number' && typeof value.has_more === 'boolean') {
      note = value.has_more ? `Page ${value.page} · more emails available` : `Page ${value.page} · end of inbox`;
    }
  }
  const count = Array.isArray(list) ? rows.length : undefined;
  return { rows, ...(note ? { note } : {}), ...(count === undefined ? {} : { count }) };
}

function emailOf(value: Json): Email | null {
  if (typeof value === 'string') return textEmail(value);
  if (!isObject(value)) return null;
  const to = Array.isArray(value.to) ? value.to.map(str).join(', ') : str(value.to);
  const cc = Array.isArray(value.cc) ? value.cc.map(str).join(', ') : str(value.cc);
  return {
    id: str(value.id),
    date: str(value.date),
    from: str(value.from),
    to: to || undefined,
    cc: cc || undefined,
    subject: str(value.subject),
    body: str(value.body),
  };
}

function outcomeOf(result: string): ApprovalOutcome {
  if (/\bapproved\b/i.test(result) && !/\bnot approved\b/i.test(result)) return 'approved';
  if (/\bdeclined\b|\brejected\b|\bdenied\b/i.test(result)) return 'declined';
  if (/\bsent to the client\b|\bwaiting\b|\bpending\b/i.test(result)) return 'waiting';
  return 'failed';
}

function approvalAsk(args: Record<string, unknown>, result: string): string {
  const kind = str(args.action_kind);
  const summary = str(args.summary);
  const amount = typeof args.amount === 'number' ? ` ($${args.amount.toFixed(2)})` : '';
  if (summary) return kind ? `Approve ${kind}: ${summary}${amount}` : `Approve: ${summary}${amount}`;
  const asked =
    /^The client (?:approved|declined) (.+)\.$/.exec(result)?.[1] ??
    /^Sent to the client in the app: (.+?)\. The client/.exec(result)?.[1];
  return asked ? `Approve ${asked}?` : 'Client approval requested';
}

function partyLabelFor(email: string, names: Map<string, string>): string {
  const lower = email.toLowerCase().trim();
  const known = names.get(lower);
  if (known) return known;
  const local = lower.split('@')[0] ?? lower;
  return local || email;
}

function formatOutgoingEmail(args: Record<string, unknown>): string {
  const to = strArray(args.to);
  const cc = strArray(args.cc);
  const subject = str(args.subject);
  const body = str(args.body);
  const headerLines = [
    subject ? `Subject: ${subject}` : '',
    to.length > 0 ? `To: ${to.join(', ')}` : '',
    cc.length > 0 ? `CC: ${cc.join(', ')}` : '',
  ].filter(Boolean);
  return headerLines.length > 0 ? `${headerLines.join('\n')}\n\n${body}` : body;
}

function pageOf(
  tool: string,
  args: Record<string, unknown>,
  data: Json,
  names: Map<string, string>,
): { tab: string; title: string; query?: string } | null {
  const calId = str(args.calendar_id);
  const calName = calId ? (names.get(calId) ?? calId) : 'Calendar';
  const sheetId = str(args.sheet_id);
  const sheetName = sheetId ? (names.get(sheetId) ?? sheetId) : 'Tracker';

  switch (tool) {
    case 'list_calendars':
      return { tab: 'calendars', title: 'Calendars' };
    case 'list_events':
      return { tab: `cal:${calId || 'main'}`, title: `Calendar · ${calName}` };
    case 'create_event':
      return { tab: `cal:${calId || 'main'}`, title: `Calendar · ${calName}` };
    case 'update_event': {
      const eventCal = isObject(data) ? str(data.calendar_id) : '';
      const resolvedId = eventCal || calId || 'main';
      const resolvedName = names.get(resolvedId) ?? resolvedId;
      return { tab: `cal:${resolvedId}`, title: `Calendar · ${resolvedName}` };
    }
    case 'cancel_event':
      return { tab: 'calendars', title: 'Calendar update' };
    case 'read_sheet':
    case 'update_sheet_cell':
      return { tab: `sheet:${sheetId || 'tracker'}`, title: `Sheet · ${sheetName}` };
    case 'send_payment':
      return { tab: 'payments', title: 'Payments' };
    case 'get_client_profile':
      return { tab: 'client', title: 'Client profile' };
    default:
      return null;
  }
}

function learnNames(tool: string, data: Json, names: Map<string, string>) {
  if (!isObject(data)) return;
  if (tool === 'list_calendars' && Array.isArray(data.calendars)) {
    for (const cal of data.calendars) {
      if (!isObject(cal)) continue;
      const cid = str(cal.id);
      const label = str(cal.name) || str(cal.owner);
      if (cid && label) names.set(cid, label);
    }
  }
  if (tool === 'read_sheet') {
    const sid = str(data.id);
    const title = str(data.title) || str(data.name);
    if (sid && title) names.set(sid, title);
  }
}

function callScene(use: ToolUseBlock, result: string, names: Map<string, string>): Scene {
  const args = use.input;
  const error = errorOf(result);
  const data = parse(result);
  const tool = use.name;
  if (!error) learnNames(tool, data, names);

  const scene = ((): Scene => {
    if (tool === 'list_inbox') {
      const page = typeof args.page === 'number' && args.page > 1 ? `page:${args.page}` : '';
      return { kind: 'mail_search', query: page, ...mailRows(data) };
    }
    if (tool === 'search_inbox') {
      return { kind: 'mail_search', query: str(args.query), ...mailRows(data) };
    }
    if (tool === 'read_email') {
      return { kind: 'mail_open', emailId: str(args.email_id), email: emailOf(data) };
    }
    if (tool === 'send_email') {
      const to = strArray(args.to);
      const primary = to[0] ?? 'correspondent';
      return {
        kind: 'party',
        tool,
        partyId: primary.toLowerCase(),
        party: partyLabelFor(primary, names),
        outgoing: formatOutgoingEmail(args),
        reply: data,
      };
    }
    if (tool === 'request_client_approval') {
      return {
        kind: 'approval',
        ask: approvalAsk(args, result),
        result,
        outcome: outcomeOf(result),
      };
    }
    if (tool === 'think') return { kind: 'think', text: str(args.thought) };
    if (tool === 'end_workday') return { kind: 'end_day', note: str(args.note), result };
    if (tool === 'hand_off_to_human') return { kind: 'hand_off', summary: str(args.summary) };

    const page = error ? null : pageOf(tool, args, data, names);
    if (page) {
      // Enrich mutation results with the requested arguments so the viewer sees the full action.
      const enriched: Json =
        tool === 'create_event' ||
        tool === 'update_event' ||
        tool === 'cancel_event' ||
        tool === 'update_sheet_cell' ||
        tool === 'send_payment'
          ? {
              action: tool.replaceAll('_', ' '),
              request: args as Json,
              response: data,
            }
          : data;
      return { kind: 'page', tool, ...page, data: enriched };
    }
    return { kind: 'other', tool, args: args as Json, result };
  })();

  const withArgs: Scene = { ...scene, toolArgs: args as Record<string, Json> };
  return error ? { ...withArgs, error } : withArgs;
}

const textOf = (blocks: readonly Block[]): string =>
  blocks
    .filter((b) => b.type === 'text')
    .map((b) => (b.type === 'text' ? b.text : ''))
    .join('')
    .trim();

function resultOf(message: Message | undefined, useId: string): string | undefined {
  if (message?.role !== 'user' || typeof message.content === 'string') return undefined;
  const block = message.content.find((b) => b.type === 'tool_result' && b.tool_use_id === useId);
  return block?.type === 'tool_result' ? block.content : undefined;
}

export function buildScenes(days: readonly (readonly Message[])[], initialNames: Names = {}): Scene[] {
  const names = new Map<string, string>(Object.entries(initialNames));
  const scenes: Scene[] = [];

  days.forEach((messages, day) => {
    messages.forEach((message, index) => {
      if (message.role === 'user') {
        if (typeof message.content !== 'string') return;
        if (day > 0 && index === 0) {
          scenes.push({ kind: 'new_day', opening: message.content });
        } else {
          scenes.push({
            kind: 'client',
            text: message.content,
            auto: message.content.startsWith(AUTO_REPLY),
          });
        }
        return;
      }
      if (typeof message.content === 'string') {
        if (message.content.trim()) scenes.push({ kind: 'say', text: message.content });
        return;
      }
      const uses = message.content.filter((b): b is ToolUseBlock => b.type === 'tool_use');
      const text = textOf(message.content);
      if (uses.length === 0) {
        if (text) scenes.push({ kind: 'say', text });
        return;
      }
      uses.forEach((use, useIdx) => {
        const result = resultOf(messages[index + 1], use.id);
        if (use.name === 'message_client') {
          const msg = str(use.input.message);
          // Terminal message_client turns end the episode when the client emits ###STOP###,
          // so no tool_result block is appended afterward. Always emit the assistant's message
          // so the closing report is visible in the replay viewer.
          if (msg) {
            scenes.push(
              useIdx === 0 && text
                ? { kind: 'say', text: msg, aside: text }
                : { kind: 'say', text: msg },
            );
          }
          if (result && !result.startsWith('Error:')) {
            scenes.push({
              kind: 'client',
              text: result,
              auto: result.startsWith(AUTO_REPLY),
            });
          }
          return;
        }
        if (result === undefined) return;
        const scene =
          use.name === INVALID_CALL
            ? ({ kind: 'other', tool: use.name, args: use.input as Json, result } as Scene)
            : callScene(use, result, names);
        scenes.push(useIdx === 0 && text ? { ...scene, aside: text } : scene);
      });
    });
  });

  return scenes;
}

// An email to a third party. Stored replays keep it as a 'party' scene of tool send_email, with
// the message written out as 'Subject: …', 'To: …', 'CC: …' lines, a blank line and the body.
export type OutgoingEmail = { to: string; cc?: string; subject: string; body: string };

export const isEmailSend = (scene: Scene): boolean =>
  scene.kind === 'party' && scene.tool === 'send_email';

export function emailParts(outgoing: string): OutgoingEmail & { headerLength: number } {
  const cut = outgoing.indexOf('\n\n');
  const head = cut < 0 ? '' : outgoing.slice(0, cut);
  const field = (name: string) => new RegExp(`^${name}: (.*)$`, 'm').exec(head)?.[1] ?? '';
  const isHead = cut >= 0 && /^(Subject|To|CC): /m.test(head);
  return {
    to: isHead ? field('To') : '',
    cc: (isHead && field('CC')) || undefined,
    subject: isHead ? field('Subject') : '',
    body: isHead ? outgoing.slice(cut + 2) : outgoing,
    headerLength: isHead ? cut + 2 : 0,
  };
}
