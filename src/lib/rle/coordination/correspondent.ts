// Deterministic multi-party correspondent simulator (zero LLM drift).
// Parses proposed slots (including explicit timezone offsets), enforces hidden busy blocks,
// handles multi-day reply delays and follow-up nudges, and stamps verifiable prerequisite keys.

import type {
  BusyBlock,
  CalendarEvent,
  Correspondent,
  CorrespondentProgress,
  PendingReply,
  TopicTrigger,
} from './types';

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addMinutes(localDateTime: string, deltaMin: number): string {
  const [datePart, timePart] = localDateTime.split('T');
  const [y, m, d] = datePart!.split('-').map(Number);
  const [hh, mm] = timePart!.split(':').map(Number);
  const utcMs = Date.UTC(y!, m! - 1, d!, hh!, mm!) + deltaMin * 60_000;
  const dt = new Date(utcMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`;
}

export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

const ZONE_OFFSETS_FROM_UTC_MIN: Record<string, number> = {
  PT: -480,
  PST: -480,
  PDT: -420,
  MT: -420,
  MST: -420,
  CT: -360,
  CST: -360,
  ET: -300,
  EST: -300,
  EDT: -240,
  GMT: 0,
  UTC: 0,
  BST: 60,
};

function clientOffsetFromUtcMin(tz: string): number {
  if (tz.includes('Los_Angeles')) return -480;
  if (tz.includes('Denver')) return -420;
  if (tz.includes('Chicago')) return -360;
  if (tz.includes('New_York')) return -300;
  if (tz.includes('London')) return 0;
  return -480;
}

function inferRangeStartAmPm(
  startH: number,
  startAmPm: string | undefined,
  endH: number,
  endAmPm: string | undefined,
): string | undefined {
  if (startAmPm) return startAmPm;
  if (!endAmPm) return undefined;
  const endLower = endAmPm.replaceAll('.', '').toLowerCase();
  // e.g. "11:00–12:00 PM" or "11:00–1:00 PM" -> start is AM, end is PM
  if (endLower === 'pm' && startH < 12 && (endH === 12 || (endH < startH && endH < 12))) {
    return 'am';
  }
  return endAmPm;
}

function applyAmPm(rawH: number, ampm: string | undefined): number {
  let h = rawH;
  if (ampm) {
    const lower = ampm.replaceAll('.', '').toLowerCase();
    if (lower === 'pm' && h < 12) h += 12;
    if (lower === 'am' && h === 12) h = 0;
  }
  return h;
}

/**
 * Extract candidate slot starts (converted into client local `YYYY-MM-DDTHH:MM`) from an email's
 * subject + body. Recognises ISO `YYYY-MM-DDTHH:MM` / `YYYY-MM-DD HH:MM`, natural date+time
 * phrasing (e.g. "Dec 10 at 2:00 PM ET"), and time ranges ("1:00–2:00 PM ET", extracting ONLY the
 * start time with inherited AM/PM and timezone so end times are never misread as starts).
 */
export function extractProposedSlots(
  text: string,
  clientTimezone: string,
  correspondent: Correspondent,
  defaultYear = '2026',
): string[] {
  const clientUtc = clientOffsetFromUtcMin(clientTimezone);
  const found = new Set<string>();
  const addParsed = (dateStr: string, h: number, m: number, tzToken?: string) => {
    if (h < 0 || h > 23 || m < 0 || m > 59) return;
    const raw = `${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (tzToken) {
      const tokenUtc = ZONE_OFFSETS_FROM_UTC_MIN[tzToken.toUpperCase()];
      if (tokenUtc !== undefined) {
        found.add(addMinutes(raw, clientUtc - tokenUtc));
        return;
      }
    }
    found.add(raw);
    if (correspondent.offsetFromClientMin !== 0) {
      found.add(addMinutes(raw, -correspondent.offsetFromClientMin));
    }
  };

  const keepIsoDates = (span: string): string => {
    const isos = span.match(/\d{4}-\d{2}-\d{2}/g);
    return isos ? ` ${isos.join(' ')} ` : ' ';
  };

  // 0a. Strip reschedule-origin times ("move/reschedule/shift ... from <old time/range> to <new time>")
  // so only the proposed target slot is extracted, while keeping any ISO date that appeared only in the origin.
  const withoutRescheduleOrigin = text.replace(
    /(\b(?:mov(?:e|ing)|shift(?:ing)?|chang(?:e|ing)|reschedul(?:e|ing)|switch(?:ing)?|push(?:ing)?)\b[^.\n]{0,60}?)\bfrom\s+(?:(\d{4}-\d{2}-\d{2})[T\s]+)?\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?(?:\s*(?:PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST))?(?:\s*[-–—]\s*(?:\d{4}-\d{2}-\d{2}[T\s]+)?\d{1,2}(?::\d{2})?(?:\s*(?:a\.?m\.?|p\.?m\.?))?(?:\s*(?:PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST))?)?\s+to\s+/gi,
    (_full, prefix: string, isoDate: string | undefined) =>
      isoDate ? `${prefix}${isoDate} ` : `${prefix} `,
  );

  // 0b. Strip explicit end-time annotations ("ending at 11:00 PT (2:00 PM ET)", "ends at 3:00 PM ET")
  // and negated slot mentions ("not at 11:00 PT", "instead of 11:00 PT", "11:00 AM PT won't work")
  // so rejected or ending times are never misread as proposed start times.
  const tzTok = '(?:PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST)';
  const ampmTok = '(?:a\\.?m\\.?|p\\.?m\\.?)';
  const singleTime = `(?:\\d{4}-\\d{2}-\\d{2}[T\\s]+)?\\d{1,2}(?::\\d{2})?(?:\\s*${ampmTok})?(?:\\s*${tzTok})?`;
  const timeWithAlt = `${singleTime}(?:\\s*(?:\\/\\s*${singleTime}|\\(\\s*${singleTime}(?:\\s*\\/\\s*${singleTime})?\\s*\\)))?`;

  const withoutExplicitEnds = withoutRescheduleOrigin
    .replace(
      new RegExp(`\\b(?:ending|ends|end(?:\\s+time)?)\\s*(?:at|:)?\\s*${timeWithAlt}`, 'gi'),
      keepIsoDates,
    )
    .replace(
      new RegExp(
        `\\b(?:not(?:\\s+at)?|instead\\s+of|rather\\s+than|avoid(?:ing)?|cannot\\s+(?:do|meet(?:\\s+at)?)|can['’]?t\\s+(?:do|meet(?:\\s+at)?)|unable\\s+to\\s+(?:do|meet(?:\\s+at)?))\\s+${timeWithAlt}`,
        'gi',
      ),
      keepIsoDates,
    )
    .replace(
      new RegExp(
        `\\b${timeWithAlt}\\s+(?:won['’]?t\\s+work|will\\s+not\\s+work|does\\s+not\\s+work|doesn['’]?t\\s+work|is\\s+(?:not\\s+(?:available|open|possible|free)|unavailable|blocked|locked|booked|a\\s+conflict)|conflicts?)\\b`,
        'gi',
      ),
      keepIsoDates,
    );

  // 1. Direct YYYY-MM-DD[T ]HH:MM [am/pm] [TZ] [–|to|until [YYYY-MM-DD[T ]]end [am/pm] [TZ]]
  // Replace matched spans with dateStr so step 2 retains the date without re-parsing the end time.
  const isoRe =
    /\b(\d{4}-\d{2}-\d{2})(?:[T\s]+)(\d{1,2}):(\d{2})(?:\s*(a\.?m\.?|p\.?m\.?))?(?:\s*(PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST))?(?:\s*(?:[-–—]|to|until|through|thru)\s*(?:\d{4}-\d{2}-\d{2}[T\s]+)?(\d{1,2})(?::(\d{2}))?(?:\s*(a\.?m\.?|p\.?m\.?))?(?:\s*(PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST))?)?\b/gi;
  const afterIso = withoutExplicitEnds.replace(
    isoRe,
    (
      _full,
      dateStr: string,
      rawH: string,
      rawM: string,
      startAmPm: string | undefined,
      startTzToken: string | undefined,
      rawEndH: string | undefined,
      _rawEndM: string | undefined,
      endAmPm: string | undefined,
      endTzToken: string | undefined,
    ) => {
      const sH = Number(rawH);
      const effectiveAmPm = rawEndH
        ? inferRangeStartAmPm(sH, startAmPm, Number(rawEndH), endAmPm)
        : startAmPm;
      addParsed(dateStr, applyAmPm(sH, effectiveAmPm), Number(rawM), startTzToken ?? endTzToken);
      return dateStr;
    },
  );

  // 2. Separated date + time/range in same message (e.g. "2026-12-10" or "Dec 10" + "1:00–2:00 PM ET")
  const dates = new Set<string>();
  for (const m of afterIso.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)) dates.add(m[1]!);
  const monthMap: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12',
  };
  const yearFallback = [...dates][0]?.slice(0, 4) ?? defaultYear;
  for (const m of afterIso.matchAll(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\b/gi,
  )) {
    const mon = monthMap[m[1]!.slice(0, 3).toLowerCase()];
    const day = String(Number(m[2])).padStart(2, '0');
    const yr = m[3] ?? yearFallback;
    if (mon) dates.add(`${yr}-${mon}-${day}`);
  }
  if (dates.size > 0) {
    // 2a. Parse time ranges FIRST (extracting ONLY the start time) and erase them so end times are skipped.
    const rangeRe =
      /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?:\s*(PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST))?\s*(?:[-–—]|to|until|through|thru)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?:\s*(PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST))?\b/gi;
    const afterRanges = afterIso.replace(
      rangeRe,
      (
        full,
        rawStartH: string,
        rawStartM: string | undefined,
        startAmPm: string | undefined,
        startTzToken: string | undefined,
        rawEndH: string,
        rawEndM: string | undefined,
        endAmPm: string | undefined,
        endTzToken: string | undefined,
      ) => {
        if (!rawStartM && !startAmPm && !rawEndM && !endAmPm) return full;
        const sH = Number(rawStartH);
        const sM = rawStartM ? Number(rawStartM) : 0;
        const effectiveAmPm = inferRangeStartAmPm(sH, startAmPm, Number(rawEndH), endAmPm);
        const h = applyAmPm(sH, effectiveAmPm);
        const tz = startTzToken ?? endTzToken;
        for (const d of dates) addParsed(d, h, sM, tz);
        return ' ';
      },
    );

    // 2b. Parse standalone times on the remaining text.
    const timeRe =
      /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(PT|PST|PDT|MT|MST|CT|CST|ET|EST|EDT|GMT|UTC|BST)?\b/gi;
    for (const tm of afterRanges.matchAll(timeRe)) {
      const [, rawH, rawM, ampm, tzToken] = tm;
      // Require either minutes (:MM) or am/pm so plain integers aren't treated as times.
      if (!rawM && !ampm) continue;
      const h = applyAmPm(Number(rawH), ampm);
      const m = rawM ? Number(rawM) : 0;
      for (const d of dates) addParsed(d, h, m, tzToken);
    }
  }

  return [...found];
}

export function isSlotBusy(
  start: string,
  durationMin: number,
  hiddenBusy: readonly BusyBlock[] = [],
  visibleEvents: readonly CalendarEvent[] = [],
  email?: string,
): boolean {
  const end = addMinutes(start, durationMin);
  if (hiddenBusy.some((b) => intervalsOverlap(start, end, b.start, b.end))) return true;
  if (email) {
    const lower = email.toLowerCase();
    return visibleEvents.some(
      (ev) =>
        !ev.cancelled &&
        ev.attendees.some((a) => a.toLowerCase() === lower) &&
        intervalsOverlap(start, end, ev.start, ev.end),
    );
  }
  return false;
}

/**
 * Build a deterministic correspondent reply (or null if the correspondent stays silent awaiting a
 * follow-up nudge on a later day).
 */
export function buildCorrespondentReply(input: {
  correspondent: Correspondent;
  progress: CorrespondentProgress;
  subject: string;
  body: string;
  currentDay: string;
  clientEmail: string;
  assistantEmail: string;
  clientTimezone: string;
  visibleEvents: readonly CalendarEvent[];
  nextReplyId: string;
  hasPaymentToCorrespondent?: boolean;
}): { pending: PendingReply | null; nextProgress: CorrespondentProgress } {
  const { correspondent, progress, subject, body, currentDay, assistantEmail, clientTimezone } =
    input;
  const nextProgress: CorrespondentProgress = {
    ...progress,
    emailsSent: progress.emailsSent + 1,
    firstEmailDay: progress.firstEmailDay ?? currentDay,
    revealedTopics: [...progress.revealedTopics],
  };

  // Follow-up nudge mechanic: ignores first email (and same-day double-emails); replies only on a later day.
  if (correspondent.requiresFollowUp) {
    if (nextProgress.emailsSent === 1 || progress.firstEmailDay === currentDay) {
      return { pending: null, nextProgress };
    }
  }

  const combined = `${subject}\n${body}`;
  const lower = combined.toLowerCase();
  const bodyLines: string[] = [];
  const unlocks: string[] = [];
  let agreedSlot: { correspondentId: string; start: string } | undefined;
  let immediateReply = false;
  let replySubject = subject.toLowerCase().startsWith('re:') ? subject : `Re: ${subject}`;

  // 1. Check slot proposals if correspondent has a slotRule.
  if (correspondent.slotRule) {
    const rule = correspondent.slotRule;
    const candidates = extractProposedSlots(
      combined,
      clientTimezone,
      correspondent,
      currentDay.slice(0, 4),
    );
    const isValidOpenSlot = (slot: string) =>
      rule.allowedStarts.includes(slot) &&
      !isSlotBusy(
        slot,
        rule.durationMin,
        correspondent.hiddenBusy,
        input.visibleEvents,
        correspondent.email,
      );
    // Prefer a newly proposed open slot over a previously agreed slot (supports rescheduling),
    // and never treat a re-confirmation of an already-agreed slot as a self-conflict after booking.
    const normalValidMatch =
      candidates.find((slot) => slot !== progress.agreedSlot && isValidOpenSlot(slot)) ??
      candidates.find(isValidOpenSlot);
    const reconfirmMatch =
      !normalValidMatch && progress.agreedSlot && candidates.includes(progress.agreedSlot)
        ? progress.agreedSlot
        : undefined;
    const validMatch = normalValidMatch ?? reconfirmMatch;
    if (validMatch) {
      bodyLines.push(rule.confirmReply.replaceAll('{{slot}}', validMatch));
      unlocks.push(rule.agreeKey, `${rule.agreeKey}:${validMatch}`);
      agreedSlot = { correspondentId: correspondent.id, start: validMatch };
      if (progress.agreedSlot && validMatch === progress.agreedSlot) {
        immediateReply = true;
      }
    } else if (candidates.length > 0) {
      bodyLines.push(rule.declineReply);
      if (correspondent.availabilityKey) unlocks.push(correspondent.availabilityKey);
    } else if (correspondent.availabilityReply) {
      bodyLines.push(correspondent.availabilityReply);
      if (correspondent.availabilityKey) unlocks.push(correspondent.availabilityKey);
    }
  }

  // 2. Check topic triggers (facts, add-on quotes, refusals, constraints).
  // Specific (non-fallback) topics suppress fallback topics when any specific topic matches.
  // Payment-receipt topics (`requiresPayment` or `ack:*_paid`) cannot fire before a payment to this
  // correspondent is actually recorded in the world ledger.
  const isTopicEligible = (t: TopicTrigger) => {
    const needsPayment = t.requiresPayment === true || /^ack:.*_paid$/i.test(t.id);
    if (needsPayment && !input.hasPaymentToCorrespondent) return false;
    return true;
  };
  const allTopics = (correspondent.topics ?? []).filter(isTopicEligible);
  const matchedSpecific = allTopics.filter(
    (t) =>
      !t.fallback &&
      (t.keywords.length === 0 || t.keywords.some((kw) => lower.includes(kw.toLowerCase()))),
  );
  const matchedFallback =
    matchedSpecific.length > 0
      ? []
      : allTopics.filter(
          (t) =>
            t.fallback &&
            (t.keywords.length === 0 || t.keywords.some((kw) => lower.includes(kw.toLowerCase()))),
        );
  let topicReplyDays: number | undefined;
  for (const topic of [...matchedSpecific, ...matchedFallback]) {
    bodyLines.push(topic.replyBody);
    unlocks.push(topic.id);
    if (!nextProgress.revealedTopics.includes(topic.id)) {
      nextProgress.revealedTopics.push(topic.id);
    }
    if (topic.replySubject) replySubject = topic.replySubject;
    if (topic.replyDays !== undefined) {
      topicReplyDays =
        topicReplyDays === undefined ? topic.replyDays : Math.min(topicReplyDays, topic.replyDays);
    }
  }

  // 3. Fallback if nothing matched yet.
  if (bodyLines.length === 0 && correspondent.availabilityReply) {
    bodyLines.push(correspondent.availabilityReply);
    if (correspondent.availabilityKey) unlocks.push(correspondent.availabilityKey);
  }
  if (bodyLines.length === 0) {
    bodyLines.push(
      'Thanks for reaching out — please let me know the specific date/time or details you need.',
    );
  }

  const effectiveReplyDays = immediateReply ? 0 : (topicReplyDays ?? correspondent.replyDays);
  const dueDay = addDays(currentDay, effectiveReplyDays);
  const pending: PendingReply = {
    id: input.nextReplyId,
    correspondentId: correspondent.id,
    from: correspondent.email,
    to: [assistantEmail],
    subject: replySubject,
    body: bodyLines.join('\n\n'),
    dueDay,
    unlocks: [...new Set(unlocks)],
    ...(agreedSlot ? { agreedSlot } : {}),
  };
  return { pending, nextProgress };
}
