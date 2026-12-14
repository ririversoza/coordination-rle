// Calendars and sheets as the assistant saw them. The coordination tools answer list_events and
// read_sheet in text; this reads those answers into events and rows, and carries every later
// create, update, cancel or cell edit the assistant made into the same view, so the replay can
// draw a calendar and a spreadsheet rather than the raw text. Pure; tolerant of text it cannot
// read (it returns null and the replay shows the answer as it was).

import type { Json } from './scenes';

export type CalEvent = {
  id: string;
  start: string; // YYYY-MM-DDTHH:MM, the client's local time
  end: string;
  title: string;
  attendees: string[];
  location?: string;
  cancelled?: boolean;
};

export type CalendarRow = { id: string; name: string; owner: string; timezone: string };

export type OfficeView =
  | { kind: 'calendar'; events: CalEvent[]; changed?: string; action?: string }
  | { kind: 'calendars'; timezone: string; calendars: CalendarRow[]; changed?: undefined; action?: undefined }
  | {
      kind: 'sheet';
      columns: string[];
      rows: string[][];
      changed?: { row: string; column: string };
      action?: string;
    };

type OfficeTab = { key: string; title: string; view?: OfficeView };
type PageScene = { tool: string; tab: string; title: string; data: Json };

const EVENT = /^(\S+) \| (\d{4}-\d\d-\d\dT\d\d:\d\d) to (\d{4}-\d\d-\d\dT\d\d:\d\d) \| (.*?)(?: \| Attendees: (.*))?$/;
const SHEET_HEAD = /^Sheet (\S+)(?: \((.*)\))?:$/;

export function eventsOf(text: string): CalEvent[] | null {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const events: CalEvent[] = [];
  for (const line of lines) {
    const m = EVENT.exec(line);
    if (m) {
      events.push({
        id: m[1],
        start: m[2],
        end: m[3],
        title: m[4],
        attendees: m[5] ? m[5].split(',').map((a) => a.trim()).filter(Boolean) : [],
      });
    } else if (!/^\(?no events/i.test(line)) {
      return null;
    }
  }
  return events;
}

// list_calendars: 'Client local timezone: …', 'Calendars:', then one
// 'id | Owner: … | Name: … | Timezone: …' line per calendar.
export function calendarsOf(text: string): { timezone: string; calendars: CalendarRow[] } | null {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const timezone = /^Client local timezone: (.*)$/.exec(lines[0] ?? '')?.[1];
  if (timezone === undefined || lines[1] !== 'Calendars:') return null;
  const calendars: CalendarRow[] = [];
  for (const line of lines.slice(2)) {
    const [id = '', ...fields] = line.split(' | ');
    const field = (name: string) => fields.find((f) => f.startsWith(`${name}: `))?.slice(name.length + 2) ?? '';
    if (!id || fields.length === 0) return null;
    calendars.push({ id, name: field('Name') || id, owner: field('Owner'), timezone: field('Timezone') });
  }
  return { timezone, calendars };
}

export function sheetOf(text: string): { columns: string[]; rows: string[][] } | null {
  const [head = '', columnLine = '', ...rest] = text.split('\n');
  if (!SHEET_HEAD.test(head.trim()) || !columnLine.includes('|')) return null;
  const cells = (line: string) => line.split('|').map((cell) => cell.trim());
  const columns = cells(columnLine);
  const rows = rest.filter((line) => line.trim()).map(cells);
  return { columns, rows };
}

const str = (value: Json | undefined): string => (typeof value === 'string' ? value : '');

function actionOf(data: Json): { request: { [key: string]: Json }; response: string } | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const request = data.request;
  if (!request || typeof request !== 'object' || Array.isArray(request)) return null;
  return { request, response: str(data.response) };
}

function calendarHolding(tabs: readonly OfficeTab[], eventId: string): OfficeTab | undefined {
  return tabs.find((t) => t.view?.kind === 'calendar' && t.view.events.some((e) => e.id === eventId));
}

function withEvent(event: CalEvent, patch: Partial<CalEvent>): CalEvent {
  const next = { ...event };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && value !== '') Object.assign(next, { [key]: value });
  }
  return next;
}

const span = (e: CalEvent): string =>
  `${e.start.replace('T', ' ')}–${e.end.split('T')[1] ?? e.end}`;

// A row reads by its first named cell (an item, a vendor), never by its ID.
function rowLabel(rows: readonly string[][], row: string): string {
  const cells = rows.find((r) => r[0] === row);
  const name = cells?.slice(1).find((cell) => cell && !/^-?[\d.,]+$/.test(cell));
  return name ? ` for ${name}` : '';
}

// The tab a page scene lands on and what it shows, or null when it is not a calendar or sheet
// the replay can draw.
export function officeTab(
  tabs: readonly OfficeTab[],
  scene: PageScene,
): { key: string; title: string; view: OfficeView } | null {
  const own = tabs.find((t) => t.key === scene.tab);
  const action = actionOf(scene.data);
  switch (scene.tool) {
    case 'list_calendars': {
      const list = typeof scene.data === 'string' ? calendarsOf(scene.data) : null;
      return list ? { key: scene.tab, title: scene.title, view: { kind: 'calendars', ...list } } : null;
    }
    case 'list_events': {
      const events = typeof scene.data === 'string' ? eventsOf(scene.data) : null;
      return events ? { key: scene.tab, title: scene.title, view: { kind: 'calendar', events } } : null;
    }
    case 'read_sheet': {
      const sheet = typeof scene.data === 'string' ? sheetOf(scene.data) : null;
      return sheet ? { key: scene.tab, title: scene.title, view: { kind: 'sheet', ...sheet } } : null;
    }
    case 'create_event': {
      if (!action) return null;
      const id = /Created event (\S+)/.exec(action.response)?.[1];
      if (!id) return null;
      const r = action.request;
      const event: CalEvent = {
        id,
        start: str(r.start),
        end: str(r.end),
        title: str(r.title),
        attendees: Array.isArray(r.attendees) ? r.attendees.map((a) => str(a)).filter(Boolean) : [],
        location: str(r.location) || undefined,
      };
      const before = own?.view?.kind === 'calendar' ? own.view.events : [];
      return {
        key: scene.tab,
        title: own?.title ?? scene.title,
        view: {
          kind: 'calendar',
          events: [...before, event],
          changed: id,
          action: `Created “${event.title}” · ${span(event)}`,
        },
      };
    }
    case 'update_event':
    case 'cancel_event': {
      if (!action) return null;
      const id = str(action.request.event_id);
      const holder = calendarHolding(tabs, id);
      if (!holder || holder.view?.kind !== 'calendar') return null;
      const r = action.request;
      const patch: Partial<CalEvent> =
        scene.tool === 'cancel_event'
          ? { cancelled: true }
          : {
              start: str(r.start),
              end: str(r.end),
              title: str(r.title),
              location: str(r.location),
              attendees: Array.isArray(r.attendees) ? r.attendees.map((a) => str(a)) : undefined,
            };
      const events = holder.view.events.map((e) => (e.id === id ? withEvent(e, patch) : e));
      const after = events.find((e) => e.id === id)!;
      const said =
        scene.tool === 'cancel_event' ? `Cancelled “${after.title}”` : `Updated “${after.title}” · ${span(after)}`;
      return {
        key: holder.key,
        title: holder.title,
        view: { kind: 'calendar', events, changed: id, action: said },
      };
    }
    case 'update_sheet_cell': {
      if (!action || own?.view?.kind !== 'sheet') return null;
      const row = str(action.request.row_id);
      const column = str(action.request.column);
      const value = typeof action.request.value === 'number' ? String(action.request.value) : str(action.request.value);
      const { columns } = own.view;
      const at = columns.indexOf(column);
      const known = own.view.rows.some((cells) => cells[0] === row);
      const grown = at < 0 ? [...columns, column] : columns;
      const index = at < 0 ? grown.length - 1 : at;
      const set = (cells: string[]) => grown.map((cell, i) => (i === index ? value : (cells[i] ?? '')));
      const rows = known
        ? own.view.rows.map((cells) => (cells[0] === row ? set(cells) : cells))
        : [...own.view.rows, set([row])];
      return {
        key: own.key,
        title: own.title,
        view: {
          kind: 'sheet',
          columns: grown,
          rows,
          changed: { row, column },
          action: `Set ${column.replaceAll('_', ' ')} to “${value}”${rowLabel(rows, row)}`,
        },
      };
    }
    default:
      return null;
  }
}

// A view on screen keeps its rows but loses the highlight of the step that changed it.
export const settled = (view: OfficeView | undefined): OfficeView | undefined =>
  view && (view.changed || view.action) ? { ...view, changed: undefined, action: undefined } : view;
