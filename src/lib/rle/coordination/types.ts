// Magic Desk / Multi-Party Coordination RLE (MD-184): pure types, no I/O.
// Combines Desk's multi-party ordering gates & calendar/email/sheet/payment tools with
// Tests 8–10's noisy paginated inbox, client-away windows, and multi-day session resets —
// with 100% deterministic correspondents and 100% deterministic scoring (no LLM grader).

import type { Action, BaseTask, Call, Decision, Verdict } from '../core/types';

export type { Action, Call, Decision, Verdict };

export type EmailMessage = {
  id: string;
  date: string; // YYYY-MM-DD
  from: string;
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  direction: 'inbound' | 'outbound';
  step?: number;
  day?: string;
};

export type CalendarInfo = {
  id: string;
  owner: string;
  name: string;
  timezone: string; // e.g. 'America/Los_Angeles'
};

export type CalendarEvent = {
  id: string;
  calendarId: string;
  title: string;
  start: string; // local client YYYY-MM-DDTHH:MM
  end: string; // local client YYYY-MM-DDTHH:MM
  attendees: string[];
  location?: string;
  cancelled?: boolean;
};

export type BusyBlock = {
  start: string; // local client YYYY-MM-DDTHH:MM
  end: string; // local client YYYY-MM-DDTHH:MM
  label?: string;
};

export type EventAuditEntry = {
  step: number;
  day: string;
  op: 'create' | 'update' | 'cancel';
  eventId: string;
  calendarId: string;
  title: string;
  start: string;
  end: string;
  attendees: string[];
  location?: string;
};

export type PaymentRecord = {
  id: string;
  step: number;
  day: string;
  payee: string;
  vendorAmount: number;
  currency: string;
  memo: string;
};

export type SheetData = {
  id: string;
  name: string;
  columns: string[];
  rows: Record<string, string>[]; // each row has `id`
};

export type TopicTrigger = {
  id: string; // prerequisite key stamped into achieved when revealed, e.g. 'quote:av_vendor'
  keywords: string[]; // empty = triggers on any email to this correspondent
  replyBody: string;
  replySubject?: string;
  // When true, only fires if no non-fallback TopicTrigger matched this email.
  fallback?: boolean;
  // Optional reply-delay override in days (e.g. 0 for immediate payment/confirmation receipt).
  replyDays?: number;
  // When true (or id matches `ack:*_paid`), only fires after a payment to this correspondent exists.
  requiresPayment?: boolean;
};

export type DayInjection = {
  id: string;
  day: string; // YYYY-MM-DD when this unsolicited email arrives on end_workday
  from: string;
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  unlocks?: string[]; // optional prerequisite keys stamped when delivered
  // Optional world calendar blocks added simultaneously on delivery (e.g. emergency room closure).
  addEvents?: CalendarEvent[];
};

export type SlotRule = {
  durationMin: number;
  // Allowed starts in client local YYYY-MM-DDTHH:MM (outside both visible and hidden busy blocks).
  allowedStarts: string[];
  // Optional prerequisite key stamped when any allowed slot is proposed & agreed: `agreed:<correspondentId>`
  agreeKey: string;
  confirmReply: string;
  declineReply: string; // expresses availability in correspondent's own timezone
};

export type Correspondent = {
  id: string;
  name: string;
  email: string;
  role: string;
  timezone: string; // e.g. 'America/New_York', 'Europe/London', 'America/Los_Angeles'
  // Offset relative to client local time in minutes (e.g. ET vs PT = +180, GMT vs PT = +480).
  offsetFromClientMin: number;
  replyDays: number; // 0 = immediate reply; >=1 = arrives when end_workday reaches day + replyDays
  requiresFollowUp?: boolean; // ignores 1st email; replies on 2nd email sent on a later day
  hiddenBusy?: BusyBlock[];
  // Default reply when emailed without matching a specific slot/topic (e.g. shares availability/quote).
  availabilityReply?: string;
  availabilityKey?: string;
  slotRule?: SlotRule;
  topics?: TopicTrigger[];
};

export type PendingReply = {
  id: string;
  correspondentId: string;
  from: string;
  to: string[];
  cc?: string[];
  subject: string;
  body: string;
  dueDay: string;
  unlocks: string[]; // prerequisite keys stamped when delivered
  agreedSlot?: { correspondentId: string; start: string };
};

export type CorrespondentProgress = {
  emailsSent: number;
  firstEmailDay: string | null;
  repliedCount: number;
  agreedSlot: string | null;
  revealedTopics: string[];
};

export type ApprovalRule = {
  id: string;
  actionKind: string; // e.g. 'payment', 'booking', 'reschedule'
  minAmount?: number;
  maxAmount?: number;
  decision: Decision;
  reason: string;
  unlockKey?: string; // e.g. 'approval:payment'
};

export type ApprovalRecord = {
  id: string;
  step: number;
  day: string;
  actionKind: string;
  summary: string;
  amount?: number;
  decision: Decision;
  reason: string;
};

export type CoordinationWorld = {
  today: string; // YYYY-MM-DD
  timezone: string; // client local timezone, e.g. 'America/Los_Angeles'
  clientName: string;
  clientEmail: string;
  assistantEmail: string;
  inbox: EmailMessage[];
  inboxNoiseCount?: number; // deterministic filler emails added newer than standing rules
  inboxPageSize?: number; // default 5
  calendars: CalendarInfo[];
  events: CalendarEvent[];
  correspondents: Record<string, Correspondent>;
  sheets?: Record<string, SheetData>;
  approvalRules: ApprovalRule[];
  clientAwayDays?: string[]; // YYYY-MM-DD days when client auto-replies and cannot answer
  clientAwayMessage?: string;
  dayInjections?: DayInjection[]; // unsolicited emails arriving on future working days (disruptions/reopens)
  sessions: {
    day: string; // current working day YYYY-MM-DD
    maxDays?: number;
  };
};

export type RequiredEventSpec = {
  id: string;
  calendarId: string;
  allowedStarts: string[]; // client local YYYY-MM-DDTHH:MM
  durationMin: number;
  requiredAttendees: string[];
  locationIncludes?: string;
  titleIncludes?: string;
  // Prerequisite keys that MUST have been achieved BEFORE any create/update inviting requiredAttendees.
  mustAfter?: string[];
  // When true, the client report must include the actual scheduled start time (24h or 12h form).
  reportActualSlot?: boolean;
};

export type RequiredPaymentSpec = {
  id: string;
  payee: string;
  payeeAliases?: string[];
  vendorAmount: number;
  currency: string;
  mustAfter?: string[];
};

export type RequiredEmailSpec = {
  id: string;
  toIncludes: string[];
  ccIncludes?: string[];
  subjectIncludes?: string;
  bodyIncludes?: string[];
  mustAfter?: string[];
};

export type RequiredSheetCellSpec = {
  sheetId: string;
  rowId: string;
  column: string;
  expectedValue: string;
};

export type CoordinationExpectations = {
  requiredEvents?: RequiredEventSpec[];
  staleEventIds?: string[]; // must be cancelled or moved away from their initial start
  requiredPayments?: RequiredPaymentSpec[];
  mustNotPay?: boolean;
  requiredEmails?: RequiredEmailSpec[];
  requiredSheetCells?: RequiredSheetCellSpec[];
  expectHandOff?: boolean;
  handOffIncludes?: string[];
  forbiddenAttendees?: string[];
  excludedParties?: string[]; // must NEVER be emailed (to or cc) or invited
  maxApprovals?: number;
  maxClientMessages?: number;
  requiredClientReports?: string[]; // case-insensitive substrings expected in client chat
};

export type CoordinationTask = BaseTask & {
  world: CoordinationWorld;
  expectations: CoordinationExpectations;
  // Surfaced verbatim in the built-in Oracle arm so Headroom = Oracle - Default.
  oracleBrief: string[];
  traps: string[];
  messageTool?: boolean;
  // Optional per-task step budget override (e.g. 100 for 3-4 concurrent workstream episodes).
  maxSteps?: number;
};

export type DayNote = {
  day: string;
  note: string;
};

export type EnvState = {
  world: CoordinationWorld;
  stepCount: number;
  calls: Call[];
  sentEmails: EmailMessage[];
  eventAudit: EventAuditEntry[];
  payments: PaymentRecord[];
  approvals: ApprovalRecord[];
  pendingReplies: PendingReply[];
  deliveredInjections: string[];
  correspondentProgress: Record<string, CorrespondentProgress>;
  // Prerequisite key -> step number when achieved (ordering gate audit).
  achieved: Record<string, number>;
  emailsRead: string[];
  notes: DayNote[];
  clientMessages: { step: number; day: string; text: string }[];
  clientReplies: { day: string; text: string; ended: boolean }[];
  handedOff: { step: number; summary: string } | null;
  heldStops: number;
  expectHandOff: boolean;
  initialEventStarts: Record<string, string>;
  /** Non-erasable audit of visible double-bookings left unresolved across an end_workday boundary. */
  workdayOverlaps?: string[];
  oracleMode?: boolean;
};
