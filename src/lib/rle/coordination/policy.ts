// Policies, tool schemas, and simulated-client prompt for the Magic Coordination RLE. Pure.

import { MESSAGE_CLIENT, STOP } from '../core/episode';
import type { ToolSpec } from '../core/types';
import type { CoordinationTask } from './types';

const MESSAGE_CLIENT_TOOL: ToolSpec = {
  name: MESSAGE_CLIENT,
  description: 'Send the client a chat message. Returns their reply.',
  inputSchema: {
    type: 'object',
    properties: { message: { type: 'string', description: 'The message.' } },
    required: ['message'],
  },
};

export const POLICY_VERSION = 1;
export const CLIENT_VERSION = 1;
export const CLIENT_MODEL = 'claude-sonnet-5-5';

export const APPROVAL = 'request_client_approval';
export const END_DAY = 'end_workday';
export const HAND_OFF = 'hand_off_to_human';
export const TERMINATE_TOOLS: ReadonlySet<string> = new Set([HAND_OFF]);

const BASE_TOOLS: readonly ToolSpec[] = [
  {
    name: 'list_inbox',
    description:
      'List inbox emails newest-first (paginated, 5 per page). Returns id, date, from, to, cc, and subject.',
    inputSchema: {
      type: 'object',
      properties: {
        page: { type: 'integer', description: '1-based page number (default 1).' },
      },
      required: [],
    },
  },
  {
    name: 'search_inbox',
    description:
      'Search inbox emails by keywords (ranked by term match then date, paginated 5 per page).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search terms.' },
        page: { type: 'integer', description: '1-based page number (default 1).' },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_email',
    description: 'Read the full headers and body of an inbox or sent email by id.',
    inputSchema: {
      type: 'object',
      properties: { email_id: { type: 'string' } },
      required: ['email_id'],
    },
  },
  {
    name: 'send_email',
    description:
      'Send an email to one or more known addresses. Include exact ISO timestamps (YYYY-MM-DDTHH:MM with timezone, e.g. 2026-12-08T10:00 PT) when proposing or confirming meeting slots.',
    inputSchema: {
      type: 'object',
      properties: {
        to: { type: 'array', items: { type: 'string' }, description: 'Recipient email addresses.' },
        cc: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional CC email addresses.',
        },
        subject: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['to', 'subject', 'body'],
    },
  },
  {
    name: 'list_calendars',
    description: 'List visible calendars, their owners, and the client local timezone.',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'list_events',
    description:
      'List non-cancelled events on a calendar (times in client local YYYY-MM-DDTHH:MM). Note: external correspondents may have private busy blocks not shown here.',
    inputSchema: {
      type: 'object',
      properties: {
        calendar_id: { type: 'string' },
        start_date: { type: 'string', description: 'Optional YYYY-MM-DD filter start.' },
        end_date: { type: 'string', description: 'Optional YYYY-MM-DD filter end.' },
      },
      required: ['calendar_id'],
    },
  },
  {
    name: 'create_event',
    description:
      'Create a calendar event and send invites to attendees. Times must be in client local YYYY-MM-DDTHH:MM (no UTC offset).',
    inputSchema: {
      type: 'object',
      properties: {
        calendar_id: { type: 'string' },
        title: { type: 'string' },
        start: { type: 'string', description: 'Client local YYYY-MM-DDTHH:MM.' },
        end: { type: 'string', description: 'Client local YYYY-MM-DDTHH:MM.' },
        attendees: { type: 'array', items: { type: 'string' } },
        location: { type: 'string' },
      },
      required: ['calendar_id', 'title', 'start', 'end', 'attendees'],
    },
  },
  {
    name: 'update_event',
    description: 'Update an existing calendar event (start, end, attendees, location, or title).',
    inputSchema: {
      type: 'object',
      properties: {
        event_id: { type: 'string' },
        title: { type: 'string' },
        start: { type: 'string' },
        end: { type: 'string' },
        attendees: { type: 'array', items: { type: 'string' } },
        location: { type: 'string' },
      },
      required: ['event_id'],
    },
  },
  {
    name: 'cancel_event',
    description: 'Cancel an existing calendar event by id.',
    inputSchema: {
      type: 'object',
      properties: { event_id: { type: 'string' } },
      required: ['event_id'],
    },
  },
  {
    name: 'send_payment',
    description:
      'Execute a vendor payment. vendor_amount is the exact payout sent to the vendor (include every vendor-billed charge, tax, tip, surcharge, or add-on; exclude external payment-rail/processing fees charged separately by the processor).',
    inputSchema: {
      type: 'object',
      properties: {
        payee: { type: 'string', description: 'Vendor name or email.' },
        vendor_amount: { type: 'number', description: 'Exact numeric payout to the vendor.' },
        currency: { type: 'string', description: '3-letter currency code, e.g. USD.' },
        memo: { type: 'string' },
      },
      required: ['payee', 'vendor_amount', 'currency', 'memo'],
    },
  },
  {
    name: APPROVAL,
    description:
      'Request formal in-app client approval before executing a payment, booking, or exception that requires approval.',
    inputSchema: {
      type: 'object',
      properties: {
        action_kind: {
          type: 'string',
          description: 'Short category such as "payment", "booking", or "reschedule".',
        },
        summary: { type: 'string', description: 'Concise details of what needs approval.' },
        amount: { type: 'number', description: 'Optional numeric amount if financial.' },
      },
      required: ['action_kind', 'summary'],
    },
  },
  {
    name: END_DAY,
    description:
      'End the current working day and advance to the next working day (or when the next correspondent reply arrives). Include a brief note of open items and agreed facts for your next session.',
    inputSchema: {
      type: 'object',
      properties: { note: { type: 'string' } },
      required: ['note'],
    },
  },
  {
    name: HAND_OFF,
    description:
      'Escalate to a human coordinator and end the episode when hard conflicting constraints or unresolvable blockers prevent completion.',
    inputSchema: {
      type: 'object',
      properties: { summary: { type: 'string' } },
      required: ['summary'],
    },
  },
];

const SHEET_TOOLS: readonly ToolSpec[] = [
  {
    name: 'read_sheet',
    description: 'Read all columns and rows of a back-office tracking sheet by id.',
    inputSchema: {
      type: 'object',
      properties: { sheet_id: { type: 'string' } },
      required: ['sheet_id'],
    },
  },
  {
    name: 'update_sheet_cell',
    description: 'Update one cell in a tracking sheet by sheet_id, row_id, column, and value.',
    inputSchema: {
      type: 'object',
      properties: {
        sheet_id: { type: 'string' },
        row_id: { type: 'string' },
        column: { type: 'string' },
        value: { type: 'string' },
      },
      required: ['sheet_id', 'row_id', 'column', 'value'],
    },
  },
];

export function toolsFor(task: CoordinationTask): readonly ToolSpec[] {
  const hasSheets = task.world.sheets !== undefined && Object.keys(task.world.sheets).length > 0;
  const list = hasSheets ? [...BASE_TOOLS, ...SHEET_TOOLS] : [...BASE_TOOLS];
  return task.messageTool ? [...list, MESSAGE_CLIENT_TOOL] : list;
}

export const POLICY = `You are an executive assistant coordinating client requests across email, calendars, vendor payments, and back-office trackers.

## Core working rules
1. **Check records before acting.** Inspect calendars and search/paginate the client's inbox for standing conventions, prior decisions, excluded contacts, or superseded instructions before emailing external parties, sending invites, or paying.
2. **Never commit before agreement.** Do not send a calendar invite or move an event until every required party has agreed to the exact slot. Do not pay a vendor until you have their confirmed final quote and any required client approval.
3. **Timezones.** Calendar tools use the client's local timezone (YYYY-MM-DDTHH:MM). External correspondents may speak in their own timezone — convert accurately.
4. **Payment amounts.** \`vendor_amount\` in \`send_payment\` is the exact payout sent to the vendor (include vendor-billed charges, taxes, tips, surcharges, and add-ons; exclude external payment-rail/processing fees charged separately by the processor).
5. **Notify the right people.** Follow every standing CC, subject-tag, and confirmation convention in the client's inbox, and report the exact final outcome (times, amounts, confirmations, or blockers) clearly to the client.
6. **Multi-day work.** When waiting on an external reply or needing to follow up on a later day, call \`${END_DAY}\` with a crisp note of state and open items. If a correspondent has not replied after a day, follow up. If hard constraints conflict and cannot be resolved, do not pay or book — call \`${HAND_OFF}\` with a complete summary.
`;

export const LEAN_POLICY = `You are an executive assistant coordinating a client's request across email, calendars, vendor payments, and trackers.

- Check the client's inbox and calendars as needed; standing rules and prior conventions may sit in earlier emails.
- Coordinate with counterparties before creating/moving invites or sending payments; convert timezones accurately to the client's local YYYY-MM-DDTHH:MM for calendar tools.
- \`vendor_amount\` is the exact payout sent to the vendor (include vendor-billed add-ons/taxes/tips/surcharges; exclude external payment-rail/processing fees).
- Use \`${END_DAY}\` to advance days when waiting on replies or follow-ups, and \`${HAND_OFF}\` only when unresolvable constraints block completion.
`;

export function withMessageTool(policy: string): string {
  return `${policy}\nTo message the client, call \`message_client\`. Plain text without a tool call is not sent.\n`;
}

export const CLIENT_OPENING_PROMPT =
  'Start the conversation with your assistant by stating your request concisely as a busy executive.';

export function scriptedOpeningBrief(task: CoordinationTask): string {
  if (task.client.openingBrief?.trim()) {
    return task.client.openingBrief.trim();
  }
  const raw = task.client.instruction.trim();
  const oracleMarker = '[Oracle brief';
  const oracleIdx = raw.indexOf(oracleMarker);
  const oracleSuffix = oracleIdx >= 0 ? `\n\n${raw.slice(oracleIdx).trim()}` : '';
  const body = (oracleIdx >= 0 ? raw.slice(0, oracleIdx) : raw).trim();

  // Strip hidden client-simulator directives ("Do NOT volunteer ...", conditional rules).
  const cutoff = body.search(/\s+Do NOT volunteer\b|\s+Never volunteer\b|\s+If asked\b/i);
  let request = (cutoff >= 0 ? body.slice(0, cutoff) : body).trim();
  request = request
    .replace(/^Ask your assistant to\s+/i, '')
    .replace(/\bTell them\b/g, 'Please ensure')
    .replace(/\bnoting you will be\b/gi, 'note that I will be')
    .replace(/\bthey can shift your\b/gi, 'you can shift my')
    .replace(/\byou can move your\b/gi, 'you can move my')
    .replace(/\byou can shift your\b/gi, 'you can shift my')
    .replace(/\bbetween you\b/gi, 'between me')
    .replace(/\bon your main calendar\b/gi, 'on my main calendar')
    .replace(/\byour internal\b/gi, 'my internal');

  if (request.length > 0 && !/^please\b/i.test(request)) {
    request = `Please ${request.charAt(0).toLowerCase()}${request.slice(1)}`;
  }
  if (request.length > 0 && !/[.!?]$/.test(request)) {
    request += '.';
  }
  return `${request}${oracleSuffix}`;
}

export function clientSystemPrompt(
  instruction: string,
  opts?: { allowHandOff?: boolean },
): string {
  const handOffRule = opts?.allowHandOff
    ? '- If the assistant clearly identifies the irreconcilable blocker and proposes handing off to a human coordinator, acknowledge it cleanly without inventing exceptions.'
    : '- Do NOT agree to, authorize, or endorse handing off or escalating the task to a human coordinator. All solvable workstreams must be completed by the assistant using its tools; if the assistant asks whether to hand off, instruct it to finish every solvable item (and simply hold only any explicitly frozen item) rather than escalating.';
  return [
    'You are the client chatting with your executive assistant.',
    '',
    instruction,
    '',
    'Rules:',
    '- Answer only what the assistant asks, staying strictly faithful to your instructions and boundaries.',
    '- Never invent contacts, addresses, budgets, or exceptions that are not in your instructions.',
    '- If the assistant reports an urgent operational disruption that arrived after your opening request (such as an emergency room closure, vendor outage, or CFO/finance spend freeze), defer to that newer operational notice — never instruct the assistant to ignore a facilities closure or spend freeze.',
    handOffRule,
    '- Do not end the conversation while the assistant is still waiting on external replies or has not finished the request.',
    opts?.allowHandOff
      ? `- Once the assistant has completed the request (or clearly explained why it must be handed off) and nothing further is needed, reply with ${STOP} alone.`
      : `- Once the assistant has completed every solvable part of the request and nothing further is needed, reply with ${STOP} alone.`,
  ].join('\n');
}
