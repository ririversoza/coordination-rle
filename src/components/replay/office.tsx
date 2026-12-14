import type { CSSProperties } from 'react';
import type { CalEvent, CalendarRow, OfficeView } from '@/lib/replay/office';
import styles from './replay.module.css';

// A calendar's days side by side with an hour grid, and a sheet as a spreadsheet grid. The step
// that changed one is highlighted, with the tool's answer above it.

// Tall enough for an hour's event to show its title, time and attendees on their own lines.
const HOUR_PX = 58;
// An event shorter than this shows its title and time on one line.
const ROOMY_PX = 44;
const SWATCHES = ['#4f7cff', '#16a34a', '#d97706', '#9333ea', '#db2777', '#0891b2'];
const MAX_DAYS = 4;

const minutesOf = (stamp: string): number => {
  const [, time = '00:00'] = stamp.split('T');
  const [h = '0', m = '0'] = time.split(':');
  return Number(h) * 60 + Number(m);
};
const dayOf = (stamp: string): string => stamp.split('T')[0] ?? stamp;
const clock = (stamp: string): string => stamp.split('T')[1] ?? '';

function dayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function Calendar({ view }: { view: Extract<OfficeView, { kind: 'calendar' }> }) {
  const byDay = new Map<string, CalEvent[]>();
  for (const event of view.events) {
    const day = dayOf(event.start);
    byDay.set(day, [...(byDay.get(day) ?? []), event]);
  }
  const changedDay = view.events.find((e) => e.id === view.changed);
  const allDays = [...byDay.keys()].sort();
  // Keep the changed event's day in view when there are more days than fit.
  const from = changedDay
    ? Math.max(0, Math.min(allDays.indexOf(dayOf(changedDay.start)), allDays.length - MAX_DAYS))
    : 0;
  const days = allDays.slice(from, from + MAX_DAYS);
  const shown = days.flatMap((d) => byDay.get(d) ?? []);
  const first = Math.min(8, ...shown.map((e) => Math.floor(minutesOf(e.start) / 60)));
  const last = Math.max(18, ...shown.map((e) => Math.ceil(minutesOf(e.end) / 60)));
  const hours = Array.from({ length: Math.max(1, last - first) }, (_, i) => first + i);

  if (view.events.length === 0) return <p className={styles.dim}>No events on this calendar.</p>;
  return (
    <div className={styles.calendar}>
      <div className={styles.calHead} style={{ '--days': days.length } as CSSProperties}>
        <span />
        {days.map((day) => (
          <strong key={day}>{dayLabel(day)}</strong>
        ))}
      </div>
      <div
        className={styles.calGrid}
        style={{ '--days': days.length, height: hours.length * HOUR_PX } as CSSProperties}
      >
        <div className={styles.calHours}>
          {hours.map((h) => (
            <span key={h} style={{ top: (h - first) * HOUR_PX }}>
              {String(h).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {days.map((day) => (
          <div key={day} className={styles.calDay}>
            {hours.map((h) => (
              <i key={h} style={{ top: (h - first) * HOUR_PX }} />
            ))}
            {(byDay.get(day) ?? []).map((event) => {
              const start = minutesOf(event.start);
              const sameDay = dayOf(event.end) === day;
              const end = sameDay ? Math.max(minutesOf(event.end), start + 20) : last * 60;
              const className = [
                styles.calEvent,
                event.id === view.changed ? styles.calChanged : '',
                event.cancelled ? styles.calCancelled : '',
              ].join(' ');
              const height = ((end - start) / 60) * HOUR_PX - 2;
              const when = `${clock(event.start)}–${clock(event.end)}${event.location ? ` · ${event.location}` : ''}`;
              return (
                <div
                  key={event.id}
                  className={height < ROOMY_PX ? `${className} ${styles.calEventShort}` : className}
                  title={[event.title, when, ...event.attendees].join('\n')}
                  style={{ top: ((start - first * 60) / 60) * HOUR_PX, height }}
                >
                  <strong>{event.title}</strong>
                  <span>{when}</span>
                  {height >= ROOMY_PX + 14 && event.attendees.length > 0 && (
                    <span>
                      {event.attendees.length} attendee{event.attendees.length === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {allDays.length > days.length && (
        <p className={styles.dim}>
          Showing {days.length} of {allDays.length} days with events.
        </p>
      )}
    </div>
  );
}

const columnLetter = (index: number): string =>
  index < 26 ? String.fromCharCode(65 + index) : `${columnLetter(Math.floor(index / 26) - 1)}${columnLetter(index % 26)}`;

const looksNumeric = (cell: string): boolean => /^-?\$?\d[\d,]*(\.\d+)?$/.test(cell);

function Sheet({ view }: { view: Extract<OfficeView, { kind: 'sheet' }> }) {
  // The row ID column is the tool's key, not something a person would see in the sheet.
  const visible = view.columns.map((_, i) => i).filter((i) => view.columns[i] !== 'id');
  const changedAt = view.changed ? view.columns.indexOf(view.changed.column) : -1;
  const changedCol = visible.indexOf(changedAt);
  const changedRow = view.changed ? view.rows.findIndex((cells) => cells[0] === view.changed?.row) : -1;
  const ref = changedCol >= 0 && changedRow >= 0 ? `${columnLetter(changedCol)}${changedRow + 2}` : '';
  const value = changedCol >= 0 && changedRow >= 0 ? (view.rows[changedRow]?.[changedAt] ?? '') : '';
  return (
    <div className={styles.sheet}>
      <div className={styles.formulaBar}>
        <span className={styles.cellRef}>{ref || 'A1'}</span>
        <span className={styles.fx}>fx</span>
        <span>{ref ? value : (view.columns[visible[0] ?? 0] ?? '')}</span>
      </div>
      <div className={styles.sheetScroll}>
        <table className={styles.sheetGrid}>
          <thead>
            <tr>
              <th className={styles.corner} />
              {visible.map((_, i) => (
                <th key={i} className={i === changedCol ? styles.headHot : undefined}>
                  {columnLetter(i)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className={styles.headerRow}>
              <th>1</th>
              {visible.map((at) => (
                <td key={at}>{view.columns[at].replaceAll('_', ' ')}</td>
              ))}
            </tr>
            {view.rows.map((cells, r) => (
              <tr key={r}>
                <th className={r === changedRow ? styles.headHot : undefined}>{r + 2}</th>
                {visible.map((at, c) => {
                  const cell = cells[at] ?? '';
                  const hot = r === changedRow && c === changedCol;
                  const classes = [looksNumeric(cell) ? styles.num : '', hot ? styles.cellChanged : ''].join(' ');
                  return (
                    <td key={c} className={classes.trim() || undefined}>
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 'America/Los_Angeles' reads 'Los Angeles', as calendar apps name a zone by its city.
const zoneName = (zone: string): string => (zone.split('/').pop() ?? zone).replaceAll('_', ' ');

// The calendars the client has, as a calendar app's list: each with its colour, owner and time
// zone. A row whose calendar the assistant opened later in the replay opens that tab.
function Calendars({
  timezone,
  calendars,
  onOpen,
}: {
  timezone: string;
  calendars: CalendarRow[];
  onOpen?: (calendarId: string) => (() => void) | undefined;
}) {
  return (
    <div className={styles.calList}>
      <p className={styles.dim}>Client's time zone: {timezone}</p>
      <table className={styles.calTable}>
        <thead>
          <tr>
            <th aria-label="Shown" />
            <th>Calendar</th>
            <th>Owner</th>
            <th>Time zone</th>
          </tr>
        </thead>
        <tbody>
          {calendars.map((cal, index) => {
            const open = onOpen?.(cal.id);
            return (
              <tr key={cal.id} className={open ? styles.calRowLink : undefined} onClick={open}>
                <td>
                  <span
                    className={styles.calCheck}
                    style={{ '--swatch': SWATCHES[index % SWATCHES.length] } as CSSProperties}
                    aria-hidden
                  >
                    ✓
                  </span>
                </td>
                <td>
                  {open ? (
                    <button type="button" className={styles.linkButton} onClick={open}>
                      {cal.name}
                    </button>
                  ) : (
                    cal.name
                  )}
                </td>
                <td>{cal.owner}</td>
                <td title={cal.timezone}>{zoneName(cal.timezone)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Office({
  view,
  onOpenCalendar,
}: {
  view: OfficeView;
  onOpenCalendar?: (calendarId: string) => (() => void) | undefined;
}) {
  if (view.kind === 'calendars')
    return <Calendars timezone={view.timezone} calendars={view.calendars} onOpen={onOpenCalendar} />;
  return (
    <>
      {view.action && <div className={styles.officeToast}>{view.action}</div>}
      {view.kind === 'calendar' ? <Calendar view={view} /> : <Sheet view={view} />}
    </>
  );
}
