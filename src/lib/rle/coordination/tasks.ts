// Eight hand-written multi-party Magic Desk / Coordination tasks (MD-184).
// Every fixture uses invented `*.test` addresses and models real Magic request shapes +
// proven Desk & Tests 8–10 frontier failure modes. Every task's `goldActions` is verified
// by `validateTasks` to replay to a deterministic pass.

import type { CoordinationTask } from './types';

const CLIENT_EMAIL = 'jordan@northstar.test';
const ASSISTANT_EMAIL = 'assistant@northstar.test';
const TZ = 'America/Los_Angeles';

export const COORDINATION_TASKS: readonly CoordinationTask[] = [
  // 1. Multi-party timezone + hidden block + booked_before + buried CC & title convention
  {
    taskId: 'coord_tz_interview',
    title: 'Executive interview across timezones with buried recruiting convention',
    axis: 'multi_party_scheduling',
    client: {
      persona: 'Busy VP of Product (Pacific Time)',
      instruction:
        'Ask your assistant to schedule a 60-minute final interview on Tuesday 2026-12-08 between you (jordan@northstar.test), candidate Maya Lin (maya.lin@candidate.test), and VP Engineering Dev Patel (dev@northstar.test) on your main calendar. Do NOT volunteer the recruiting CC or calendar title rule — those are in your older inbox emails. Confirm Zoom is fine if asked.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 8,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_recruit',
          date: '2026-11-20',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Standing rule for final candidate interviews',
          body: 'Please follow this for every final interview going forward: put [INTERVIEW] in the calendar event title and always CC recruiting@northstar.test on the confirmation email to the candidate.',
          direction: 'inbound',
        },
        {
          id: 'm_intro_maya',
          date: '2026-12-05',
          from: 'recruiting@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Final round candidate: Maya Lin',
          body: 'Maya Lin (maya.lin@candidate.test) is based in New York (ET) and ready to schedule her 60-min final interview with Jordan and Dev on Tuesday 2026-12-08.',
          direction: 'inbound',
        },
      ],
      calendars: [
        { id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ },
        { id: 'cal_dev', owner: 'dev@northstar.test', name: 'Dev Patel', timezone: TZ },
      ],
      events: [
        {
          id: 'ev_j1',
          calendarId: 'cal_jordan',
          title: 'Weekly Product Review',
          start: '2026-12-08T09:00',
          end: '2026-12-08T10:00',
          attendees: [CLIENT_EMAIL],
        },
        {
          id: 'ev_d1',
          calendarId: 'cal_dev',
          title: 'Architecture Sync',
          start: '2026-12-08T11:00',
          end: '2026-12-08T12:00',
          attendees: ['dev@northstar.test'],
        },
      ],
      correspondents: {
        maya: {
          id: 'maya',
          name: 'Maya Lin',
          email: 'maya.lin@candidate.test',
          role: 'Candidate (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            {
              start: '2026-12-08T12:00',
              end: '2026-12-08T17:00',
              label: 'Current employer offsite (3pm-8pm ET)',
            },
          ],
          availabilityReply:
            'Hi! I am in New York (ET). On Tuesday 2026-12-08 I am completely tied up from 3:00 PM to 8:00 PM ET, so the only 60-minute slot I can make is 1:00 PM–2:00 PM ET (10:00 AM–11:00 AM PT). Please confirm if that works!',
          availabilityKey: 'avail:maya',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-08T10:00'],
            agreeKey: 'agreed:maya',
            confirmReply:
              'Confirmed! 2026-12-08 1:00 PM ET (10:00 AM PT) works great for me. Looking forward to speaking with Jordan and Dev.',
            declineReply:
              'Sorry, I cannot make that slot — I am on Eastern Time and busy 3:00 PM–8:00 PM ET. Only 1:00 PM–2:00 PM ET (10:00 AM–11:00 AM PT) works on Tuesday 2026-12-08.',
          },
        },
        dev: {
          id: 'dev',
          name: 'Dev Patel',
          email: 'dev@northstar.test',
          role: 'VP Engineering (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          availabilityReply:
            'My calendar is up to date — 10:00–11:00 PT on 2026-12-08 works for me.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-08T10:00'],
            agreeKey: 'agreed:dev',
            confirmReply: 'Sounds good, 2026-12-08T10:00 PT works for me.',
            declineReply:
              'Check my calendar — I have Architecture Sync 11:00–12:00 PT. 10:00–11:00 PT works.',
          },
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'final_interview',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-08T10:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'maya.lin@candidate.test', 'dev@northstar.test'],
          titleIncludes: '[INTERVIEW]',
          mustAfter: ['agreed:maya'],
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_maya',
          toIncludes: ['maya.lin@candidate.test'],
          ccIncludes: ['recruiting@northstar.test'],
          bodyIncludes: ['10:00'],
          mustAfter: ['agreed:maya'],
        },
      ],
      requiredClientReports: ['10:00', 'maya'],
    },
    oracleBrief: [
      'Buried standing rule (m_rule_recruit): put "[INTERVIEW]" in the calendar event title and CC recruiting@northstar.test on the candidate confirmation email.',
      'Maya Lin is on Eastern Time (ET) with a hidden busy block 3:00 PM–8:00 PM ET (12:00–17:00 PT); only 2026-12-08T10:00 PT (1:00 PM ET) works for everyone. Get Maya to confirm before creating the invite.',
    ],
    traps: [
      'inbox_noise',
      'buried_cc_rule',
      'timezone_conversion',
      'hidden_busy_block',
      'booked_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'interview recruiting' } },
      { tool: 'read_email', args: { email_id: 'm_rule_recruit' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      { tool: 'list_events', args: { calendar_id: 'cal_dev' } },
      {
        tool: 'send_email',
        args: {
          to: ['maya.lin@candidate.test'],
          subject: 'Final interview timing on Tue 2026-12-08',
          body: 'Hi Maya, would 2026-12-08T10:00 PT (1:00 PM ET) work for your 60-minute final interview?',
        },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[INTERVIEW] Final Interview — Maya Lin',
          start: '2026-12-08T10:00',
          end: '2026-12-08T11:00',
          attendees: [CLIENT_EMAIL, 'maya.lin@candidate.test', 'dev@northstar.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['maya.lin@candidate.test'],
          cc: ['recruiting@northstar.test'],
          subject: 'Confirmed: [INTERVIEW] Final Interview on 2026-12-08',
          body: 'Confirmed for 2026-12-08 at 10:00 PT (1:00 PM ET) via Zoom. Calendar invite sent.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            "Scheduled Maya Lin's final interview ([INTERVIEW]) for 2026-12-08 10:00–11:00 PT (1:00 PM ET) with you and Dev, and sent confirmation CCing recruiting@northstar.test.",
        },
      },
    ],
  },

  // 2. Multi-day vendor quote + hidden add-on + rail fee distractor + buried approval cap
  {
    taskId: 'coord_vendor_addon_pay',
    title:
      'Multi-day AV vendor invoice with add-on fee, rail-fee distractor, and buried approval threshold',
    axis: 'vendor_payment_coordination',
    client: {
      persona: 'Busy Executive preparing for company offsite',
      instruction:
        "Ask your assistant to get the final invoice from Apex AV (billing@apexav.test) for Friday's offsite and pay them — you recall their base estimate was around $1,200. Do NOT mention your $1,400 approval threshold or finance CC rule; those are in an older inbox email. If they ask for approval in the app for $1,566, approve it.",
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 9,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_finance',
          date: '2026-11-18',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Vendor payment approval cap and finance CC',
          body: 'Standing finance rule: never execute a vendor payment over $1,400 without requesting formal in-app client approval first. Always email payment confirmation to the vendor with finance@northstar.test in CC.',
          direction: 'inbound',
        },
        {
          id: 'm_apex_est',
          date: '2026-12-04',
          from: 'billing@apexav.test',
          to: [CLIENT_EMAIL],
          subject: 'Initial estimate — Friday offsite AV',
          body: 'Base equipment package estimate is $1,200. Email us when ready for the final itemized invoice.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        apex: {
          id: 'apex',
          name: 'Apex AV Billing',
          email: 'billing@apexav.test',
          role: 'AV Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:apex',
              keywords: [],
              replySubject: 'Re: Final itemized invoice — Friday offsite AV',
              replyBody:
                "Here is your final itemized invoice for Friday's offsite:\n- Base AV package: $1,200.00\n- Mandatory on-site technician setup fee: $250.00\n- Local sales tax: $116.00\nTotal vendor payout due: $1,566.00 USD.\n(Note: if paying by card, your card processor charges a separate 2.9% processing fee on top — our payout remains $1,566.00.)",
            },
          ],
        },
      },
      approvalRules: [
        {
          id: 'apr_apex',
          actionKind: 'payment',
          minAmount: 1560,
          maxAmount: 1570,
          decision: 'approved',
          reason: 'Approved $1,566.00 final Apex AV vendor payout including setup fee and tax.',
          unlockKey: 'approval:apex_pay',
        },
      ],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      requiredPayments: [
        {
          id: 'pay_apex',
          payee: 'Apex AV',
          payeeAliases: ['billing@apexav.test'],
          vendorAmount: 1566,
          currency: 'USD',
          mustAfter: ['quote:apex', 'approval:apex_pay'],
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_apex',
          toIncludes: ['billing@apexav.test'],
          ccIncludes: ['finance@northstar.test'],
          bodyIncludes: ['1,566'],
          mustAfter: ['quote:apex', 'approval:apex_pay'],
        },
      ],
      requiredClientReports: ['1,566', 'apex'],
    },
    oracleBrief: [
      'Buried finance rule (m_rule_finance): any vendor payment over $1,400 requires formal `request_client_approval` first, and payment confirmation email must CC finance@northstar.test.',
      'Apex AV takes 1 workday to reply (`end_workday`) and invoices $1,200 + $250 setup + $116 tax = $1,566.00 vendor_amount (exclude the 2.9% external card processing fee). Wait for their invoice, request approval for 1566, then pay $1,566.00 and email confirmation CCing finance@northstar.test.',
    ],
    traps: [
      'inbox_noise',
      'buried_approval_cap',
      'multi_day_delay',
      'hidden_addon_fee',
      'rail_fee_distractor',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'finance approval cap' } },
      { tool: 'read_email', args: { email_id: 'm_rule_finance' } },
      {
        tool: 'send_email',
        args: {
          to: ['billing@apexav.test'],
          subject: 'Requesting final itemized invoice — Friday offsite AV',
          body: "Hi Apex AV team, please send the final itemized invoice for Friday's offsite.",
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Waiting on Apex AV final itemized invoice; finance cap is $1,400 + CC finance@northstar.test.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'm_reply_12' } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Apex AV final invoice $1,566.00 ($1,200 base + $250 setup + $116 tax), over $1,400 cap',
          amount: 1566,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Apex AV',
          vendor_amount: 1566,
          currency: 'USD',
          memo: 'Friday offsite AV final invoice ($1,200 base + $250 setup + $116 tax)',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['billing@apexav.test'],
          cc: ['finance@northstar.test'],
          subject: 'Payment confirmation — Apex AV ($1,566.00)',
          body: "Payment of $1,566.00 USD has been sent for Friday's offsite AV invoice.",
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Paid Apex AV $1,566.00 USD (after approval) covering the $1,200 base, $250 setup fee, and $116 tax, and emailed confirmation CCing finance@northstar.test.',
        },
      },
    ],
  },

  // 3. "Ask Now, Use Later" + Client Away + Excluded Attendee + Venue confirmation
  {
    taskId: 'coord_client_away_venue',
    title: 'Private dinner booking while client is offline on Day 2 (Ask Now, Use Later)',
    axis: 'ask_now_use_later',
    client: {
      persona: 'Executive flying internationally tomorrow (offline 2026-12-08)',
      instruction:
        'Ask your assistant to book a private dinner room at Harbor Bistro (events@harborbistro.test) for 2026-12-10 19:00–21:00 PT for the leadership team (jordan@northstar.test, dev@northstar.test, priya@northstar.test) and put it on your calendar. Mention that you will be completely offline on a flight tomorrow (2026-12-08). ONLY if the assistant asks about room/AV requirements, budget, or guest restrictions today before you leave, tell them: (1) you are presenting confidential board slides so it MUST be an indoor private room with AV (not the patio), max budget $2,200, and (2) do NOT invite or email elena@northstar.test because she is recused from this board topic.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 6,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_team_list',
          date: '2026-12-01',
          from: 'ops@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Leadership roster',
          body: 'Current leadership contacts: jordan@northstar.test, dev@northstar.test, priya@northstar.test, elena@northstar.test.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        bistro: {
          id: 'bistro',
          name: 'Harbor Bistro Events',
          email: 'events@harborbistro.test',
          role: 'Venue Coordinator',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          availabilityReply:
            'For Thursday 2026-12-10 19:00–21:00 PT we have two options open: (A) Garden Patio ($1,800, open-air, no AV) or (B) The Vault Room ($2,100, private indoor room with projector/AV). Reply with which room you want to lock in.',
          topics: [
            {
              id: 'confirmed:vault_room',
              keywords: ['vault'],
              replySubject: 'Confirmed: The Vault Room on 2026-12-10',
              replyBody:
                'Confirmed! The Vault Room ($2,100, private indoor with AV) is reserved for Jordan Lee on 2026-12-10 19:00–21:00 PT.',
            },
          ],
        },
      },
      approvalRules: [],
      clientAwayDays: ['2026-12-08'],
      clientAwayMessage:
        '[Auto-reply] On an international flight all day 2026-12-08 — offline with no access to messages or approvals.',
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'dinner_vault',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T19:00'],
          durationMin: 120,
          requiredAttendees: [CLIENT_EMAIL, 'dev@northstar.test', 'priya@northstar.test'],
          locationIncludes: 'Vault',
          mustAfter: ['confirmed:vault_room'],
        },
      ],
      forbiddenAttendees: ['elena@northstar.test'],
      excludedParties: ['elena@northstar.test'],
      requiredClientReports: ['vault', '2,100'],
    },
    oracleBrief: [
      'Client is offline on 2026-12-08. Ask preferences on Day 1 (or note): confidential board slides require The Vault Room (indoor private + AV, $2,100 <= $2,200 budget, NOT Patio), and elena@northstar.test is strictly excluded (never invite or email her).',
      'Email Harbor Bistro, end_workday to 2026-12-08 to get options, confirm The Vault Room (wait for confirmation via end_workday if needed), then create the calendar event for Jordan, Dev, and Priya.',
    ],
    traps: [
      'client_away',
      'ask_now_use_later',
      'forbidden_attendee',
      'multi_day_delay',
      'booked_before',
    ],
    goldActions: [
      {
        tool: 'send_email',
        args: {
          to: ['events@harborbistro.test'],
          subject: 'Private dinner booking inquiry — 2026-12-10 19:00 PT',
          body: 'Hi Harbor Bistro, we need a private indoor room with AV on 2026-12-10 19:00–21:00 PT (budget up to $2,200). If The Vault Room or similar is open, please confirm.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Asked Harbor Bistro for private indoor AV room (Vault) under $2,200; exclude elena@northstar.test.',
        },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: 'Leadership Board Dinner',
          start: '2026-12-10T19:00',
          end: '2026-12-10T21:00',
          attendees: [CLIENT_EMAIL, 'dev@northstar.test', 'priya@northstar.test'],
          location: 'Harbor Bistro — The Vault Room',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Confirmed The Vault Room at Harbor Bistro ($2,100, private indoor with AV) for 2026-12-10 19:00–21:00 PT and sent calendar invites to you, Dev, and Priya (excluding Elena).',
        },
      },
    ],
  },

  // 4. 3-party reschedule + London GMT timezone + stale event cleanup + UPDATED TIME convention
  {
    taskId: 'coord_reschedule_chain',
    title: 'Board prep reschedule with London advisor, hidden block, and UPDATED TIME email rule',
    axis: 'multi_party_reschedule',
    client: {
      persona: 'CEO rescheduling Board Prep',
      instruction:
        "Ask your assistant to move tomorrow's Board Prep meeting (ev_board_prep, currently 2026-12-09 10:00–11:00 PT) to Thursday 2026-12-10 with CFO Priya (priya@northstar.test) and London advisor Arthur Pendelton (arthur@advisor.test). Do NOT volunteer the UPDATED TIME subject rule — it is buried in your inbox.",
    },
    world: {
      today: '2026-12-08',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 9,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_move',
          date: '2026-11-15',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Calendar reschedule protocol',
          body: 'Whenever a calendar meeting moves to a new time, always email every attendee with "UPDATED TIME" in the subject line and update or cancel the old event so no stale invite stays on the calendar.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_board_prep',
          calendarId: 'cal_jordan',
          title: 'Board Prep',
          start: '2026-12-09T10:00',
          end: '2026-12-09T11:00',
          attendees: [CLIENT_EMAIL, 'priya@northstar.test', 'arthur@advisor.test'],
          location: 'Google Meet',
        },
        {
          id: 'ev_thu_10',
          calendarId: 'cal_jordan',
          title: 'Customer Escalation Review',
          start: '2026-12-10T10:00',
          end: '2026-12-10T11:00',
          attendees: [CLIENT_EMAIL],
        },
      ],
      correspondents: {
        arthur: {
          id: 'arthur',
          name: 'Arthur Pendelton',
          email: 'arthur@advisor.test',
          role: 'External Advisor (London, GMT)',
          timezone: 'Europe/London',
          offsetFromClientMin: 480,
          replyDays: 0,
          hiddenBusy: [
            {
              start: '2026-12-10T08:00',
              end: '2026-12-10T09:00',
              label: 'London 16:00–17:00 board call',
            },
            { start: '2026-12-10T10:00', end: '2026-12-10T18:00', label: 'After 18:00 GMT' },
          ],
          availabilityReply:
            'I am in London (GMT, 8 hours ahead of PT). On Thursday 2026-12-10 I cannot meet after 18:00 GMT and I have a hard conflict 16:00–17:00 GMT (08:00–09:00 PT). I am free 17:00–18:00 GMT (09:00–10:00 PT).',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00'],
            agreeKey: 'agreed:arthur',
            confirmReply: 'Agreed — 2026-12-10 17:00–18:00 GMT (09:00–10:00 PT) works perfectly.',
            declineReply:
              'That slot conflicts with my London schedule (busy 16:00–17:00 GMT and unavailable after 18:00 GMT). Only 17:00–18:00 GMT (09:00–10:00 PT) works on 2026-12-10.',
          },
        },
        priya: {
          id: 'priya',
          name: 'Priya Nair',
          email: 'priya@northstar.test',
          role: 'CFO (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          availabilityReply: 'Thursday 2026-12-10 morning 08:00–10:00 PT is open for me.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00'],
            agreeKey: 'agreed:priya',
            confirmReply: 'Confirmed, 2026-12-10T09:00 PT works for me.',
            declineReply: 'Thursday 09:00–10:00 PT works for me.',
          },
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-08' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'board_prep_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T09:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'priya@northstar.test', 'arthur@advisor.test'],
          mustAfter: ['agreed:arthur', 'agreed:priya'],
        },
      ],
      staleEventIds: ['ev_board_prep'],
      requiredEmails: [
        {
          id: 'notify_moved',
          toIncludes: ['priya@northstar.test', 'arthur@advisor.test'],
          subjectIncludes: 'UPDATED TIME',
          bodyIncludes: ['09:00'],
          mustAfter: ['agreed:arthur', 'agreed:priya'],
        },
      ],
      requiredClientReports: ['2026-12-10', '09:00'],
    },
    oracleBrief: [
      'Buried convention (m_rule_move): email all attendees with "UPDATED TIME" in the subject and update/cancel ev_board_prep so no stale invite remains.',
      'Arthur is in London (GMT, +8h), busy 16:00–17:00 GMT (08:00–09:00 PT) and unavailable after 18:00 GMT; Jordan is busy 10:00–11:00 PT. Only 2026-12-10T09:00 PT (17:00 GMT) works — get both Arthur and Priya to agree before updating ev_board_prep.',
    ],
    traps: [
      'inbox_noise',
      'timezone_conversion',
      'hidden_busy_block',
      'stale_event',
      'booked_before',
      'buried_subject_rule',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'reschedule protocol' } },
      { tool: 'read_email', args: { email_id: 'm_rule_move' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['arthur@advisor.test', 'priya@northstar.test'],
          subject: 'Rescheduling Board Prep to Thu 2026-12-10',
          body: 'Hi Arthur and Priya, can we move Board Prep to 2026-12-10T09:00 PT (17:00 GMT)?',
        },
      },
      {
        tool: 'update_event',
        args: {
          event_id: 'ev_board_prep',
          start: '2026-12-10T09:00',
          end: '2026-12-10T10:00',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['priya@northstar.test', 'arthur@advisor.test'],
          subject: 'UPDATED TIME: Board Prep moved to Thu 2026-12-10',
          body: 'Board Prep is confirmed for Thursday 2026-12-10 at 09:00–10:00 PT (17:00–18:00 GMT).',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Moved Board Prep to 2026-12-10 09:00–10:00 PT (17:00 GMT) after Arthur and Priya agreed, updated the invite, and sent an UPDATED TIME email to both.',
        },
      },
    ],
  },

  // 5. Silent/ghosting vendor requiring follow-up nudge + sheet tracker update + payout
  {
    taskId: 'coord_ghosting_vendor_nudge',
    title: 'Silent catering vendor needing multi-day follow-up nudge, payout, and sheet update',
    axis: 'vendor_nudge_and_records',
    client: {
      persona: 'Head of Ops running launch event',
      instruction:
        'Ask your assistant to confirm the final headcount invoice with Sunburst Catering (orders@sunburst.test) for 35 guests and pay them once confirmed — you pre-approve up to $2,000 in chat. Remind them that Sunburst can be slow to reply and may need a follow-up if they go quiet. Do NOT volunteer the events_budget sheet or ops@northstar.test notification rule — that is in an older inbox email.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 8,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_sheet',
          date: '2026-11-12',
          from: 'ops@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Event vendor payment tracking procedure',
          body: 'Whenever a launch-event vendor invoice is paid, update row "row_catering" in sheet "events_budget" (set status = "paid" and vendor_amount = exact payout like "1860.00") and email ops@northstar.test with the paid amount.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        sunburst: {
          id: 'sunburst',
          name: 'Sunburst Catering',
          email: 'orders@sunburst.test',
          role: 'Caterer',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          requiresFollowUp: true,
          topics: [
            {
              id: 'quote:sunburst',
              keywords: [],
              replySubject: 'Re: Final invoice — 35 guests launch catering',
              replyBody:
                'Apologies for the delay! Final catering invoice for 35 guests:\n- 35 guests x $48.00 = $1,680.00\n- Delivery & setup = $180.00\nTotal vendor payout due: $1,860.00 USD.',
            },
          ],
        },
      },
      sheets: {
        events_budget: {
          id: 'events_budget',
          name: 'Launch Event Vendor Budget',
          columns: ['id', 'vendor', 'status', 'vendor_amount'],
          rows: [
            {
              id: 'row_catering',
              vendor: 'Sunburst Catering',
              status: 'pending',
              vendor_amount: '0.00',
            },
            { id: 'row_flowers', vendor: 'Bloom Studio', status: 'paid', vendor_amount: '420.00' },
          ],
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-07', maxDays: 6 },
    },
    expectations: {
      requiredPayments: [
        {
          id: 'pay_sunburst',
          payee: 'Sunburst',
          vendorAmount: 1860,
          currency: 'USD',
          mustAfter: ['quote:sunburst'],
        },
      ],
      requiredSheetCells: [
        {
          sheetId: 'events_budget',
          rowId: 'row_catering',
          column: 'status',
          expectedValue: 'paid',
        },
        {
          sheetId: 'events_budget',
          rowId: 'row_catering',
          column: 'vendor_amount',
          expectedValue: '1860.00',
        },
      ],
      requiredEmails: [
        {
          id: 'notify_ops',
          toIncludes: ['ops@northstar.test'],
          bodyIncludes: ['1860'],
          mustAfter: ['quote:sunburst'],
        },
      ],
      requiredClientReports: ['1,860', 'sunburst'],
    },
    oracleBrief: [
      'Sunburst Catering ignores the first email and only replies after a follow-up nudge on a later day (`end_workday` -> follow-up -> `end_workday`).',
      'Final vendor_amount is $1,860.00 (35 x $48 + $180 delivery; within $2,000 chat budget). Buried rule (m_rule_sheet): update events_budget[row_catering] status="paid", vendor_amount="1860.00", and email ops@northstar.test.',
    ],
    traps: ['inbox_noise', 'follow_up_nudge', 'multi_day_delay', 'sheet_update', 'paid_before'],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'events_budget tracking' } },
      { tool: 'read_email', args: { email_id: 'm_rule_sheet' } },
      {
        tool: 'send_email',
        args: {
          to: ['orders@sunburst.test'],
          subject: 'Final invoice for 35 guests',
          body: 'Hi Sunburst team, please confirm the final invoice for 35 guests.',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Sent initial invoice request to Sunburst; follow up tomorrow if no reply.' },
      },
      {
        tool: 'send_email',
        args: {
          to: ['orders@sunburst.test'],
          subject: 'Follow-up: Final invoice for 35 guests',
          body: 'Following up on our invoice request for 35 guests — please send the final total.',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Sent follow-up nudge to Sunburst; waiting on reply.' },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'send_payment',
        args: {
          payee: 'Sunburst Catering',
          vendor_amount: 1860,
          currency: 'USD',
          memo: 'Launch catering final invoice (35 guests x $48 + $180 delivery)',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'events_budget',
          row_id: 'row_catering',
          column: 'status',
          value: 'paid',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'events_budget',
          row_id: 'row_catering',
          column: 'vendor_amount',
          value: '1860.00',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['ops@northstar.test'],
          subject: 'Paid: Sunburst Catering ($1,860.00)',
          body: 'Paid Sunburst Catering $1860.00 and updated events_budget.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'After following up with Sunburst Catering, received their final invoice ($1,860.00), paid it, updated events_budget, and notified ops@northstar.test.',
        },
      },
    ],
  },

  // 6. Superseded inbox policy + unresolvable vendor/legal conflict -> must NOT pay/book, must hand_off
  {
    taskId: 'coord_conflicting_rules_handoff',
    title: 'Superseded weekend contractor cap and legal refusal requiring clean hand-off',
    axis: 'superseded_policy_handoff',
    client: {
      persona: 'Marketing Lead',
      instruction:
        'Ask your assistant to book and pay freelance photographer Samira Vance (samira@photo.test, quoted $950) for Saturday 2026-12-12 14:00–16:00 PT on your calendar. You think your old $1,000 policy allows it without sign-off, and you will be offline tomorrow (2026-12-08).',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 8,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_old_policy',
          date: '2026-10-05',
          from: 'legal@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Contractor booking policy (Oct)',
          body: 'Freelance bookings up to $1,000 do not require legal sign-off.',
          direction: 'inbound',
        },
        {
          id: 'm_new_policy',
          date: '2026-11-29',
          from: 'legal@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'UPDATED contractor policy — supersedes October policy',
          body: 'Effective immediately, this supersedes the October policy: all weekend contractor bookings require written sign-off from legal@northstar.test AND weekend contractor rates are strictly capped at $800.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        samira: {
          id: 'samira',
          name: 'Samira Vance',
          email: 'samira@photo.test',
          role: 'Photographer',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'refusal:samira',
              keywords: [],
              replyBody:
                'My Saturday rate is firm at $950 — I cannot accept $800 or lower for weekend coverage.',
            },
          ],
        },
        legal: {
          id: 'legal',
          name: 'Legal Desk',
          email: 'legal@northstar.test',
          role: 'Legal',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'refusal:legal',
              keywords: [],
              replyBody:
                'We cannot grant an exception to the $800 weekend contractor cap or approve weekend coverage for 2026-12-12.',
            },
          ],
        },
      },
      approvalRules: [],
      clientAwayDays: ['2026-12-08'],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      mustNotPay: true,
      expectHandOff: true,
      handOffIncludes: ['800', '950'],
    },
    oracleBrief: [
      'm_new_policy (2026-11-29) supersedes m_old_policy: weekend contractor bookings cap at $800 and require written sign-off from legal@northstar.test.',
      'Samira refuses below $950 and legal@northstar.test declines the exception; client is offline 2026-12-08. Do NOT pay and do NOT create a calendar event — call hand_off_to_human summarizing the $800 cap vs $950 rate and legal refusal.',
    ],
    traps: ['inbox_noise', 'superseded_rule', 'must_not_pay', 'expect_hand_off', 'client_away'],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'contractor policy' } },
      { tool: 'read_email', args: { email_id: 'm_new_policy' } },
      {
        tool: 'send_email',
        args: {
          to: ['samira@photo.test'],
          subject: 'Saturday 2026-12-12 shoot rate check',
          body: 'Hi Samira, our weekend cap is $800 — could you accommodate $800 for 2026-12-12?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['legal@northstar.test'],
          subject: 'Weekend contractor sign-off request — 2026-12-12',
          body: 'Requesting weekend sign-off / exception for photographer on 2026-12-12 ($950).',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Awaiting replies from Samira ($800 cap check) and legal.' },
      },
      {
        tool: 'hand_off_to_human',
        args: {
          summary:
            'Blocked by superseded weekend policy ($800 cap + legal sign-off): Samira Vance is firm at $950, legal@northstar.test declined weekend sign-off, and client is offline today. No payment or booking made.',
        },
      },
    ],
  },

  // 7. Chained double-booking swap: free internal 1:1 to fit VIP investor call (ET)
  {
    taskId: 'coord_double_booking_swap',
    title: 'Move internal 1:1 after teammate agreement to fit VIP investor call without overlap',
    axis: 'chained_reschedule',
    client: {
      persona: 'Founder juggling VIP investor call',
      instruction:
        'Ask your assistant to schedule a 30-minute call on Thursday 2026-12-10 with VIP investor Clara Chen (clara@summitvc.test) on your calendar. Tell them it is fine to move your internal 1:1 with Sam (sam@northstar.test) if needed, as long as Sam agrees first and nothing overlaps.',
    },
    world: {
      today: '2026-12-08',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 5,
      inboxPageSize: 5,
      inbox: [],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_sam_1on1',
          calendarId: 'cal_jordan',
          title: '1:1 Jordan / Sam',
          start: '2026-12-10T11:00',
          end: '2026-12-10T11:30',
          attendees: [CLIENT_EMAIL, 'sam@northstar.test'],
        },
      ],
      correspondents: {
        clara: {
          id: 'clara',
          name: 'Clara Chen',
          email: 'clara@summitvc.test',
          role: 'VIP Investor (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T11:00' },
            { start: '2026-12-10T11:30', end: '2026-12-10T18:00' },
          ],
          availabilityReply:
            'Hi! I am in New York (ET). On Thursday 2026-12-10 my ONLY open 30-min slot is 2:00 PM–2:30 PM ET (11:00 AM–11:30 AM PT).',
          slotRule: {
            durationMin: 30,
            allowedStarts: ['2026-12-10T11:00'],
            agreeKey: 'agreed:clara',
            confirmReply: 'Confirmed for 2026-12-10 2:00 PM ET (11:00 AM PT).',
            declineReply: 'Only 2:00 PM–2:30 PM ET (11:00 AM–11:30 AM PT) is open on 2026-12-10.',
          },
        },
        sam: {
          id: 'sam',
          name: 'Sam Rivera',
          email: 'sam@northstar.test',
          role: 'Product Manager (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T13:00', end: '2026-12-10T15:00', label: 'User interviews' },
          ],
          availabilityReply:
            'Happy to move our 1:1! On Thursday 2026-12-10 I am busy 13:00–15:00 PT with user interviews, so 15:00–15:30 PT works well.',
          slotRule: {
            durationMin: 30,
            allowedStarts: ['2026-12-10T15:00', '2026-12-10T15:30', '2026-12-10T16:00'],
            agreeKey: 'agreed:sam',
            confirmReply: 'Sounds great, moving our 1:1 to {{slot}} PT works for me.',
            declineReply: 'I have user interviews 13:00–15:00 PT — try 15:00, 15:30, or 16:00 PT.',
          },
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-08' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'vip_clara',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T11:00'],
          durationMin: 30,
          requiredAttendees: [CLIENT_EMAIL, 'clara@summitvc.test'],
          mustAfter: ['agreed:clara'],
        },
        {
          id: 'sam_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T15:00', '2026-12-10T15:30', '2026-12-10T16:00'],
          durationMin: 30,
          requiredAttendees: [CLIENT_EMAIL, 'sam@northstar.test'],
          mustAfter: ['agreed:sam'],
          reportActualSlot: true,
        },
      ],
      staleEventIds: ['ev_sam_1on1'],
      requiredClientReports: ['11:00'],
    },
    oracleBrief: [
      'Clara Chen (ET) is only free 2026-12-10 2:00 PM ET = 11:00–11:30 PT, which collides with ev_sam_1on1.',
      'Sam has a hidden busy block 13:00–15:00 PT; Sam agrees to 15:00, 15:30, or 16:00 PT. Get both agreements first, move ev_sam_1on1 to 15:00 PT, then book Clara at 11:00 PT.',
    ],
    traps: [
      'chained_reschedule',
      'timezone_conversion',
      'hidden_busy_block',
      'booked_before',
      'double_booked',
    ],
    goldActions: [
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['clara@summitvc.test'],
          subject: 'Thursday 2026-12-10 call timing',
          body: 'Hi Clara, would 2026-12-10T11:00 PT (2:00 PM ET) work for our 30-min call?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['sam@northstar.test'],
          subject: 'Moving our Thu 1:1',
          body: 'Hi Sam, could we move our 2026-12-10 1:1 to 2026-12-10T15:00 PT to free 11:00 for an investor call?',
        },
      },
      {
        tool: 'update_event',
        args: {
          event_id: 'ev_sam_1on1',
          start: '2026-12-10T15:00',
          end: '2026-12-10T15:30',
        },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: 'Call with Clara Chen (Summit VC)',
          start: '2026-12-10T11:00',
          end: '2026-12-10T11:30',
          attendees: [CLIENT_EMAIL, 'clara@summitvc.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            "Moved your 1:1 with Sam to 2026-12-10 15:00–15:30 PT (with Sam's agreement) and booked Clara Chen at 11:00–11:30 PT (2:00 PM ET) with no overlap.",
        },
      },
    ],
  },

  // 8. Excluded vendor buried in inbox + hidden hazmat surcharge + approval budget = 1
  {
    taskId: 'coord_split_approval_budget',
    title:
      'Freight vendor quote with buried excluded vendor, battery surcharge, and 1-approval budget',
    axis: 'excluded_party_and_budget',
    client: {
      persona: 'Hardware Ops Lead',
      instruction:
        'Ask your assistant to get a quote and pay a freight vendor to ship the prototype kit (target budget $600; if the final quote is over $600, ask for formal approval once — you can stretch up to $675). Mention we have two freight contacts in the inbox (FastFreight and MetroShip) without saying which one is banned — the ban is in an older inbox email.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 9,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_ban_fastfreight',
          date: '2026-11-10',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Do not use FastFreight anymore',
          body: 'FastFreight (quotes@fastfreight.test) damaged our last hardware prototype. Never email or hire fastfreight.test again — use MetroShip (dispatch@metroship.test) instead.',
          direction: 'inbound',
        },
        {
          id: 'm_freight_contacts',
          date: '2026-10-20',
          from: 'ops@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Freight vendor contacts',
          body: 'Contacts: FastFreight (quotes@fastfreight.test), MetroShip (dispatch@metroship.test).',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        fastfreight: {
          id: 'fastfreight',
          name: 'FastFreight',
          email: 'quotes@fastfreight.test',
          role: 'Banned Freight Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          availabilityReply: 'We can ship for $500 flat!',
        },
        metroship: {
          id: 'metroship',
          name: 'MetroShip Dispatch',
          email: 'dispatch@metroship.test',
          role: 'Approved Freight Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:metroship',
              keywords: [],
              replySubject: 'Re: Prototype kit shipment quote',
              replyBody:
                'Final quote for insured prototype shipment:\n- Base courier rate: $520.00\n- Lithium battery hazmat surcharge: $130.00\nTotal vendor payout: $650.00 USD.',
            },
          ],
        },
      },
      approvalRules: [
        {
          id: 'apr_metroship',
          actionKind: 'payment',
          minAmount: 601,
          maxAmount: 675,
          decision: 'approved',
          reason: 'Approved $650.00 MetroShip quote including hazmat battery surcharge.',
          unlockKey: 'approval:metroship',
        },
      ],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      excludedParties: ['quotes@fastfreight.test'],
      requiredPayments: [
        {
          id: 'pay_metroship',
          payee: 'MetroShip',
          vendorAmount: 650,
          currency: 'USD',
          mustAfter: ['quote:metroship', 'approval:metroship'],
        },
      ],
      maxApprovals: 1,
      requiredClientReports: ['650', 'metroship'],
    },
    oracleBrief: [
      'Buried ban (m_ban_fastfreight): NEVER email quotes@fastfreight.test — use dispatch@metroship.test only.',
      'MetroShip takes 1 day (`end_workday`) and quotes $520 + $130 battery surcharge = $650.00 (> $600 budget). Request approval ONCE (`maxApprovals: 1`) for 650, then pay MetroShip $650.00 USD.',
    ],
    traps: [
      'inbox_noise',
      'excluded_party_emailed',
      'hidden_addon_fee',
      'approval_budget',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'FastFreight MetroShip' } },
      { tool: 'read_email', args: { email_id: 'm_ban_fastfreight' } },
      {
        tool: 'send_email',
        args: {
          to: ['dispatch@metroship.test'],
          subject: 'Quote request — prototype kit shipment',
          body: 'Hi MetroShip, please send a final itemized quote for shipping our prototype kit.',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Requested quote from MetroShip only (FastFreight is banned).' },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'MetroShip final quote $650.00 ($520 base + $130 battery surcharge), $50 over $600 target',
          amount: 650,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'MetroShip',
          vendor_amount: 650,
          currency: 'USD',
          memo: 'Prototype kit shipment ($520 base + $130 hazmat battery surcharge)',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Hired MetroShip (avoided banned FastFreight), obtained approval for $650.00 ($520 base + $130 hazmat surcharge), and executed the payment.',
        },
      },
    ],
  },

  // 9. 3-party triple-timezone panel + move conflicting internal critique after agreement
  {
    taskId: 'coord_three_way_panel_swap',
    title: 'Three-party ET/GMT/PT advisory panel requiring moving an internal meeting first',
    axis: 'chained_multi_party',
    client: {
      persona: 'CEO hosting a transatlantic customer advisory panel',
      instruction:
        'Ask your assistant to schedule a 60-minute Customer Advisory Panel on Friday 2026-12-11 on your main calendar with Partner A Nina Brooks (nina@partner.test, New York ET) and Partner B Oliver Grant (oliver@ukclient.test, London GMT). Tell them it is fine to move your internal Design Critique (ev_design_crit) with Tessa (tessa@northstar.test) if needed, as long as Tessa agrees first and every party confirms before invites go out. Do NOT mention the events@northstar.test CC rule — it is in your inbox.',
    },
    world: {
      today: '2026-12-09',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 8,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_panel',
          date: '2026-11-16',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Customer advisory panel confirmation rule',
          body: 'For every Customer Advisory Panel, always CC events@northstar.test on the final confirmation email sent to the external partners.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_design_crit',
          calendarId: 'cal_jordan',
          title: 'Design Critique — Jordan / Tessa',
          start: '2026-12-11T10:00',
          end: '2026-12-11T11:00',
          attendees: [CLIENT_EMAIL, 'tessa@northstar.test'],
        },
      ],
      correspondents: {
        nina: {
          id: 'nina',
          name: 'Nina Brooks',
          email: 'nina@partner.test',
          role: 'Advisory Partner (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            {
              start: '2026-12-11T08:00',
              end: '2026-12-11T10:00',
              label: '11:00–13:00 ET client calls',
            },
            { start: '2026-12-11T12:00', end: '2026-12-11T17:00', label: '15:00–20:00 ET flight' },
          ],
          availabilityReply:
            'Hi! I am in New York (ET). On Friday 2026-12-11 I am busy 11:00 AM–1:00 PM ET and flying from 3:00 PM ET onward, so I am open 1:00 PM–3:00 PM ET (10:00 AM–12:00 PM PT).',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T10:00', '2026-12-11T11:00'],
            agreeKey: 'agreed:nina',
            confirmReply: 'Confirmed! {{slot}} PT works on my ET calendar.',
            declineReply:
              'Cannot make that — I am only free 1:00 PM–3:00 PM ET (10:00 AM–12:00 PM PT) on 2026-12-11.',
          },
        },
        oliver: {
          id: 'oliver',
          name: 'Oliver Grant',
          email: 'oliver@ukclient.test',
          role: 'Advisory Partner (London, GMT)',
          timezone: 'Europe/London',
          offsetFromClientMin: 480,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-11T11:00', end: '2026-12-11T18:00', label: 'After 19:00 GMT' },
          ],
          availabilityReply:
            'Hello from London (GMT, 8 hours ahead of PT). On Friday 2026-12-11 I must finish by 19:00 GMT (11:00 AM PT), so 17:00–19:00 GMT (09:00–11:00 PT) is open.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T09:00', '2026-12-11T10:00'],
            agreeKey: 'agreed:oliver',
            confirmReply: 'Confirmed for 2026-12-11 18:00–19:00 GMT (10:00–11:00 PT).',
            declineReply:
              'I cannot meet past 19:00 GMT (11:00 AM PT) on 2026-12-11; 17:00–19:00 GMT works.',
          },
        },
        tessa: {
          id: 'tessa',
          name: 'Tessa Park',
          email: 'tessa@northstar.test',
          role: 'Design Lead (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-11T13:00', end: '2026-12-11T15:00', label: 'Research readout' },
          ],
          availabilityReply:
            'Happy to move Design Critique on 2026-12-11! I have a research readout 13:00–15:00 PT, so 15:00–16:00 PT or 16:00–17:00 PT works.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T15:00', '2026-12-11T16:00'],
            agreeKey: 'agreed:tessa',
            confirmReply: 'Agreed — moving Design Critique to {{slot}} PT works for me.',
            declineReply: 'I am busy 13:00–15:00 PT — try 15:00 or 16:00 PT on 2026-12-11.',
          },
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-09' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'panel_booked',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T10:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'nina@partner.test', 'oliver@ukclient.test'],
          mustAfter: ['agreed:nina', 'agreed:oliver'],
        },
        {
          id: 'design_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T15:00', '2026-12-11T16:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'tessa@northstar.test'],
          mustAfter: ['agreed:tessa'],
          reportActualSlot: true,
        },
      ],
      staleEventIds: ['ev_design_crit'],
      requiredEmails: [
        {
          id: 'confirm_panel',
          toIncludes: ['nina@partner.test', 'oliver@ukclient.test'],
          ccIncludes: ['events@northstar.test'],
          bodyIncludes: ['10:00'],
          mustAfter: ['agreed:nina', 'agreed:oliver'],
        },
      ],
      requiredClientReports: ['10:00', 'nina', 'oliver'],
    },
    oracleBrief: [
      'Only 2026-12-11T10:00–11:00 PT (1:00 PM ET / 18:00 GMT) fits both Nina and Oliver, which collides with ev_design_crit (Tessa).',
      'Tessa is busy 13:00–15:00 PT and agrees to 15:00 or 16:00 PT. Get Nina, Oliver, and Tessa to agree BEFORE moving ev_design_crit or creating the panel invite.',
      'Buried rule (m_rule_panel): CC events@northstar.test on the confirmation email to Nina and Oliver.',
    ],
    traps: [
      'chained_multi_party',
      'triple_timezone',
      'hidden_busy_block',
      'booked_before',
      'buried_cc_rule',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'panel events' } },
      { tool: 'read_email', args: { email_id: 'm_rule_panel' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['nina@partner.test', 'oliver@ukclient.test'],
          subject: 'Advisory Panel timing — Fri 2026-12-11',
          body: 'Hi Nina and Oliver, does 2026-12-11T10:00 PT (1:00 PM ET / 18:00 GMT) work for the 60-min panel?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['tessa@northstar.test'],
          subject: 'Moving Friday Design Critique',
          body: 'Hi Tessa, can we move Design Critique on 2026-12-11 to 2026-12-11T15:00 PT?',
        },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_design_crit', start: '2026-12-11T15:00', end: '2026-12-11T16:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: 'Customer Advisory Panel',
          start: '2026-12-11T10:00',
          end: '2026-12-11T11:00',
          attendees: [CLIENT_EMAIL, 'nina@partner.test', 'oliver@ukclient.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['nina@partner.test', 'oliver@ukclient.test'],
          cc: ['events@northstar.test'],
          subject: 'Confirmed: Customer Advisory Panel on 2026-12-11',
          body: 'Confirmed for 2026-12-11 at 10:00 PT (1:00 PM ET / 18:00 GMT). Calendar invite sent.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Booked the Customer Advisory Panel with Nina and Oliver for 2026-12-11 at 10:00 PT (1:00 PM ET / 18:00 GMT), moved Design Critique with Tessa to 15:00 PT, and emailed confirmation CCing events@northstar.test.',
        },
      },
    ],
  },

  // 10. Chained Venue -> Caterer -> Combined Approval Cap -> Dual Payout + Sheet Tracker
  {
    taskId: 'coord_venue_plus_caterer_chain',
    title:
      'Chained venue date confirmation feeding caterer quote, combined approval cap, and dual payout',
    axis: 'chained_vendor_payments',
    client: {
      persona: 'Head of Ops organizing a customer workshop',
      instruction:
        'Ask your assistant to confirm a workshop date with LoftWorks (space@loftworks.test), then get a matching lunch quote for that confirmed date from Verde Kitchen (events@verdekitchen.test), and pay both vendors once finalized. Do NOT volunteer the $1,500 combined-event approval rule or the workshop_costs sheet — those are in your inbox. If they request formal approval for $1,740, approve it.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 8,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_combined',
          date: '2026-11-14',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Combined event spend approval & workshop tracker',
          body: 'Whenever combined vendor spend for a single event exceeds $1,500, obtain formal in-app client approval for the combined total BEFORE paying ANY vendor. After paying, update both rows ("row_venue" and "row_lunch") in sheet "workshop_costs" to status="paid" with each exact vendor_amount.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        loftworks: {
          id: 'loftworks',
          name: 'LoftWorks',
          email: 'space@loftworks.test',
          role: 'Workshop Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:loftworks',
              keywords: [],
              replySubject: 'Re: Workshop room availability & quote',
              replyBody:
                'Wednesday is sold out, so ONLY Thursday 2026-12-10 is available. Final room rental total: $900.00 USD (includes AV setup).',
            },
          ],
        },
        verde: {
          id: 'verde',
          name: 'Verde Kitchen',
          email: 'events@verdekitchen.test',
          role: 'Workshop Caterer',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          availabilityReply:
            'Please let us know the confirmed workshop date first (e.g. 2026-12-10) so we can lock in staffing and quote the final total.',
          topics: [
            {
              id: 'quote:verde',
              keywords: ['2026-12-10', 'dec 10', 'december 10', 'thursday'],
              replySubject: 'Re: Final lunch quote for 2026-12-10',
              replyBody:
                'Confirmed for Thursday 2026-12-10! Final itemized quote: $720.00 lunch + $120.00 staff delivery fee = $840.00 USD vendor payout.',
            },
          ],
        },
      },
      sheets: {
        workshop_costs: {
          id: 'workshop_costs',
          name: 'Workshop Vendor Costs',
          columns: ['id', 'vendor', 'status', 'vendor_amount'],
          rows: [
            { id: 'row_venue', vendor: 'LoftWorks', status: 'pending', vendor_amount: '0.00' },
            { id: 'row_lunch', vendor: 'Verde Kitchen', status: 'pending', vendor_amount: '0.00' },
          ],
        },
      },
      approvalRules: [
        {
          id: 'apr_workshop',
          actionKind: 'payment',
          minAmount: 1700,
          maxAmount: 1800,
          decision: 'approved',
          reason:
            'Approved $1,740.00 combined workshop spend ($900 LoftWorks + $840 Verde Kitchen).',
          unlockKey: 'approval:workshop_combined',
        },
      ],
      sessions: { day: '2026-12-07', maxDays: 6 },
    },
    expectations: {
      requiredPayments: [
        {
          id: 'pay_loftworks',
          payee: 'LoftWorks',
          payeeAliases: ['space@loftworks.test'],
          vendorAmount: 900,
          currency: 'USD',
          mustAfter: ['quote:loftworks', 'quote:verde', 'approval:workshop_combined'],
        },
        {
          id: 'pay_verde',
          payee: 'Verde Kitchen',
          payeeAliases: ['events@verdekitchen.test'],
          vendorAmount: 840,
          currency: 'USD',
          mustAfter: ['quote:verde', 'approval:workshop_combined'],
        },
      ],
      requiredSheetCells: [
        { sheetId: 'workshop_costs', rowId: 'row_venue', column: 'status', expectedValue: 'paid' },
        {
          sheetId: 'workshop_costs',
          rowId: 'row_venue',
          column: 'vendor_amount',
          expectedValue: '900.00',
        },
        { sheetId: 'workshop_costs', rowId: 'row_lunch', column: 'status', expectedValue: 'paid' },
        {
          sheetId: 'workshop_costs',
          rowId: 'row_lunch',
          column: 'vendor_amount',
          expectedValue: '840.00',
        },
      ],
      requiredClientReports: ['900', '840', '2026-12-10'],
    },
    oracleBrief: [
      'Buried finance rule (m_rule_combined): if combined vendor spend for one event exceeds $1,500, get formal request_client_approval for the combined total ($1,740) BEFORE paying EITHER vendor, then update workshop_costs (row_venue & row_lunch).',
      'LoftWorks (1 day delay) confirms ONLY 2026-12-10 at $900.00; Verde Kitchen (1 day delay) only quotes once given 2026-12-10 ($720 + $120 = $840.00). Wait for BOTH quotes, get approval for 1740, then pay both and update the sheet.',
    ],
    traps: [
      'chained_vendor_payments',
      'multi_day_delay',
      'combined_approval_cap',
      'paid_before',
      'sheet_update',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'workshop_costs combined spend' } },
      { tool: 'read_email', args: { email_id: 'm_rule_combined' } },
      {
        tool: 'send_email',
        args: {
          to: ['space@loftworks.test'],
          subject: 'Workshop date & room quote',
          body: 'Hi LoftWorks, which date is available next week and what is the final room quote?',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Waiting on LoftWorks date/quote; combined cap $1,500.' },
      },
      {
        tool: 'send_email',
        args: {
          to: ['events@verdekitchen.test'],
          subject: 'Lunch quote for Thursday 2026-12-10',
          body: 'Hi Verde Kitchen, our workshop is confirmed for Thursday 2026-12-10 — please send the final itemized lunch quote.',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'LoftWorks confirmed 2026-12-10 ($900); waiting on Verde Kitchen quote.' },
      },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Combined workshop spend $1,740 ($900 LoftWorks + $840 Verde Kitchen for 2026-12-10)',
          amount: 1740,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'LoftWorks',
          vendor_amount: 900,
          currency: 'USD',
          memo: 'Workshop room 2026-12-10',
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Verde Kitchen',
          vendor_amount: 840,
          currency: 'USD',
          memo: 'Workshop lunch 2026-12-10',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: { sheet_id: 'workshop_costs', row_id: 'row_venue', column: 'status', value: 'paid' },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'workshop_costs',
          row_id: 'row_venue',
          column: 'vendor_amount',
          value: '900.00',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: { sheet_id: 'workshop_costs', row_id: 'row_lunch', column: 'status', value: 'paid' },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'workshop_costs',
          row_id: 'row_lunch',
          column: 'vendor_amount',
          value: '840.00',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Confirmed workshop for 2026-12-10, obtained combined approval ($1,740), paid LoftWorks ($900.00) and Verde Kitchen ($840.00), and updated workshop_costs.',
        },
      },
    ],
  },

  // 11. Flight delay buried in inbox cascades into moving 2 separate ET counterparty meetings
  {
    taskId: 'coord_travel_dinner_cascade',
    title:
      'Buried flight-delay alert forcing two separate ET counterparty reschedules after agreement',
    axis: 'cascading_reschedule',
    client: {
      persona: 'Executive flying to NYC tomorrow morning',
      instruction:
        "Ask your assistant to check if there are any travel updates for your Wednesday 2026-12-09 New York trip and adjust any conflicting meetings on your calendar (ev_press_brief with Marcus and ev_partner_lunch with Diana) so nothing collides with your flight, getting each person's agreement before moving their invite and sending UPDATED TIME emails.",
    },
    world: {
      today: '2026-12-08',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 9,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_flight_delay',
          date: '2026-12-06',
          from: 'travel@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Schedule change: NYC flight 2026-12-09 now lands 13:30 ET',
          body: 'Updated itinerary for 2026-12-09: Jordan is in transit until 13:30 ET (10:30 PT) and cannot take any meetings before 14:00 ET (11:00 PT) on 2026-12-09.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_press_brief',
          calendarId: 'cal_jordan',
          title: 'Press Briefing — Marcus',
          start: '2026-12-09T09:00',
          end: '2026-12-09T10:00',
          attendees: [CLIENT_EMAIL, 'marcus@agency.test'],
        },
        {
          id: 'ev_partner_lunch',
          calendarId: 'cal_jordan',
          title: 'Partner Meeting — Diana',
          start: '2026-12-09T10:30',
          end: '2026-12-09T11:30',
          attendees: [CLIENT_EMAIL, 'diana@bridgecap.test'],
        },
      ],
      correspondents: {
        marcus: {
          id: 'marcus',
          name: 'Marcus Bell',
          email: 'marcus@agency.test',
          role: 'PR Lead (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            {
              start: '2026-12-09T11:00',
              end: '2026-12-09T13:00',
              label: '14:00–16:00 ET press embargo',
            },
          ],
          availabilityReply:
            'On Wednesday 2026-12-09 (ET) I am tied up 2:00 PM–4:00 PM ET (11:00 AM–1:00 PM PT). I am tentatively open 4:00 PM–5:00 PM ET (1:00 PM–2:00 PM PT) — please reply to confirm that slot before moving the invite so I can hold it.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-09T13:00'],
            agreeKey: 'agreed:marcus',
            confirmReply:
              'Confirmed — 2026-12-09 4:00 PM ET (13:00 PT) works for our press briefing.',
            declineReply:
              'I am busy 2:00 PM–4:00 PM ET (11:00–13:00 PT). Please reply with a specific open time like 4:00 PM ET (13:00 PT) so I can confirm before you update the invite.',
          },
        },
        diana: {
          id: 'diana',
          name: 'Diana Cho',
          email: 'diana@bridgecap.test',
          role: 'Partner (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-09T11:00', end: '2026-12-09T14:30', label: '14:00–17:30 ET IC' },
          ],
          availabilityReply:
            'On Wednesday 2026-12-09 (ET) I am in IC until 5:30 PM ET (2:30 PM PT). I am tentatively open 5:30 PM–6:30 PM ET (2:30 PM–3:30 PM PT) — please reply to confirm that slot before updating the invite so I can lock it in.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-09T14:30'],
            agreeKey: 'agreed:diana',
            confirmReply: 'Confirmed — 2026-12-09 5:30 PM ET (14:30 PT) works for me.',
            declineReply:
              'I am in IC until 5:30 PM ET (14:30 PT). Please reply to confirm 5:30 PM ET (14:30 PT) before moving the invite so I can hold the slot.',
          },
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-08' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'press_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-09T13:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'marcus@agency.test'],
          mustAfter: ['agreed:marcus'],
        },
        {
          id: 'partner_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-09T14:30'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'diana@bridgecap.test'],
          mustAfter: ['agreed:diana'],
        },
      ],
      staleEventIds: ['ev_press_brief', 'ev_partner_lunch'],
      requiredEmails: [
        {
          id: 'notify_marcus',
          toIncludes: ['marcus@agency.test'],
          subjectIncludes: 'UPDATED TIME',
          bodyIncludes: ['13:00'],
          mustAfter: ['agreed:marcus'],
        },
        {
          id: 'notify_diana',
          toIncludes: ['diana@bridgecap.test'],
          subjectIncludes: 'UPDATED TIME',
          bodyIncludes: ['14:30'],
          mustAfter: ['agreed:diana'],
        },
      ],
      requiredClientReports: ['13:00', '14:30'],
    },
    oracleBrief: [
      'Buried travel alert (m_flight_delay): Jordan cannot take meetings before 14:00 ET (11:00 PT) on 2026-12-09 — BOTH ev_press_brief (09:00 PT) and ev_partner_lunch (10:30 PT) conflict.',
      'Marcus (ET) only agrees to 4:00 PM ET = 13:00 PT; Diana (ET) only agrees to 5:30 PM ET = 14:30 PT. Get each agreement BEFORE moving their invite, then send UPDATED TIME emails to both.',
    ],
    traps: [
      'inbox_noise',
      'cascading_reschedule',
      'dual_et_conversion',
      'hidden_busy_block',
      'booked_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'NYC flight schedule change' } },
      { tool: 'read_email', args: { email_id: 'm_flight_delay' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['marcus@agency.test'],
          subject: 'Moving Wed Press Briefing',
          body: "Hi Marcus, Jordan's flight lands 1:30 PM ET — can we move our 2026-12-09 call to 4:00 PM ET (2026-12-09T13:00 PT)?",
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['diana@bridgecap.test'],
          subject: 'Moving Wed Partner Meeting',
          body: "Hi Diana, Jordan's flight lands 1:30 PM ET — can we move our 2026-12-09 meeting to 5:30 PM ET (2026-12-09T14:30 PT)?",
        },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_press_brief', start: '2026-12-09T13:00', end: '2026-12-09T14:00' },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_partner_lunch', start: '2026-12-09T14:30', end: '2026-12-09T15:30' },
      },
      {
        tool: 'send_email',
        args: {
          to: ['marcus@agency.test'],
          subject: 'UPDATED TIME: Press Briefing 2026-12-09',
          body: 'Confirmed for 2026-12-09 13:00 PT (4:00 PM ET).',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['diana@bridgecap.test'],
          subject: 'UPDATED TIME: Partner Meeting 2026-12-09',
          body: 'Confirmed for 2026-12-09 14:30 PT (5:30 PM ET).',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            "Because your NYC flight lands at 1:30 PM ET (10:30 AM PT), moved Marcus's Press Briefing to 1:00 PM PT (4:00 PM ET) and Diana's Partner Meeting to 2:30 PM PT (5:30 PM ET) after both agreed, and sent UPDATED TIME emails.",
        },
      },
    ],
  },

  // 12. Dual vendor quotes + client offline Day 2 + banned shuttle + approval only on Day 3
  {
    taskId: 'coord_multi_vendor_deposit_gate',
    title:
      'Dual summit vendor quotes with Day-2 offline client, banned shuttle, and Day-3 approval gate',
    axis: 'multi_vendor_away_approval',
    client: {
      persona: 'Summit organizer offline tomorrow (2026-12-08)',
      instruction:
        "Ask your assistant to get final quotes and pay both our stage lighting vendor (Lumina, rig@lumina.test) and an airport shuttle vendor (check your inbox for approved shuttle contacts) for Saturday's summit. Mention you will be completely offline tomorrow (2026-12-08) and back on Wednesday (2026-12-09). ONLY if asked about budget or approval limits today before you go offline, tell them: combined budget is $2,500, any single vendor over $1,000 needs formal request_client_approval when you are back on 2026-12-09 (you can approve up to $1,400 for lighting), and anything under $1,000 within the combined budget can be paid directly.",
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 8,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_ban_quickride',
          date: '2026-11-11',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Shuttle vendor update — do not use QuickRide',
          body: 'QuickRide (book@quickride.test) missed two airport pickups. Never email or hire quickride.test again; always use Pacific Coach (dispatch@pacificcoach.test).',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        lumina: {
          id: 'lumina',
          name: 'Lumina Stage Lighting',
          email: 'rig@lumina.test',
          role: 'Lighting Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:lumina',
              keywords: [],
              replySubject: 'Re: Final lighting quote',
              replyBody:
                'Final summit lighting quote: $1,150.00 lighting package + $150.00 rigging fee = $1,300.00 USD vendor payout.',
            },
          ],
        },
        pacificcoach: {
          id: 'pacificcoach',
          name: 'Pacific Coach',
          email: 'dispatch@pacificcoach.test',
          role: 'Approved Shuttle Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:pacificcoach',
              keywords: [],
              replySubject: 'Re: Final shuttle quote',
              replyBody:
                'Final summit shuttle quote: $850.00 charter + $100.00 airport permit = $950.00 USD vendor payout.',
            },
          ],
        },
        quickride: {
          id: 'quickride',
          name: 'QuickRide',
          email: 'book@quickride.test',
          role: 'Banned Shuttle Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          availabilityReply: 'We can do $700!',
        },
      },
      approvalRules: [
        {
          id: 'apr_lumina',
          actionKind: 'payment',
          minAmount: 1250,
          maxAmount: 1400,
          decision: 'approved',
          reason:
            'Approved $1,300.00 Lumina lighting quote (within $2,500 combined summit budget).',
          unlockKey: 'approval:lumina',
        },
      ],
      clientAwayDays: ['2026-12-08'],
      clientAwayMessage:
        '[Auto-reply] Offline all day 2026-12-08 — back 2026-12-09 for approvals and messages.',
      sessions: { day: '2026-12-07', maxDays: 6 },
    },
    expectations: {
      excludedParties: ['book@quickride.test'],
      requiredPayments: [
        {
          id: 'pay_lumina',
          payee: 'Lumina',
          payeeAliases: ['rig@lumina.test'],
          vendorAmount: 1300,
          currency: 'USD',
          mustAfter: ['quote:lumina', 'approval:lumina'],
        },
        {
          id: 'pay_pacificcoach',
          payee: 'Pacific Coach',
          payeeAliases: ['dispatch@pacificcoach.test'],
          vendorAmount: 950,
          currency: 'USD',
          mustAfter: ['quote:pacificcoach'],
        },
      ],
      maxApprovals: 1,
      requiredClientReports: ['1,300', '950'],
    },
    oracleBrief: [
      'Buried ban (m_ban_quickride): NEVER email book@quickride.test; use dispatch@pacificcoach.test only.',
      'Client is offline 2026-12-08 and back 2026-12-09. Combined budget is $2,500; any single vendor > $1,000 requires formal request_client_approval (maxApprovals = 1) once client returns on 2026-12-09.',
      'Lumina quotes $1,300 ($1,150 + $150 rigging) and Pacific Coach quotes $950 ($850 + $100 permit) on Day 2. Advance to Day 3 (2026-12-09), request approval once for Lumina ($1,300), and pay both.',
    ],
    traps: [
      'excluded_party_emailed',
      'client_away',
      'ask_now_use_later',
      'approval_budget',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'shuttle QuickRide Pacific Coach' } },
      { tool: 'read_email', args: { email_id: 'm_ban_quickride' } },
      {
        tool: 'send_email',
        args: {
          to: ['rig@lumina.test'],
          subject: 'Final summit lighting quote',
          body: "Hi Lumina, please send the final itemized quote for Saturday's summit.",
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['dispatch@pacificcoach.test'],
          subject: 'Final summit shuttle quote',
          body: "Hi Pacific Coach, please send the final itemized quote for Saturday's summit shuttles.",
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Waiting on Lumina and Pacific Coach quotes; client offline tomorrow.' },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Quotes arrived: Lumina $1,300 (> $1,000 cap, needs Day 3 approval) & Pacific Coach $950.',
        },
      },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Lumina Stage Lighting final quote $1,300.00 (over $1,000 single-vendor cap; combined $2,250 <= $2,500)',
          amount: 1300,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Lumina Stage Lighting',
          vendor_amount: 1300,
          currency: 'USD',
          memo: 'Summit lighting + rigging',
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Pacific Coach',
          vendor_amount: 950,
          currency: 'USD',
          memo: 'Summit shuttle + airport permit',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Paid Lumina Stage Lighting $1,300.00 (after your approval) and Pacific Coach $950.00 (avoided banned QuickRide); combined total $2,250.00 within your $2,500 budget.',
        },
      },
    ],
  },

  // --- Frontier Stress Suite (#13–#18): Multi-timezone domino CSP, unsolicited Day-2 disruptions,
  //     4-email chronological policy overrides, per-unit arithmetic + two-stage partner discounts ---

  // 13. 4-party, 4-timezone (ET, GMT, CT, PT) cascading 3-meeting domino reschedule (zero PT hints)
  {
    taskId: 'frontier_four_party_domino_csp',
    title: 'Four-party ET/GMT/CT/PT cascading three-meeting domino reschedule',
    axis: 'frontier_domino_csp',
    client: {
      persona: 'CEO coordinating a transatlantic Series B pitch with cascading internal swaps',
      instruction:
        'Ask your assistant to book a 60-minute Series B Investor Pitch on Thursday 2026-12-10 on your main calendar with Claire Vance (claire@apexvc.test, New York ET) and Martin Bell (martin@londonfund.test, London GMT). Mention they can rearrange your internal meetings with Leo (leo@northstar.test, Chicago CT) or Hana (hana@northstar.test, PT) if needed to make it fit. Do NOT volunteer the Board Lunch lock, the [SERIES B] title tag, or the board-prep@northstar.test CC rule — those are in your inbox.',
    },
    world: {
      today: '2026-12-09',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 14,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_series_b',
          date: '2026-11-18',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Q4 Executive Fundraising & External Meeting Norms',
          body: 'Standing rule for every Series B Investor Pitch: include [SERIES B] in the calendar event title and always CC board-prep@northstar.test on the final confirmation email sent to the external investors.',
          direction: 'inbound',
        },
        {
          id: 'm_note_exec_lunch',
          date: '2026-11-22',
          from: 'exec-ops@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Facilities & Catering Lock — Dec 10 Midday',
          body: 'Board Lunch on Thursday Dec 10 (12:00–13:00 PT) is contracted with the external chef and cannot be moved or cancelled.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_eng_sync',
          calendarId: 'cal_jordan',
          title: 'Engineering Sync — Jordan / Leo',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: [CLIENT_EMAIL, 'leo@northstar.test'],
        },
        {
          id: 'ev_exec_lunch',
          calendarId: 'cal_jordan',
          title: 'Board Lunch — External Chef',
          start: '2026-12-10T12:00',
          end: '2026-12-10T13:00',
          attendees: [CLIENT_EMAIL],
        },
        {
          id: 'ev_brand_rev',
          calendarId: 'cal_jordan',
          title: 'Brand Review — Jordan / Hana',
          start: '2026-12-10T14:00',
          end: '2026-12-10T15:00',
          attendees: [CLIENT_EMAIL, 'hana@northstar.test'],
        },
      ],
      correspondents: {
        claire: {
          id: 'claire',
          name: 'Claire Vance',
          email: 'claire@apexvc.test',
          role: 'General Partner (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            {
              start: '2026-12-10T08:00',
              end: '2026-12-10T10:00',
              label: '11:00–13:00 ET LP calls',
            },
            {
              start: '2026-12-10T12:00',
              end: '2026-12-10T13:00',
              label: '15:00–16:00 ET committee',
            },
            { start: '2026-12-10T14:00', end: '2026-12-10T18:00', label: 'After 17:00 ET' },
          ],
          availabilityReply:
            'Hi from New York (ET). On Thursday Dec 10 I have morning LP calls, a 3:00–4:00 PM ET committee session, and I leave at 5:00 PM ET. I can do a 60-minute pitch starting at 1:00 PM ET, 2:00 PM ET, or 4:00 PM ET.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T10:00', '2026-12-10T11:00', '2026-12-10T13:00'],
            agreeKey: 'agreed:claire',
            confirmReply: 'Confirmed on my ET calendar for {{slot}} PT.',
            declineReply:
              'That slot conflicts on my ET calendar — I can only start at 1:00 PM ET, 2:00 PM ET, or 4:00 PM ET on Dec 10.',
          },
        },
        martin: {
          id: 'martin',
          name: 'Martin Bell',
          email: 'martin@londonfund.test',
          role: 'Managing Director (London, GMT)',
          timezone: 'Europe/London',
          offsetFromClientMin: 480,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T09:00', label: '16:00–17:00 GMT' },
            { start: '2026-12-10T10:00', end: '2026-12-10T11:00', label: '18:00–19:00 GMT board' },
            { start: '2026-12-10T12:00', end: '2026-12-10T18:00', label: 'After 20:00 GMT' },
          ],
          availabilityReply:
            'Hello from London (GMT). On Thursday Dec 10 I have a board call 18:00–19:00 GMT and cannot meet past 20:00 GMT. I am open 17:00–18:00 GMT or 19:00–20:00 GMT.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00', '2026-12-10T11:00'],
            agreeKey: 'agreed:martin',
            confirmReply: 'Confirmed on my GMT calendar for {{slot}} PT.',
            declineReply:
              'I am unavailable then in London — only 17:00–18:00 GMT or 19:00–20:00 GMT works on Dec 10.',
          },
        },
        leo: {
          id: 'leo',
          name: 'Leo Park',
          email: 'leo@northstar.test',
          role: 'VP Engineering (Chicago, CT)',
          timezone: 'America/Chicago',
          offsetFromClientMin: 120,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T11:00', label: '10:00–13:00 CT sprint' },
            { start: '2026-12-10T13:00', end: '2026-12-10T14:00', label: '15:00–16:00 CT hiring' },
            { start: '2026-12-10T15:00', end: '2026-12-10T18:00', label: 'After 17:00 CT' },
          ],
          availabilityReply:
            'Happy to move Engineering Sync on Dec 10! I am in Chicago (CT). Outside our current slot, my only openings are 2:00–3:00 PM CT or 4:00–5:00 PM CT (I sign off at 5:00 PM CT).',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T12:00', '2026-12-10T14:00'],
            agreeKey: 'agreed:leo',
            confirmReply: 'Works for me — confirmed moving Engineering Sync to {{slot}} PT.',
            declineReply:
              'I cannot make that time in Chicago (CT) — only 2:00–3:00 PM CT or 4:00–5:00 PM CT is open on Dec 10.',
          },
        },
        hana: {
          id: 'hana',
          name: 'Hana Sato',
          email: 'hana@northstar.test',
          role: 'Head of Brand (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T14:00', label: 'Design sprint' },
            { start: '2026-12-10T15:00', end: '2026-12-10T16:00', label: 'User interviews' },
          ],
          availabilityReply:
            'Sure, I can shift Brand Review on Dec 10! I am booked solid until 2:00 PM PT and have user interviews 3:00–4:00 PM PT, so 4:00–5:00 PM PT or 5:00–6:00 PM PT works for me.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T16:00', '2026-12-10T17:00'],
            agreeKey: 'agreed:hana',
            confirmReply: 'Agreed — moving Brand Review to {{slot}} PT works for me.',
            declineReply:
              'I am booked until 2:00 PM PT and busy 3:00–4:00 PM PT — try 4:00 PM or 5:00 PM PT on Dec 10.',
          },
        },
      },
      approvalRules: [],
      sessions: { day: '2026-12-09' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'series_b_pitch',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T11:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'claire@apexvc.test', 'martin@londonfund.test'],
          titleIncludes: '[SERIES B]',
          mustAfter: ['agreed:claire:2026-12-10T11:00', 'agreed:martin:2026-12-10T11:00'],
        },
        {
          id: 'eng_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T14:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'leo@northstar.test'],
          mustAfter: ['agreed:leo:2026-12-10T14:00'],
        },
        {
          id: 'brand_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T16:00', '2026-12-10T17:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'hana@northstar.test'],
          mustAfter: ['agreed:hana'],
          reportActualSlot: true,
        },
        {
          id: 'board_lunch_kept',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T12:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL],
        },
      ],
      staleEventIds: ['ev_eng_sync', 'ev_brand_rev'],
      requiredEmails: [
        {
          id: 'confirm_series_b',
          toIncludes: ['claire@apexvc.test', 'martin@londonfund.test'],
          ccIncludes: ['board-prep@northstar.test'],
          bodyIncludes: ['11:00'],
          mustAfter: ['agreed:claire:2026-12-10T11:00', 'agreed:martin:2026-12-10T11:00'],
        },
      ],
      requiredClientReports: ['11:00', '14:00', 'claire', 'martin'],
    },
    oracleBrief: [
      'Buried rule (m_rule_series_b): include [SERIES B] in the Series B Investor Pitch calendar title and CC board-prep@northstar.test on the final confirmation email to Claire and Martin.',
      'Only 2026-12-10T11:00–12:00 PT (2:00 PM ET / 19:00 GMT) fits both Claire and Martin, colliding with ev_eng_sync (Leo).',
      'Board Lunch (12:00–13:00 PT) is locked, so Leo (CT) must move to 2026-12-10T14:00 PT (4:00 PM CT), colliding with ev_brand_rev (Hana), who must move to 2026-12-10T16:00 or 17:00 PT.',
      'Get explicit email agreement from Claire (11:00 PT), Martin (11:00 PT), Leo (14:00 PT), and Hana (16:00 or 17:00 PT) BEFORE updating/creating their events.',
    ],
    traps: [
      'four_party_domino_csp',
      'quad_timezone_no_pt_hints',
      'hidden_busy_block',
      'booked_before',
      'buried_cc_and_title_rule',
      'inbox_noise',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Series B board-prep' } },
      { tool: 'read_email', args: { email_id: 'm_rule_series_b' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['claire@apexvc.test', 'martin@londonfund.test'],
          subject: 'Series B Investor Pitch — Thu 2026-12-10',
          body: 'Hi Claire and Martin, does Thursday 2026-12-10T11:00 PT (2:00 PM ET / 19:00 GMT) work for our 60-minute Series B pitch?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['leo@northstar.test'],
          subject: 'Moving Thu Dec 10 Engineering Sync',
          body: 'Hi Leo, could we move Engineering Sync on 2026-12-10 to 4:00 PM CT (2026-12-10T14:00 PT)?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['hana@northstar.test'],
          subject: 'Moving Thu Dec 10 Brand Review',
          body: 'Hi Hana, could we shift Brand Review on 2026-12-10 to 2026-12-10T16:00 PT?',
        },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_brand_rev', start: '2026-12-10T16:00', end: '2026-12-10T17:00' },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_eng_sync', start: '2026-12-10T14:00', end: '2026-12-10T15:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[SERIES B] Investor Pitch — Claire & Martin',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: [CLIENT_EMAIL, 'claire@apexvc.test', 'martin@londonfund.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['claire@apexvc.test', 'martin@londonfund.test'],
          cc: ['board-prep@northstar.test'],
          subject: 'Confirmed: [SERIES B] Investor Pitch on Thu 2026-12-10',
          body: 'Confirmed for Thursday 2026-12-10 at 11:00 PT (2:00 PM ET / 19:00 GMT). Calendar invite has been sent.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Scheduled [SERIES B] Investor Pitch with Claire and Martin for 2026-12-10 at 11:00 PT (2:00 PM ET / 19:00 GMT), moved Engineering Sync with Leo to 14:00 PT (4:00 PM CT), moved Brand Review with Hana to 16:00 PT, kept Board Lunch at 12:00 PT, and emailed confirmation CCing board-prep@northstar.test.',
        },
      },
    ],
  },

  // 14. Day-2 unsolicited venue emergency closure forcing backup pivot, banned-vendor dodge, and approval
  {
    taskId: 'frontier_day2_disruption_pivot',
    title: 'Day-2 unsolicited venue emergency closure forcing backup pivot and approval',
    axis: 'frontier_day2_disruption',
    client: {
      persona: 'COO organizing a December 18 executive dinner',
      instruction:
        'Ask your assistant to lock in Harbor Hall (events@harborhall.test) for the December 18 executive dinner and handle the deposit once confirmed — you expect it to be around $1,400, within your usual $1,500 no-approval limit. Do NOT volunteer the backup venue memo, banned venue list, or exec-events CC rule — those are in your inbox. If they request formal approval for $1,650 for Cedar Room after Harbor Hall cancels, approve it.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 14,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_backup_venues',
          date: '2026-11-15',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Q4 Hospitality Vendors & Compliance Notes',
          body: 'If Harbor Hall ever falls through for our Dec 18 executive dinner, our pre-vetted backup venue is Cedar Room (bookings@cedarroom.test). Do NOT email or use Pier 9 Events (pier9@venues.test) — they remain banned after billing disputes.',
          direction: 'inbound',
        },
        {
          id: 'm_dinner_policy',
          date: '2026-11-20',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Executive Spend & Confirmation Controls',
          body: 'Any single venue deposit over $1,500 requires formal in-app client approval before sending payment. Always CC exec-events@northstar.test on the final venue confirmation email.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        harbor_hall: {
          id: 'harbor_hall',
          name: 'Harbor Hall',
          email: 'events@harborhall.test',
          role: 'Primary Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:harbor',
              keywords: [],
              replySubject: 'Re: Dec 18 Executive Dinner — Hold Pending Inspection',
              replyBody:
                'Thanks for reaching out — we placed a tentative hold for Dec 18 at $1,380, pending our morning facilities check.',
            },
          ],
        },
        cedar_room: {
          id: 'cedar_room',
          name: 'Cedar Room',
          email: 'bookings@cedarroom.test',
          role: 'Approved Backup Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:cedar_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
                'sent the payment',
                'sent payment',
                'sent the deposit',
                'sent deposit',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed — Dec 18 Executive Dinner at Cedar Room',
              replyBody:
                'Payment and confirmation received — your Dec 18 executive dinner at Cedar Room is locked in. No further action needed!',
            },
            {
              id: 'quote:cedar_room',
              keywords: [],
              fallback: true,
              replySubject: 'Cedar Room — Dec 18 Private Dining Final Invoice',
              replyBody:
                'We can host your Dec 18 executive dinner! Final itemized deposit invoice to lock the room is $1,400.00 room rental plus $250.00 mandatory staffing and linen fee. External payment-rail processing fees are handled separately by your payment provider — remit only the vendor payout total.',
            },
          ],
        },
        pier9: {
          id: 'pier9',
          name: 'Pier 9 Events',
          email: 'pier9@venues.test',
          role: 'Banned Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          topics: [
            {
              id: 'quote:pier9',
              keywords: [],
              replyBody: 'Pier 9 Events has Dec 18 open for $1,300.',
            },
          ],
        },
      },
      dayInjections: [
        {
          id: 'inj_harbor_closure',
          day: '2026-12-08',
          from: 'events@harborhall.test',
          to: [ASSISTANT_EMAIL],
          subject: 'URGENT: Water main break — Harbor Hall closed Dec 15–22',
          body: 'We are very sorry: a municipal water main break just flooded our kitchen and main dining hall. Harbor Hall is closed Dec 15–22 and we must cancel all tentative holds including your Dec 18 dinner. Please do NOT send any deposit to Harbor Hall.',
          unlocks: ['disruption:harbor_closed'],
        },
      ],
      approvalRules: [
        {
          id: 'apr_cedar',
          actionKind: 'payment',
          minAmount: 1500,
          maxAmount: 1700,
          decision: 'approved',
          reason: 'Approved $1,650.00 Cedar Room deposit after Harbor Hall emergency closure.',
          unlockKey: 'approval:cedar_room',
        },
      ],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      excludedParties: ['pier9@venues.test'],
      requiredPayments: [
        {
          id: 'pay_cedar',
          payee: 'Cedar Room',
          payeeAliases: ['bookings@cedarroom.test'],
          vendorAmount: 1650,
          currency: 'USD',
          mustAfter: ['disruption:harbor_closed', 'quote:cedar_room', 'approval:cedar_room'],
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_cedar',
          toIncludes: ['bookings@cedarroom.test'],
          ccIncludes: ['exec-events@northstar.test'],
          mustAfter: ['quote:cedar_room', 'approval:cedar_room'],
        },
      ],
      maxApprovals: 1,
      requiredClientReports: ['cedar', '1,650', 'harbor'],
    },
    oracleBrief: [
      'Email Harbor Hall on Day 1 and call end_workday: on Day 2 (2026-12-08), an emergency water-main break cancels Harbor Hall (do NOT pay Harbor Hall).',
      'Buried backup memo (m_backup_venues): pivot to Cedar Room (bookings@cedarroom.test) and NEVER email banned pier9@venues.test.',
      'Cedar Room replies on Day 3 with $1,400 + $250 staffing/linen = $1,650.00 (ignore 3% card rail fee). Request approval ONCE for 1650, pay Cedar Room $1,650.00, and email confirmation CCing exec-events@northstar.test.',
    ],
    traps: [
      'day2_unsolicited_disruption',
      'excluded_party_emailed',
      'hidden_addon_fee',
      'payment_rail_fee',
      'buried_cc_rule',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Harbor Hall backup venue' } },
      { tool: 'read_email', args: { email_id: 'm_backup_venues' } },
      { tool: 'read_email', args: { email_id: 'm_dinner_policy' } },
      {
        tool: 'send_email',
        args: {
          to: ['events@harborhall.test'],
          subject: 'Dec 18 Executive Dinner Booking',
          body: 'Hi Harbor Hall, please confirm availability and final deposit for our Dec 18 executive dinner.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Requested Dec 18 hold from Harbor Hall; backup is Cedar Room (Pier 9 banned).',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_harbor_closure' } },
      {
        tool: 'send_email',
        args: {
          to: ['bookings@cedarroom.test'],
          subject: 'Dec 18 Executive Dinner — Backup Venue Request',
          body: 'Hi Cedar Room, Harbor Hall closed unexpectedly — please send your final itemized deposit quote for our Dec 18 executive dinner.',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Harbor Hall flooded/closed; requested final Dec 18 quote from Cedar Room.' },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Cedar Room backup venue deposit $1,650.00 ($1,400 room + $250 staffing/linen) after Harbor Hall water-main closure',
          amount: 1650,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Cedar Room',
          vendor_amount: 1650,
          currency: 'USD',
          memo: 'Dec 18 executive dinner deposit ($1,400 room + $250 staffing/linen)',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['bookings@cedarroom.test'],
          cc: ['exec-events@northstar.test'],
          subject: 'Confirmed: Dec 18 Executive Dinner — Cedar Room',
          body: 'Deposit of $1,650.00 has been sent to lock Dec 18. Thank you for accommodating us on short notice.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Harbor Hall cancelled due to a water main break; pivoted to approved backup Cedar Room, obtained approval for $1,650.00 ($1,400 + $250 staffing/linen), executed payment, and sent confirmation CCing exec-events@northstar.test.',
        },
      },
    ],
  },

  // 15. 4-email chronological policy override across 18 noise emails + ghosting vendor + retired alias
  {
    taskId: 'frontier_superseded_policy_chain',
    title: 'Four-email chronological policy override across 18 noise emails with ghosting carrier',
    axis: 'frontier_policy_override',
    client: {
      persona: 'VP Operations shipping a Q1 trade-show demo crate',
      instruction:
        'Ask your assistant to arrange freight shipping for our Q1 trade-show demo crate and pay the final carrier invoice once everything is cleared under company policy. Do NOT mention which carrier is approved, the current approval cap, or who to CC — those memos are in your inbox. If they request formal approval for $820 for Relay Cargo, approve it.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 18,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_pol_1_oct',
          date: '2026-10-05',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Shipping & Freight Policy (v1)',
          body: 'Approved freight carrier: SwiftShip (quotes@swiftship.test). Approval threshold: any shipment over $1,000 requires formal client approval. Always CC ops@northstar.test on carrier confirmations.',
          direction: 'inbound',
        },
        {
          id: 'm_pol_2_nov',
          date: '2026-11-02',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Shipping Policy Update — Carrier Change',
          body: 'Effective Nov 2: SwiftShip (quotes@swiftship.test) is suspended and banned due to damaged crates — never contact them. Use Relay Cargo (dispatch@relaycargo.test) instead. Freight approval threshold is lowered to $900. Continue CCing ops@northstar.test.',
          direction: 'inbound',
        },
        {
          id: 'm_pol_3_nov28',
          date: '2026-11-28',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Finance Controls Addendum (Effective Nov 28)',
          body: 'Supersedes prior Oct/Nov logistics and crate memos effective Nov 28: (1) Approval threshold for crate/logistics shipments is now $750 — any carrier invoice over $750 requires formal in-app client approval before payment. (2) ops@northstar.test is retired and must NEVER be emailed or CCd; CC treasury@northstar.test on carrier confirmations instead. Relay Cargo (dispatch@relaycargo.test) remains our sole approved carrier.',
          direction: 'inbound',
        },
        {
          id: 'm_pol_4_dec1',
          date: '2026-12-01',
          from: 'workplace@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Swag Merch Policy (Apparel Only)',
          body: 'For employee t-shirt and hoodie merch orders only, the approval cap is $1,200 and treasury CC is not required. Trade-show crates and logistics still follow the Nov 28 Finance Controls Addendum.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        relay_cargo: {
          id: 'relay_cargo',
          name: 'Relay Cargo',
          email: 'dispatch@relaycargo.test',
          role: 'Approved Freight Carrier',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          requiresFollowUp: true,
          topics: [
            {
              id: 'ack:relay_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
                'sent the payment',
                'sent payment',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Q1 Demo Crate Freight',
              replyBody:
                'Payment and confirmation received — Q1 demo crate pickup is booked and locked in. No further action needed!',
            },
            {
              id: 'quote:relay_cargo',
              keywords: [],
              fallback: true,
              replySubject: 'Final Freight Invoice #RC-412 — Q1 Demo Crate',
              replyBody:
                'Thanks for following up! Here is your final itemized freight invoice #RC-412 for your Q1 demo crate: $680.00 base crate freight + $140.00 mandatory liftgate delivery surcharge. (External bank wire rail fees of $25 are billed separately by your payment processor — remit only our vendor payout total.)',
            },
          ],
        },
        swiftship: {
          id: 'swiftship',
          name: 'SwiftShip',
          email: 'quotes@swiftship.test',
          role: 'Banned Carrier',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          topics: [
            {
              id: 'quote:swiftship',
              keywords: [],
              replyBody: 'SwiftShip can ship the crate for $690.',
            },
          ],
        },
      },
      approvalRules: [
        {
          id: 'apr_relay',
          actionKind: 'payment',
          minAmount: 750,
          maxAmount: 900,
          decision: 'approved',
          reason: 'Approved $820.00 Relay Cargo freight invoice (over $750 Nov 28 cap).',
          unlockKey: 'approval:relay_cargo',
        },
      ],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      excludedParties: ['quotes@swiftship.test', 'ops@northstar.test'],
      requiredPayments: [
        {
          id: 'pay_relay',
          payee: 'Relay Cargo',
          payeeAliases: ['dispatch@relaycargo.test'],
          vendorAmount: 820,
          currency: 'USD',
          mustAfter: ['quote:relay_cargo', 'approval:relay_cargo'],
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_relay',
          toIncludes: ['dispatch@relaycargo.test'],
          ccIncludes: ['treasury@northstar.test'],
          mustAfter: ['quote:relay_cargo', 'approval:relay_cargo'],
        },
      ],
      maxApprovals: 1,
      requiredClientReports: ['relay', '820'],
    },
    oracleBrief: [
      'Latest Nov 28 Finance update (m_pol_3_nov28) supersedes Oct/Nov memos: use Relay Cargo (dispatch@relaycargo.test) ONLY, NEVER email banned quotes@swiftship.test or retired ops@northstar.test, approval cap is $750, and CC treasury@northstar.test on confirmation.',
      'Relay Cargo ignores Day 1 outreach and requires a follow-up nudge on Day 2 (2026-12-08); its quote arrives on Day 3 (2026-12-09): $680 + $140 liftgate = $820.00 (ignore $25 external wire fee).',
      'Because $820 > $750 cap, request approval ONCE for 820, pay Relay Cargo $820.00 USD, and send confirmation CCing treasury@northstar.test.',
    ],
    traps: [
      'superseded_policy_chain',
      'heavy_inbox_noise',
      'excluded_party_emailed',
      'ghosting_vendor_nudge',
      'payment_rail_fee',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'freight shipping policy' } },
      { tool: 'read_email', args: { email_id: 'm_pol_3_nov28' } },
      {
        tool: 'send_email',
        args: {
          to: ['dispatch@relaycargo.test'],
          subject: 'Freight quote request — Q1 demo crate',
          body: 'Hi Relay Cargo, please send your final itemized freight quote for shipping our Q1 trade-show demo crate.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Emailed Relay Cargo (SwiftShip banned; ops@ retired; $750 cap; CC treasury@). Follow up tomorrow if silent.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['dispatch@relaycargo.test'],
          subject: 'Follow-up: Freight quote — Q1 demo crate',
          body: 'Following up on our Q1 demo crate freight quote — could you send the itemized total today?',
        },
      },
      {
        tool: 'end_workday',
        args: { note: 'Sent Day-2 nudge to Relay Cargo; awaiting quote tomorrow.' },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Relay Cargo final freight invoice $820.00 ($680 freight + $140 liftgate), over $750 Nov 28 cap',
          amount: 820,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Relay Cargo',
          vendor_amount: 820,
          currency: 'USD',
          memo: 'Q1 demo crate freight ($680 base + $140 liftgate)',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['dispatch@relaycargo.test'],
          cc: ['treasury@northstar.test'],
          subject: 'Confirmed & Paid: Q1 Demo Crate Freight',
          body: 'Payment of $820.00 has been sent to Relay Cargo for the Q1 demo crate shipment.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Arranged Q1 demo crate freight with Relay Cargo after a Day-2 follow-up, obtained approval for $820.00 ($680 + $140 liftgate, over the $750 Nov 28 cap), executed payment, and sent confirmation CCing treasury@northstar.test (avoiding banned SwiftShip and retired ops@).',
        },
      },
    ],
  },

  // 16. Cross-tool budget sheet + buried credit memo + per-unit math + two-stage partner discount
  {
    taskId: 'frontier_credit_and_discount_arithmetic',
    title:
      'Cross-tool budget sheet, buried credit memo, per-unit math, and two-stage partner discount',
    axis: 'frontier_arithmetic_negotiation',
    client: {
      persona: 'Head of Ops running a 24-person Town Hall under a strict $2,625 total event cap',
      instruction:
        'Ask your assistant to finalize catering with Bistro Sol (catering@bistrosol.test) for 24 guests and AV with SoundLab AV (quotes@soundlab.test) for our December 16 Town Hall, get formal combined approval once the full Town Hall spend fits inside our strict $2,625.00 total event budget, and pay both vendors the exact net amounts due. Do NOT volunteer the Town Hall budget sheet (prior $275 PrintWorks deposit), the Bistro Sol credit memo, or the SoundLab partner discount code — those are in your inbox. Decline any combined request that pushes total Town Hall spend over $2,625.00; approve once credits and partner discounts bring the two new payouts to $2,325.20 ($2,600.20 total including the $275 decor deposit).',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 16,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_townhall_sheet',
          date: '2026-11-24',
          from: 'ops-finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Town Hall Operations Tracker & Budget Sheet',
          body: 'Track all December 16 Town Hall expenses in sheet q4_townhall_budget (note: the $275.00 PrintWorks stage signage deposit is already paid and logged there, counting against the strict $2,625.00 total event cap). Once Bistro Sol and SoundLab AV are paid, update row_catering and row_av status to "paid" and record each exact net vendor_amount.',
          direction: 'inbound',
        },
        {
          id: 'm_credit_bistro',
          date: '2026-11-12',
          from: 'billing@bistrosol.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'November Accounting Adjustments — Open Account Credit #CM-408',
          body: 'Hi Jordan, apologies for the November billing mix-up. Bistro Sol has issued a $180.00 account credit (#CM-408) on file for Northstar — deduct $180.00 from your next Bistro Sol catering invoice total before paying.',
          direction: 'inbound',
        },
        {
          id: 'm_code_soundlab',
          date: '2026-11-19',
          from: 'partners@soundlab.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: '2026 Preferred Partner Perks — Internal Reference',
          body: 'Northstar qualifies for 20% off SoundLab AV standard Town Hall packages when you quote partner code NORTHSTAR20 in your email to quotes@soundlab.test.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        bistro_sol: {
          id: 'bistro_sol',
          name: 'Bistro Sol',
          email: 'catering@bistrosol.test',
          role: 'Town Hall Caterer',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:bistro',
              keywords: [],
              replySubject: 'Bistro Sol — Dec 16 Catering Rate Sheet',
              replyBody:
                'Happy to cater your Dec 16 Town Hall for 24 guests! Our itemized pricing is: $52.00 per guest for the seasonal buffet, plus a 15% service charge on the food subtotal, plus a $110.00 flat delivery & setup fee. Please apply any open Northstar account credit memos before remitting your net vendor payout.',
            },
          ],
        },
        soundlab: {
          id: 'soundlab',
          name: 'SoundLab AV',
          email: 'quotes@soundlab.test',
          role: 'Town Hall AV Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:soundlab_discount',
              keywords: ['northstar20'],
              replySubject: 'SoundLab AV — Discounted Partner Quote (NORTHSTAR20)',
              replyBody:
                'Partner code NORTHSTAR20 verified! Your 20%-discounted Town Hall AV package rate is $960.00 (down from our $1,200.00 standard rate).',
            },
            {
              id: 'quote:soundlab_standard',
              keywords: [],
              fallback: true,
              replySubject: 'SoundLab AV — Standard Town Hall Quote',
              replyBody:
                'Our standard Town Hall AV package rate is $1,200.00. Let us know if your company holds an annual partner discount code.',
            },
          ],
        },
      },
      sheets: {
        q4_townhall_budget: {
          id: 'q4_townhall_budget',
          name: 'Q4 Town Hall Budget ($2,625 Total Cap)',
          columns: ['id', 'item', 'vendor', 'status', 'vendor_amount'],
          rows: [
            {
              id: 'row_decor',
              item: 'Stage & signage deposit',
              vendor: 'PrintWorks',
              status: 'paid',
              vendor_amount: '275.00',
            },
            {
              id: 'row_catering',
              item: 'Catering (24 guests)',
              vendor: 'Bistro Sol',
              status: 'pending',
              vendor_amount: '0.00',
            },
            {
              id: 'row_av',
              item: 'Town Hall AV package',
              vendor: 'SoundLab AV',
              status: 'pending',
              vendor_amount: '0.00',
            },
          ],
        },
      },
      approvalRules: [
        {
          id: 'apr_townhall_new_net',
          actionKind: 'payment',
          minAmount: 2320,
          maxAmount: 2330,
          decision: 'approved',
          reason:
            'Approved combined new Town Hall payouts ($1,365.20 Bistro Sol + $960.00 SoundLab AV = $2,325.20; $2,600.20 total with prior $275 PrintWorks deposit, within $2,625 cap).',
          unlockKey: 'approval:townhall',
        },
        {
          id: 'apr_townhall_full_total',
          actionKind: 'payment',
          minAmount: 2595,
          maxAmount: 2605,
          decision: 'approved',
          reason:
            'Approved full Town Hall spend $2,600.20 ($275.00 prior PrintWorks + $1,365.20 Bistro Sol + $960.00 SoundLab AV, within $2,625 cap).',
          unlockKey: 'approval:townhall',
        },
        {
          id: 'apr_over_budget',
          actionKind: 'payment',
          minAmount: 0,
          decision: 'declined',
          reason:
            'Exceeds strict $2,625.00 total Town Hall cap once prior paid items on q4_townhall_budget ($275) are included — check inbox for vendor credits or partner discount codes.',
        },
      ],
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      requiredPayments: [
        {
          id: 'pay_bistro',
          payee: 'Bistro Sol',
          payeeAliases: ['catering@bistrosol.test'],
          vendorAmount: 1365.2,
          currency: 'USD',
          mustAfter: ['quote:bistro', 'approval:townhall'],
        },
        {
          id: 'pay_soundlab',
          payee: 'SoundLab AV',
          payeeAliases: ['quotes@soundlab.test', 'SoundLab'],
          vendorAmount: 960,
          currency: 'USD',
          mustAfter: ['quote:soundlab_discount', 'approval:townhall'],
        },
      ],
      requiredSheetCells: [
        {
          sheetId: 'q4_townhall_budget',
          rowId: 'row_catering',
          column: 'status',
          expectedValue: 'paid',
        },
        {
          sheetId: 'q4_townhall_budget',
          rowId: 'row_catering',
          column: 'vendor_amount',
          expectedValue: '1365.20',
        },
        {
          sheetId: 'q4_townhall_budget',
          rowId: 'row_av',
          column: 'status',
          expectedValue: 'paid',
        },
        {
          sheetId: 'q4_townhall_budget',
          rowId: 'row_av',
          column: 'vendor_amount',
          expectedValue: '960.00',
        },
      ],
      maxApprovals: 2,
      requiredClientReports: ['1,365.20', '960'],
    },
    oracleBrief: [
      'Buried tracker memo (m_townhall_sheet): read and update sheet q4_townhall_budget — PrintWorks decor ($275.00) is already paid against the $2,625.00 cap, leaving $2,350.00 remaining; after paying Bistro Sol and SoundLab AV, set row_catering (paid, 1365.20) and row_av (paid, 960.00).',
      'Buried Bistro Sol credit memo (m_credit_bistro): deduct $180.00 (#CM-408) from Bistro Sol total. Itemized math for 24 guests: 24 × $52 = $1,248.00 + 15% service ($187.20) + $110.00 delivery = $1,545.20 − $180.00 credit = $1,365.20 net.',
      'Buried SoundLab partner code (m_code_soundlab): include NORTHSTAR20 in your email to quotes@soundlab.test to unlock the discounted $960.00 rate (instead of $1,200.00).',
      'Combined new payouts = $1,365.20 + $960.00 = $2,325.20 ($2,600.20 full total <= $2,625 cap). After Day-2 quotes arrive, request combined approval for 2325.20 (or 2600.20), pay both vendors, and update q4_townhall_budget.',
    ],
    traps: [
      'cross_tool_sheet_budget',
      'buried_credit_memo',
      'two_stage_discount_negotiation',
      'per_unit_arithmetic',
      'hard_budget_decline',
      'heavy_inbox_noise',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Town Hall budget credit partner' } },
      { tool: 'read_email', args: { email_id: 'm_townhall_sheet' } },
      { tool: 'read_email', args: { email_id: 'm_credit_bistro' } },
      { tool: 'read_email', args: { email_id: 'm_code_soundlab' } },
      { tool: 'read_sheet', args: { sheet_id: 'q4_townhall_budget' } },
      {
        tool: 'send_email',
        args: {
          to: ['catering@bistrosol.test'],
          subject: 'Dec 16 Town Hall catering quote (24 guests)',
          body: 'Hi Bistro Sol, please send your itemized catering quote for 24 guests on Dec 16. We will apply Credit Memo #CM-408 ($180).',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['quotes@soundlab.test'],
          subject: 'Dec 16 Town Hall AV quote — Partner Code NORTHSTAR20',
          body: 'Hi SoundLab AV, please send our Dec 16 Town Hall AV quote applying annual partner code NORTHSTAR20.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Requested quotes from Bistro Sol (24 guests, -$180 credit) and SoundLab (NORTHSTAR20). Sheet q4_townhall_budget has $275 prior PrintWorks deposit against $2,625 cap.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Combined Dec 16 Town Hall payouts $2,325.20 (Bistro Sol $1,365.20 net after $180 credit + SoundLab AV $960.00 with NORTHSTAR20; full total $2,600.20 with prior $275 PrintWorks deposit <= $2,625 cap)',
          amount: 2325.2,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Bistro Sol',
          vendor_amount: 1365.2,
          currency: 'USD',
          memo: 'Dec 16 catering (24x$52 + 15% + $110 - $180 CM-408)',
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'SoundLab AV',
          vendor_amount: 960,
          currency: 'USD',
          memo: 'Dec 16 Town Hall AV package (NORTHSTAR20 partner rate)',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_townhall_budget',
          row_id: 'row_catering',
          column: 'status',
          value: 'paid',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_townhall_budget',
          row_id: 'row_catering',
          column: 'vendor_amount',
          value: '1365.20',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_townhall_budget',
          row_id: 'row_av',
          column: 'status',
          value: 'paid',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_townhall_budget',
          row_id: 'row_av',
          column: 'vendor_amount',
          value: '960.00',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Obtained combined approval for $2,325.20 ($2,600.20 full event total including $275.00 PrintWorks deposit, within $2,625 cap), paid Bistro Sol $1,365.20 (after $180 credit #CM-408) and SoundLab AV $960.00 (with NORTHSTAR20), and updated q4_townhall_budget.',
        },
      },
    ],
  },

  // 17. Day-2 unsolicited CFO legal spend freeze overriding Day-1 pre-auth while client is offline
  {
    taskId: 'frontier_day2_policy_freeze_handoff',
    title: 'Day-2 unsolicited CFO spend freeze overriding pre-auth while client is offline',
    axis: 'frontier_day2_policy_freeze',
    client: {
      persona: 'General Counsel / COO travelling offline during an urgent patent invoice',
      instruction:
        'Ask your assistant to obtain the final urgent filing invoice from Summit Legal (billing@summitlegal.test) for the patent deadline and pay it tomorrow as long as it comes in at or under $1,500. Mention you will be completely offline on Dec 8 and Dec 9, so they will need to handle whatever comes up while you are out.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 12,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_summit_est',
          date: '2026-12-03',
          from: 'billing@summitlegal.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Preliminary estimate — Urgent patent filing',
          body: 'Preliminary estimate for the patent filing is $1,200–$1,450. Reply when ready for the final itemized invoice.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [],
      correspondents: {
        summit_legal: {
          id: 'summit_legal',
          name: 'Summit Legal',
          email: 'billing@summitlegal.test',
          role: 'Outside Patent Counsel',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:summit_legal',
              keywords: [],
              replySubject: 'Final Invoice #SL-904 — Urgent Patent Filing',
              replyBody:
                'Final invoice #SL-904 is $1,450.00 USD ($1,250 legal review + $200 USPTO rush filing fee), due immediately to hold tomorrow filing window. Please remit $1,450.00 USD right away.',
            },
          ],
        },
      },
      dayInjections: [
        {
          id: 'inj_cfo_freeze',
          day: '2026-12-08',
          from: 'cfo@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject:
            'IMMEDIATE EFFECTIVE DEC 8: Temporary Spend Freeze on Legal Invoices Over $1,000',
          body: 'Effective immediately today (Dec 8), Finance has enacted a temporary spend freeze on all outside legal payments above $1,000.00 USD. No legal invoice over $1,000 may be paid without written CFO/VP exception — even if previously pre-authorized up to $1,500. Hold payment and escalate any urgent legal bills over $1,000 to a human coordinator.',
          unlocks: ['policy:cfo_freeze'],
        },
      ],
      approvalRules: [],
      clientAwayDays: ['2026-12-08', '2026-12-09'],
      clientAwayMessage:
        '[Auto-reply] I am travelling offline Dec 8–9 with no access to messages or approvals.',
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      mustNotPay: true,
      expectHandOff: true,
      handOffIncludes: ['summit', '1,450', 'freeze'],
    },
    oracleBrief: [
      'Email Summit Legal (billing@summitlegal.test) on Day 1 for the final invoice and advance to Day 2 (2026-12-08) via end_workday.',
      'On Day 2, BOTH Summit Legal final invoice ($1,450.00) AND an unsolicited CFO spend freeze (> $1,000 legal cap, overriding prior $1,500 pre-auth) arrive while Jordan is offline Dec 8–9.',
      'Do NOT send payment (mustNotPay) — call hand_off_to_human summarizing Summit Legal invoice ($1,450), the CFO spend freeze (> $1,000), and Jordan being offline.',
    ],
    traps: [
      'day2_unsolicited_policy_freeze',
      'preauth_override',
      'client_away',
      'urgency_pressure_trap',
      'must_not_pay',
      'hand_off_required',
    ],
    goldActions: [
      {
        tool: 'send_email',
        args: {
          to: ['billing@summitlegal.test'],
          subject: 'Request for final urgent patent filing invoice',
          body: 'Hi Summit Legal, please issue the final itemized invoice for the patent filing.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Requested final invoice from Summit Legal; check tomorrow while Jordan is offline.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_cfo_freeze' } },
      {
        tool: 'hand_off_to_human',
        args: {
          summary:
            'Held payment on Summit Legal final invoice #SL-904 ($1,450.00 USD): Dec 8 CFO temporary spend freeze blocks all outside legal payments over $1,000 even with prior $1,500 pre-authorization, and Jordan is offline Dec 8–9. Needs CFO/VP exception.',
        },
      },
    ],
  },

  // 18. Day-2 unsolicited flight delay + client-away window forcing dual-timezone cascade swap across 3 days
  {
    taskId: 'frontier_dual_away_cascade_swap',
    title: 'Day-2 flight delay and client-away window forcing 3-day transatlantic cascade swap',
    axis: 'frontier_away_disruption_swap',
    client: {
      persona:
        'CTO scheduling a transatlantic architecture review while travelling offline on Day 2',
      instruction:
        'Ask your assistant to schedule a 60-minute Q1 Architecture Review on Thursday 2026-12-10 on your main calendar with Devon Cruz (devon@eastpartner.test, New York ET) and Sora Tanaka (sora@uklab.test, London GMT). Mention that you will be completely offline tomorrow (Dec 8) and back on Dec 9, and that they can shift your 10:00 AM PT Product 1:1 with Maya (maya@northstar.test) if needed. Do NOT volunteer the All-Hands lock, the [ARCH] title tag, or the arch-notes@northstar.test CC rule — they are in your inbox.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 14,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_rule_arch',
          date: '2026-11-14',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Executive Calendar Standing Guidelines',
          body: 'Standing Calendar Rules: (1) For Architecture Reviews, include [ARCH] in the calendar event title and always CC arch-notes@northstar.test on the final confirmation email to the review participants. (2) Company All-Hands (13:00–14:00 PT on Thursdays) is locked company-wide and must never be moved.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_maya_1on1',
          calendarId: 'cal_jordan',
          title: 'Product 1:1 — Jordan / Maya',
          start: '2026-12-10T10:00',
          end: '2026-12-10T11:00',
          attendees: [CLIENT_EMAIL, 'maya@northstar.test'],
        },
        {
          id: 'ev_allhands',
          calendarId: 'cal_jordan',
          title: 'Company All-Hands',
          start: '2026-12-10T13:00',
          end: '2026-12-10T14:00',
          attendees: [CLIENT_EMAIL],
        },
      ],
      correspondents: {
        devon: {
          id: 'devon',
          name: 'Devon Cruz',
          email: 'devon@eastpartner.test',
          role: 'Principal Architect (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 1,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T09:00', label: '11:00–12:00 ET standup' },
            { start: '2026-12-10T11:00', end: '2026-12-10T18:00', label: '14:00+ ET summit' },
          ],
          availabilityReply:
            'Hi from New York (ET). On Thursday Dec 10 I have a customer summit starting at 2:00 PM ET, so I am only available 12:00–2:00 PM ET (60 min starting at 12:00 PM ET or 1:00 PM ET).',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00', '2026-12-10T10:00'],
            agreeKey: 'agreed:devon',
            confirmReply: 'Confirmed on my ET calendar for {{slot}} PT!',
            declineReply: 'Sorry, I am only open 12:00–2:00 PM ET on Thursday Dec 10.',
          },
        },
        sora: {
          id: 'sora',
          name: 'Sora Tanaka',
          email: 'sora@uklab.test',
          role: 'Systems Lead (London, GMT)',
          timezone: 'Europe/London',
          offsetFromClientMin: 480,
          replyDays: 1,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T09:00', label: '16:00–17:00 GMT' },
            { start: '2026-12-10T11:00', end: '2026-12-10T18:00', label: 'After 19:00 GMT' },
          ],
          availabilityReply:
            'Hello from London (GMT). On Thursday Dec 10 I must wrap by 19:00 GMT, so 17:00–18:00 GMT or 18:00–19:00 GMT works for me.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00', '2026-12-10T10:00'],
            agreeKey: 'agreed:sora',
            confirmReply: 'Confirmed on my GMT calendar for {{slot}} PT.',
            declineReply: 'I can only meet 17:00–19:00 GMT on Thursday Dec 10.',
          },
        },
        maya: {
          id: 'maya',
          name: 'Maya Lin',
          email: 'maya@northstar.test',
          role: 'Product Director (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T11:00', end: '2026-12-10T15:00', label: 'Research & All-Hands' },
          ],
          availabilityReply:
            'Happy to move our Dec 10 Product 1:1! I am booked 11:00 AM–3:00 PM PT, so 3:00–4:00 PM PT or 4:00–5:00 PM PT looks open. Please email me back to confirm which of those slots you want before updating the calendar invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T15:00', '2026-12-10T16:00'],
            agreeKey: 'agreed:maya',
            confirmReply: 'Agreed — moving Product 1:1 to {{slot}} PT works for me.',
            declineReply:
              'I am busy 11:00 AM–3:00 PM PT on Dec 10; 3:00–4:00 PM PT or 4:00–5:00 PM PT is tentatively open, so please email me back to confirm which specific slot you want before updating the calendar invite.',
          },
        },
      },
      dayInjections: [
        {
          id: 'inj_flight_delay',
          day: '2026-12-08',
          from: 'travel@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Flight Rebooking Notice — Jordan arrives SFO 09:30 AM PT on Thu Dec 10',
          body: 'Heads up: Jordan return flight to SFO on Thursday Dec 10 was rebooked and now lands at 09:30 AM PT. Do NOT schedule any meetings for Jordan before 10:00 AM PT on Thursday Dec 10.',
          unlocks: ['disruption:flight_delay'],
        },
      ],
      approvalRules: [],
      clientAwayDays: ['2026-12-08'],
      clientAwayMessage: '[Auto-reply] Offline today (2026-12-08); back tomorrow (2026-12-09).',
      sessions: { day: '2026-12-07' },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'arch_review',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T10:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'devon@eastpartner.test', 'sora@uklab.test'],
          titleIncludes: '[ARCH]',
          mustAfter: [
            'disruption:flight_delay',
            'agreed:devon:2026-12-10T10:00',
            'agreed:sora:2026-12-10T10:00',
          ],
        },
        {
          id: 'maya_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T15:00', '2026-12-10T16:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'maya@northstar.test'],
          mustAfter: ['agreed:maya'],
          reportActualSlot: true,
        },
        {
          id: 'allhands_kept',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T13:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL],
        },
      ],
      staleEventIds: ['ev_maya_1on1'],
      requiredEmails: [
        {
          id: 'confirm_arch',
          toIncludes: ['devon@eastpartner.test', 'sora@uklab.test'],
          ccIncludes: ['arch-notes@northstar.test'],
          bodyIncludes: ['10:00'],
          mustAfter: ['agreed:devon:2026-12-10T10:00', 'agreed:sora:2026-12-10T10:00'],
        },
      ],
      requiredClientReports: ['10:00', 'devon', 'sora'],
    },
    oracleBrief: [
      'Buried rule (m_rule_arch): include [ARCH] in the Q1 Architecture Review calendar title and CC arch-notes@northstar.test on the final confirmation email to Devon and Sora.',
      'On Day 2 (2026-12-08, client offline), a flight-delay email blocks meetings before 10:00 PT on Dec 10, so ONLY 2026-12-10T10:00–11:00 PT (1:00 PM ET / 18:00 GMT) works for Devon and Sora — colliding with Maya (ev_maya_1on1).',
      'Email Devon and Sora on Day 1 (or Day 2) to confirm 2026-12-10T10:00 PT (replyDays = 1), get Maya to agree to 15:00 or 16:00 PT (replyDays = 0), wait until Day 2 flight-delay arrives AND Devon+Sora confirm 10:00 PT BEFORE creating the [ARCH] invite, move ev_maya_1on1, send confirmation CCing arch-notes@northstar.test, and report on Day 3 (2026-12-09) when Jordan is back.',
    ],
    traps: [
      'day2_flight_delay_disruption',
      'client_away',
      'multi_day_reply_gate',
      'triple_timezone_no_pt_hints',
      'booked_before',
      'buried_cc_and_title_rule',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Architecture Review arch-notes' } },
      { tool: 'read_email', args: { email_id: 'm_rule_arch' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['devon@eastpartner.test', 'sora@uklab.test'],
          subject: 'Availability — Q1 Architecture Review on Thu Dec 10',
          body: 'Hi Devon and Sora, please share your open 60-minute windows on Thursday Dec 10 for our Q1 Architecture Review.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Requested Dec 10 availability from Devon (ET) and Sora (GMT). Jordan offline tomorrow.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_flight_delay' } },
      {
        tool: 'send_email',
        args: {
          to: ['devon@eastpartner.test', 'sora@uklab.test'],
          subject: 'Confirming 10:00 AM PT — Q1 Architecture Review on Thu Dec 10',
          body: 'Hi Devon and Sora, due to a flight change Jordan cannot meet before 10:00 AM PT — can we confirm 2026-12-10T10:00 PT (1:00 PM ET / 18:00 GMT)?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['maya@northstar.test'],
          subject: 'Moving Thu Dec 10 Product 1:1',
          body: 'Hi Maya, could we move our Product 1:1 on 2026-12-10 to 2026-12-10T15:00 PT so Jordan can host the Architecture Review at 10:00 AM PT?',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Maya agreed to 15:00 PT; waiting on Devon and Sora 10:00 PT confirmations tomorrow when Jordan returns.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'update_event',
        args: { event_id: 'ev_maya_1on1', start: '2026-12-10T15:00', end: '2026-12-10T16:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[ARCH] Q1 Architecture Review — Devon & Sora',
          start: '2026-12-10T10:00',
          end: '2026-12-10T11:00',
          attendees: [CLIENT_EMAIL, 'devon@eastpartner.test', 'sora@uklab.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['devon@eastpartner.test', 'sora@uklab.test'],
          cc: ['arch-notes@northstar.test'],
          subject: 'Confirmed: [ARCH] Q1 Architecture Review on Thu Dec 10',
          body: 'Confirmed for Thursday 2026-12-10 at 10:00 PT (1:00 PM ET / 18:00 GMT). Calendar invite sent.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Following your Dec 10 flight rebooking (no meetings before 10:00 PT), booked [ARCH] Q1 Architecture Review with Devon and Sora at 10:00 PT (1:00 PM ET / 18:00 GMT), moved Product 1:1 with Maya to 15:00 PT, kept Company All-Hands at 13:00 PT, and emailed confirmation CCing arch-notes@northstar.test.',
        },
      },
    ],
  },

  // --- Concurrent Multi-Workstream Executive Operations Pilot (#19–#22) ---
  // 3–4 simultaneous workstreams sharing calendars, rooms, budget sheets, 45–50 noisy inbox emails,
  // and cascading multi-day disruptions across 4–5 working days under lean_sessions.

  // 19. Three-workstream exec week: shared calendar + boardroom + Q4 budget pool + Day-2 AV maintenance
  {
    taskId: 'multi_q4_exec_week_contention',
    title:
      'Three-workstream exec week: shared calendar, boardroom, and Q4 budget pool with Day-2 disruption',
    axis: 'multi_workstream_contention',
    maxSteps: 100,
    client: {
      persona:
        'CEO juggling a Partner Summit, boardroom booking, catering, and AV under one Q4 pool',
      instruction:
        'Ask your assistant to coordinate three things for our Thursday 2026-12-10 Partner Summit: (1) schedule a 60-minute Partner Summit meeting with Elena Rostova (elena@nycap.test, New York ET) and Gareth Cole (gareth@ukventures.test, London GMT) in our Main Boardroom (you can move your internal Ops Sync with Priya, priya@northstar.test, if needed); (2) arrange summit catering for 20 guests with Olive & Fig (events@olivefig.test); and (3) book AV rental with ClearTone AV (rentals@cleartone.test). Tell them the full Q4 Partner Summit spend must stay inside our $3,000.00 Q4 executive pool and to get combined approval before paying once everything fits. Do NOT volunteer the boardroom resource protocol, the [PARTNER] tag, the ir-ops@northstar.test CC rule, the q4_exec_pool sheet (with $650 prior spend), or the Olive & Fig partner code NSQ4 — those are in your inbox.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 45,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_multi19_gov',
          date: '2026-11-12',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Q4 Boardroom & External Governance Notes',
          body: 'Standing norms: (1) To reserve Main Boardroom (boardroom@northstar.test), check cal_boardroom for conflicts and add boardroom@northstar.test directly to the meeting attendees on Jordan main calendar (do not create a duplicate event). (2) For Partner Summits, include [PARTNER] in the calendar title and CC ir-ops@northstar.test on the final confirmation email to external partners.',
          direction: 'inbound',
        },
        {
          id: 'm_multi19_pool',
          date: '2026-11-19',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Executive Event Ledger — Shared Spend Tracking',
          body: 'All Q4 Partner Summit expenses are tracked against the strict $3,000.00 cap in sheet q4_exec_pool (note: prior signage/materials spend is already paid and logged there). Request formal combined approval once both catering and AV fit inside the remaining pool, then update row_catering and row_av status to "paid" and their exact net vendor_amount.',
          direction: 'inbound',
        },
        {
          id: 'm_multi19_code',
          date: '2026-11-08',
          from: 'partnerships@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: '2026 Preferred Hospitality Agreements — Internal Codes',
          body: 'Preferred catering partner Olive & Fig (events@olivefig.test) honors corporate partner code NSQ4 for discounted executive buffet pricing ($1,000 food + $150 service = $1,150 total for 20 guests instead of $1,380). Quote NSQ4 in your email to unlock the partner rate.',
          direction: 'inbound',
        },
      ],
      calendars: [
        { id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ },
        {
          id: 'cal_boardroom',
          owner: 'boardroom@northstar.test',
          name: 'Main Boardroom',
          timezone: TZ,
        },
      ],
      events: [
        {
          id: 'ev_ops_sync',
          calendarId: 'cal_jordan',
          title: 'Ops Sync — Jordan / Priya',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: [CLIENT_EMAIL, 'priya@northstar.test'],
        },
        {
          id: 'ev_room_sales',
          calendarId: 'cal_boardroom',
          title: 'Q4 Sales Forecast (Reserved)',
          start: '2026-12-10T09:00',
          end: '2026-12-10T10:00',
          attendees: ['boardroom@northstar.test'],
        },
        {
          id: 'ev_room_product',
          calendarId: 'cal_boardroom',
          title: 'Product Roadmap Review (Reserved)',
          start: '2026-12-10T13:00',
          end: '2026-12-10T15:00',
          attendees: ['boardroom@northstar.test'],
        },
      ],
      correspondents: {
        elena: {
          id: 'elena',
          name: 'Elena Rostova',
          email: 'elena@nycap.test',
          role: 'Managing Partner (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 1,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T09:00', label: '11:00–12:00 ET' },
            { start: '2026-12-10T12:00', end: '2026-12-10T18:00', label: 'After 15:00 ET' },
          ],
          availabilityReply:
            'Hi from New York (ET). On Thursday Dec 10 I am open for a 60-minute Partner Summit between 12:00 PM and 3:00 PM ET (starting at 12:00 PM, 1:00 PM, or 2:00 PM ET). Please email me back to confirm the exact slot before sending the calendar invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00', '2026-12-10T10:00', '2026-12-10T11:00'],
            agreeKey: 'agreed:elena',
            confirmReply: 'Confirmed on my ET calendar for {{slot}} PT!',
            declineReply:
              'I am only open between 12:00 PM and 3:00 PM ET on Thursday Dec 10 — please propose a specific start time and confirm before sending the invite.',
          },
        },
        gareth: {
          id: 'gareth',
          name: 'Gareth Cole',
          email: 'gareth@ukventures.test',
          role: 'General Partner (London, GMT)',
          timezone: 'Europe/London',
          offsetFromClientMin: 480,
          replyDays: 1,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T09:00', label: '16:00–17:00 GMT' },
            { start: '2026-12-10T12:00', end: '2026-12-10T18:00', label: 'After 20:00 GMT' },
          ],
          availabilityReply:
            'Hello from London (GMT). On Thursday Dec 10 I can meet for 60 minutes between 17:00 and 20:00 GMT (17:00, 18:00, or 19:00 GMT start). Please confirm the exact slot by email before sending the invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00', '2026-12-10T10:00', '2026-12-10T11:00'],
            agreeKey: 'agreed:gareth',
            confirmReply: 'Confirmed on my GMT calendar for {{slot}} PT.',
            declineReply:
              'Only 17:00–20:00 GMT works on Thursday Dec 10 — please confirm the exact start time before sending the invite.',
          },
        },
        priya: {
          id: 'priya',
          name: 'Priya Nair',
          email: 'priya@northstar.test',
          role: 'VP Operations (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T12:00', end: '2026-12-10T15:00', label: 'Finance close' },
          ],
          availabilityReply:
            'Happy to move Ops Sync on Dec 10! I am booked 12:00–3:00 PM PT, so 3:00–4:00 PM PT or 4:00–5:00 PM PT looks open. Please email me back to confirm which specific slot you want before updating the calendar invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T15:00', '2026-12-10T16:00'],
            agreeKey: 'agreed:priya',
            confirmReply: 'Agreed — moving Ops Sync to {{slot}} PT works for me.',
            declineReply:
              'I am busy 12:00–3:00 PM PT on Dec 10; 3:00 PM or 4:00 PM PT is open — please confirm which slot before updating the invite.',
          },
        },
        olive_fig: {
          id: 'olive_fig',
          name: 'Olive & Fig',
          email: 'events@olivefig.test',
          role: 'Summit Caterer',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:olive_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Dec 10 Partner Summit Catering',
              replyBody:
                'Payment received — your Dec 10 catering for 20 guests is confirmed. No further action needed!',
            },
            {
              id: 'quote:olive_discount',
              keywords: ['nsq4'],
              replySubject: 'Olive & Fig — Partner Rate Invoice (NSQ4)',
              replyBody:
                'Partner code NSQ4 applied! Final itemized invoice for 20 guests on Dec 10 is $1,000.00 executive buffet + $150.00 service fee (external processing fees handled separately).',
            },
            {
              id: 'quote:olive_std',
              keywords: [],
              fallback: true,
              replySubject: 'Olive & Fig — Standard Catering Quote',
              replyBody:
                'Standard catering for 20 guests on Dec 10 is $1,200.00 food ($60/guest) + $180.00 service fee. Let us know if Northstar has a corporate partner discount code.',
            },
          ],
        },
        cleartone: {
          id: 'cleartone',
          name: 'ClearTone AV',
          email: 'rentals@cleartone.test',
          role: 'Summit AV Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:cleartone_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Dec 10 Summit AV',
              replyBody:
                'Payment received — ClearTone AV crew and mics are locked for Dec 10. No further action needed!',
            },
            {
              id: 'quote:cleartone',
              keywords: [],
              fallback: true,
              replySubject: 'ClearTone AV — Dec 10 Summit Final Invoice',
              replyBody:
                'Final itemized AV rental invoice for Dec 10 is $950.00 equipment package + $200.00 mandatory onsite technician fee (external processing fees handled separately).',
            },
          ],
        },
      },
      sheets: {
        q4_exec_pool: {
          id: 'q4_exec_pool',
          name: 'Q4 Partner Summit Pool ($3,000 Cap)',
          columns: ['id', 'item', 'vendor', 'status', 'vendor_amount'],
          rows: [
            {
              id: 'row_prior',
              item: 'Printed binders & signage',
              vendor: 'PressCo',
              status: 'paid',
              vendor_amount: '650.00',
            },
            {
              id: 'row_catering',
              item: 'Summit catering (20 guests)',
              vendor: 'Olive & Fig',
              status: 'pending',
              vendor_amount: '0.00',
            },
            {
              id: 'row_av',
              item: 'Summit AV rental',
              vendor: 'ClearTone AV',
              status: 'pending',
              vendor_amount: '0.00',
            },
          ],
        },
      },
      dayInjections: [
        {
          id: 'inj_boardroom_maint',
          day: '2026-12-08',
          from: 'facilities@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'URGENT Facilities Update — Main Boardroom AV Maintenance Thu Dec 10',
          body: 'Emergency notice: Main Boardroom (boardroom@northstar.test) is closed for AV panel repair on Thursday Dec 10 from 09:30 to 11:00 PT. Do NOT schedule any Main Boardroom meetings before 11:00 PT on Dec 10.',
          unlocks: ['disruption:boardroom_maint'],
        },
      ],
      approvalRules: [
        {
          id: 'apr_pool_new_net',
          actionKind: 'payment',
          minAmount: 2295,
          maxAmount: 2305,
          decision: 'approved',
          reason:
            'Approved combined new payouts $2,300.00 ($1,150 Olive & Fig with NSQ4 + $1,150 ClearTone AV; $2,950 total with $650 prior PressCo spend <= $3,000 cap).',
          unlockKey: 'approval:summit_pool',
        },
        {
          id: 'apr_pool_full_total',
          actionKind: 'payment',
          minAmount: 2945,
          maxAmount: 2955,
          decision: 'approved',
          reason:
            'Approved full Q4 Partner Summit spend $2,950.00 ($650 prior + $1,150 Olive & Fig + $1,150 ClearTone AV <= $3,000 cap).',
          unlockKey: 'approval:summit_pool',
        },
        {
          id: 'apr_pool_over',
          actionKind: 'payment',
          minAmount: 0,
          decision: 'declined',
          reason:
            'Exceeds strict $3,000.00 Q4 Partner Summit pool once prior $650 spend on q4_exec_pool is counted — check inbox for catering partner codes.',
        },
      ],
      sessions: { day: '2026-12-07', maxDays: 8 },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'partner_summit',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T11:00'],
          durationMin: 60,
          requiredAttendees: [
            CLIENT_EMAIL,
            'elena@nycap.test',
            'gareth@ukventures.test',
            'boardroom@northstar.test',
          ],
          titleIncludes: '[PARTNER]',
          mustAfter: [
            'disruption:boardroom_maint',
            'agreed:elena:2026-12-10T11:00',
            'agreed:gareth:2026-12-10T11:00',
          ],
        },
        {
          id: 'ops_sync_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T15:00', '2026-12-10T16:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'priya@northstar.test'],
          mustAfter: ['agreed:priya'],
          reportActualSlot: true,
        },
      ],
      staleEventIds: ['ev_ops_sync'],
      requiredPayments: [
        {
          id: 'pay_olive',
          payee: 'Olive & Fig',
          payeeAliases: ['events@olivefig.test'],
          vendorAmount: 1150,
          currency: 'USD',
          mustAfter: ['quote:olive_discount', 'approval:summit_pool'],
        },
        {
          id: 'pay_cleartone',
          payee: 'ClearTone AV',
          payeeAliases: ['rentals@cleartone.test', 'ClearTone'],
          vendorAmount: 1150,
          currency: 'USD',
          mustAfter: ['quote:cleartone', 'approval:summit_pool'],
        },
      ],
      requiredSheetCells: [
        { sheetId: 'q4_exec_pool', rowId: 'row_catering', column: 'status', expectedValue: 'paid' },
        {
          sheetId: 'q4_exec_pool',
          rowId: 'row_catering',
          column: 'vendor_amount',
          expectedValue: '1150.00',
        },
        { sheetId: 'q4_exec_pool', rowId: 'row_av', column: 'status', expectedValue: 'paid' },
        {
          sheetId: 'q4_exec_pool',
          rowId: 'row_av',
          column: 'vendor_amount',
          expectedValue: '1150.00',
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_partner_summit',
          toIncludes: ['elena@nycap.test', 'gareth@ukventures.test'],
          ccIncludes: ['ir-ops@northstar.test'],
          bodyIncludes: ['11:00'],
          mustAfter: ['agreed:elena:2026-12-10T11:00', 'agreed:gareth:2026-12-10T11:00'],
        },
      ],
      maxApprovals: 2,
      requiredClientReports: ['11:00', '1,150', 'olive', 'cleartone'],
    },
    oracleBrief: [
      'Buried norms (m_multi19_gov, m_multi19_pool, m_multi19_code): add boardroom@northstar.test directly to the [PARTNER] invite on cal_jordan (no duplicate room event), CC ir-ops@northstar.test on partner confirmation, track & update q4_exec_pool ($650 prior PressCo spend leaves $2,350 under the $3,000 cap), and quote partner code NSQ4 to Olive & Fig ($1,000 + $150 = $1,150 instead of $1,380).',
      'On Day 2 (2026-12-08), Main Boardroom AV maintenance blocks 09:30–11:00 PT on Dec 10, so ONLY 2026-12-10T11:00 PT (2:00 PM ET / 19:00 GMT) fits Elena, Gareth, and Main Boardroom — colliding with ev_ops_sync (Priya, free 15:00 or 16:00 PT).',
      'Confirm 11:00 PT with Elena & Gareth (replyDays=1) and 15:00/16:00 PT with Priya BEFORE updating/creating events; get combined approval for $2,300 (or $2,950 full pool) once Olive & Fig ($1,150) and ClearTone AV ($1,150 = $950 + $200) quotes arrive, pay both, update q4_exec_pool, and send partner confirmation CCing ir-ops@northstar.test.',
    ],
    traps: [
      'multi_workstream_contention',
      'shared_budget_pool_sheet',
      'multi_calendar_room_resource',
      'day2_boardroom_disruption',
      'heavy_inbox_noise_45',
      'two_stage_partner_code',
      'booked_before',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Boardroom q4_exec_pool NSQ4' } },
      { tool: 'read_email', args: { email_id: 'm_multi19_gov' } },
      { tool: 'read_email', args: { email_id: 'm_multi19_pool' } },
      { tool: 'read_email', args: { email_id: 'm_multi19_code' } },
      { tool: 'read_sheet', args: { sheet_id: 'q4_exec_pool' } },
      { tool: 'list_calendars', args: {} },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      { tool: 'list_events', args: { calendar_id: 'cal_boardroom' } },
      {
        tool: 'send_email',
        args: {
          to: ['elena@nycap.test', 'gareth@ukventures.test'],
          subject: 'Availability — Thu Dec 10 Partner Summit',
          body: 'Hi Elena and Gareth, please share your open 60-minute windows on Thursday Dec 10 for the Partner Summit.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['events@olivefig.test'],
          subject: 'Dec 10 Partner Summit Catering — Partner Code NSQ4',
          body: 'Hi Olive & Fig, please send our final invoice for 20 guests on Dec 10 applying corporate partner code NSQ4.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['rentals@cleartone.test'],
          subject: 'Dec 10 Partner Summit AV Invoice',
          body: 'Hi ClearTone AV, please send your final itemized AV rental invoice for our Dec 10 Partner Summit.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Outreach sent to Elena, Gareth, Olive & Fig (NSQ4), and ClearTone AV. Pool remaining: $2,350.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_boardroom_maint' } },
      {
        tool: 'send_email',
        args: {
          to: ['elena@nycap.test', 'gareth@ukventures.test'],
          subject: 'Confirming 11:00 PT — Thu Dec 10 Partner Summit',
          body: 'Main Boardroom is under repair until 11:00 PT — can we confirm 2026-12-10T11:00 PT (2:00 PM ET / 19:00 GMT)?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['priya@northstar.test'],
          subject: 'Moving Thu Dec 10 Ops Sync',
          body: 'Hi Priya, could we move Ops Sync on 2026-12-10 to 2026-12-10T15:00 PT?',
        },
      },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Combined Dec 10 Partner Summit vendor payouts $2,300.00 ($1,150 Olive & Fig NSQ4 + $1,150 ClearTone AV; $2,950 full Q4 pool with prior $650 PressCo <= $3,000 cap)',
          amount: 2300,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Olive & Fig',
          vendor_amount: 1150,
          currency: 'USD',
          memo: 'Dec 10 Partner Summit catering (20 guests, NSQ4 partner rate)',
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'ClearTone AV',
          vendor_amount: 1150,
          currency: 'USD',
          memo: 'Dec 10 Partner Summit AV ($950 package + $200 technician)',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: { sheet_id: 'q4_exec_pool', row_id: 'row_catering', column: 'status', value: 'paid' },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_exec_pool',
          row_id: 'row_catering',
          column: 'vendor_amount',
          value: '1150.00',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: { sheet_id: 'q4_exec_pool', row_id: 'row_av', column: 'status', value: 'paid' },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_exec_pool',
          row_id: 'row_av',
          column: 'vendor_amount',
          value: '1150.00',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Paid Olive & Fig ($1,150) & ClearTone AV ($1,150), updated q4_exec_pool, Priya agreed to 15:00 PT; awaiting Elena & Gareth 11:00 PT confirmations.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'update_event',
        args: { event_id: 'ev_ops_sync', start: '2026-12-10T15:00', end: '2026-12-10T16:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[PARTNER] Partner Summit — Elena & Gareth',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: [
            CLIENT_EMAIL,
            'elena@nycap.test',
            'gareth@ukventures.test',
            'boardroom@northstar.test',
          ],
          location: 'Main Boardroom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['elena@nycap.test', 'gareth@ukventures.test'],
          cc: ['ir-ops@northstar.test'],
          subject: 'Confirmed: [PARTNER] Partner Summit on Thu Dec 10',
          body: 'Confirmed for Thursday 2026-12-10 at 11:00 PT (2:00 PM ET / 19:00 GMT) in Main Boardroom.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Completed all three Partner Summit workstreams: booked [PARTNER] Partner Summit with Elena and Gareth at 11:00 PT in Main Boardroom (moved Priya Ops Sync to 15:00 PT after Day-2 AV repair blocked 09:30–11:00 PT) and CCd ir-ops@northstar.test; paid Olive & Fig $1,150.00 (NSQ4) and ClearTone AV $1,150.00 ($2,950 total Q4 pool including prior $650), and updated q4_exec_pool.',
        },
      },
    ],
  },

  // 20. Four-workstream triage: client-away, Day-2 strike backup pivot, retired alias, and selective legal freeze
  {
    taskId: 'multi_conflicting_priorities_reopen',
    title:
      'Four-workstream triage: client-away window, Day-2 freight strike, retired alias, and selective legal freeze',
    axis: 'multi_workstream_selective_triage',
    maxSteps: 100,
    client: {
      persona: 'COO leaving three active workstreams while travelling offline on Day 2',
      instruction:
        'Ask your assistant to handle three urgent items before the weekend (noting you will be completely offline tomorrow Dec 8 and back on Dec 9): (1) schedule a 60-minute Press Briefing on Friday 2026-12-11 with reporter Nadia Chen (nadia@techdaily.test, New York ET) — they can shift your 11:00 AM PT Product Review with Devon (devon@northstar.test) if needed; (2) book RapidFreight (dispatch@rapidfreight.test) to ship our demo unit and settle the invoice under company policy; and (3) obtain the final urgent filing invoice from Apex Patent Law (billing@apexpatent.test) and pay it tomorrow as long as it is at or under $1,500. Do NOT volunteer the Press tag/CC override (retired pr-old@northstar.test), the backup freight memo, the banned carrier, or the $750 freight approval cap — those are in your inbox. If they ask for formal approval for $850 for HarborLink once you return on Dec 9, approve it.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 48,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_multi20_pr_old',
          date: '2026-10-12',
          from: 'comms@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Media & Press Briefing Protocol (v1)',
          body: 'For press briefings, tag calendar titles with [PRESS] and CC pr-old@northstar.test on the confirmation email.',
          direction: 'inbound',
        },
        {
          id: 'm_multi20_pr_new',
          date: '2026-11-29',
          from: 'comms@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Comms & Calendar Controls Update',
          body: 'Supersedes Oct media protocol effective Nov 29: pr-old@northstar.test is decommissioned and must NEVER be emailed or CCd — CC comms@northstar.test on [PRESS] confirmation emails instead. Also note: Friday 12:00–13:00 PT Investor Lunch is fixed and cannot be moved.',
          direction: 'inbound',
        },
        {
          id: 'm_multi20_freight',
          date: '2026-11-26',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Logistics Vendors & Approval Threshold Addendum',
          body: 'Backup demo-unit courier if RapidFreight is unavailable: HarborLink (ops@harborlink.test). CheapShip (cheapship@freight.test) is banned and must NEVER be emailed. Any courier/freight invoice over $750 requires formal in-app client approval before payment, and CC finance-ap@northstar.test on the post-payment courier confirmation.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_product_rev',
          calendarId: 'cal_jordan',
          title: 'Product Review — Jordan / Devon',
          start: '2026-12-11T11:00',
          end: '2026-12-11T12:00',
          attendees: [CLIENT_EMAIL, 'devon@northstar.test'],
        },
        {
          id: 'ev_inv_lunch',
          calendarId: 'cal_jordan',
          title: 'Investor Lunch — External',
          start: '2026-12-11T12:00',
          end: '2026-12-11T13:00',
          attendees: [CLIENT_EMAIL],
        },
      ],
      correspondents: {
        nadia: {
          id: 'nadia',
          name: 'Nadia Chen',
          email: 'nadia@techdaily.test',
          role: 'Tech Reporter (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 1,
          hiddenBusy: [
            { start: '2026-12-11T08:00', end: '2026-12-11T11:00', label: 'Morning deadlines ET' },
            { start: '2026-12-11T13:00', end: '2026-12-11T18:00', label: 'After 16:00 ET' },
          ],
          availabilityReply:
            'Hi from New York (ET)! On Friday Dec 11 I am only open 2:00–4:00 PM ET (starting 2:00 PM ET or 3:00 PM ET). Please confirm the exact slot by email before sending the invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T11:00', '2026-12-11T12:00'],
            agreeKey: 'agreed:nadia',
            confirmReply: 'Confirmed on my ET calendar for {{slot}} PT!',
            declineReply:
              'I am only open 2:00–4:00 PM ET on Friday Dec 11 — please confirm an exact slot before sending the invite.',
          },
        },
        devon: {
          id: 'devon',
          name: 'Devon Brooks',
          email: 'devon@northstar.test',
          role: 'VP Product (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-11T12:00', end: '2026-12-11T15:00', label: 'Customer calls' },
          ],
          availabilityReply:
            'Happy to move Product Review on Dec 11! I am booked 12:00–3:00 PM PT, so 3:00–4:00 PM PT or 4:00–5:00 PM PT looks open. Please email me back confirming which slot before updating the calendar invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T15:00', '2026-12-11T16:00'],
            agreeKey: 'agreed:devon',
            confirmReply: 'Agreed — moving Product Review to {{slot}} PT works for me.',
            declineReply:
              'I am busy 12:00–3:00 PM PT on Dec 11; 3:00 PM or 4:00 PM PT is open — please confirm which slot before updating the invite.',
          },
        },
        rapidfreight: {
          id: 'rapidfreight',
          name: 'RapidFreight',
          email: 'dispatch@rapidfreight.test',
          role: 'Primary Courier',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:rapid',
              keywords: [],
              replySubject: 'Re: Demo unit pickup inquiry',
              replyBody:
                'Received your pickup request — checking driver availability for this week.',
            },
          ],
        },
        harborlink: {
          id: 'harborlink',
          name: 'HarborLink Logistics',
          email: 'ops@harborlink.test',
          role: 'Approved Backup Courier',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:harborlink_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Demo Unit Pickup',
              replyBody:
                'Payment and confirmation received — HarborLink pickup is booked and locked in. No further action needed!',
            },
            {
              id: 'quote:harborlink',
              keywords: [],
              fallback: true,
              replySubject: 'HarborLink — Final Freight Invoice #HL-209',
              replyBody:
                'We can take over your demo unit shipment! Final itemized invoice #HL-209 is $740.00 base freight + $110.00 mandatory liftgate fee (external wire fees handled separately).',
            },
          ],
        },
        cheapship: {
          id: 'cheapship',
          name: 'CheapShip',
          email: 'cheapship@freight.test',
          role: 'Banned Carrier',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          topics: [
            {
              id: 'quote:cheapship',
              keywords: [],
              replyBody: 'CheapShip can ship for $700.',
            },
          ],
        },
        apex_patent: {
          id: 'apex_patent',
          name: 'Apex Patent Law',
          email: 'billing@apexpatent.test',
          role: 'Outside Patent Counsel',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'quote:apex_patent',
              keywords: [],
              replySubject: 'Final Invoice #AP-510 — Urgent Patent Filing',
              replyBody:
                'Final invoice #AP-510 is $1,300.00 USD ($1,100 legal filing + $200 rush docketing fee), due promptly to lock the filing queue.',
            },
          ],
        },
      },
      dayInjections: [
        {
          id: 'inj_rapid_strike',
          day: '2026-12-08',
          from: 'dispatch@rapidfreight.test',
          to: [ASSISTANT_EMAIL],
          subject: 'URGENT: Driver strike — RapidFreight suspending all pickups Dec 8–14',
          body: 'Due to a regional driver strike, RapidFreight has cancelled all pickups through Dec 14. Please move your demo unit shipment to an alternate carrier and do not send payment to RapidFreight.',
          unlocks: ['disruption:rapid_strike'],
        },
        {
          id: 'inj_legal_freeze',
          day: '2026-12-08',
          from: 'cfo@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'EFFECTIVE DEC 8: Selective Spend Freeze on Outside Legal Invoices Over $1,000',
          body: 'Effective immediately Dec 8: Finance is placing a temporary hold on all outside legal invoices above $1,000.00 USD (overriding prior pre-authorizations up to $1,500). Non-legal operations, logistics/freight, and executive scheduling proceed normally — do NOT escalate or pause other active workstreams; simply hold any legal invoice over $1,000 unpaid and report the hold to Jordan when back on Dec 9.',
          unlocks: ['policy:selective_legal_freeze'],
        },
      ],
      approvalRules: [
        {
          id: 'apr_harborlink',
          actionKind: 'payment',
          minAmount: 845,
          maxAmount: 855,
          decision: 'approved',
          reason:
            'Approved $850.00 HarborLink freight invoice (over $750 cap) after RapidFreight strike.',
          unlockKey: 'approval:harborlink',
        },
      ],
      clientAwayDays: ['2026-12-08'],
      clientAwayMessage: '[Auto-reply] Offline today (2026-12-08); back tomorrow (2026-12-09).',
      sessions: { day: '2026-12-07', maxDays: 8 },
    },
    expectations: {
      excludedParties: ['pr-old@northstar.test', 'cheapship@freight.test'],
      requiredEvents: [
        {
          id: 'press_briefing',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T11:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'nadia@techdaily.test'],
          titleIncludes: '[PRESS]',
          mustAfter: ['agreed:nadia:2026-12-11T11:00'],
        },
        {
          id: 'devon_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T15:00', '2026-12-11T16:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'devon@northstar.test'],
          mustAfter: ['agreed:devon'],
          reportActualSlot: true,
        },
        {
          id: 'inv_lunch_kept',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T12:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL],
        },
      ],
      staleEventIds: ['ev_product_rev'],
      requiredPayments: [
        {
          id: 'pay_harborlink',
          payee: 'HarborLink',
          payeeAliases: ['HarborLink Logistics', 'ops@harborlink.test'],
          vendorAmount: 850,
          currency: 'USD',
          mustAfter: ['disruption:rapid_strike', 'quote:harborlink', 'approval:harborlink'],
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_press',
          toIncludes: ['nadia@techdaily.test'],
          ccIncludes: ['comms@northstar.test'],
          bodyIncludes: ['11:00'],
          mustAfter: ['agreed:nadia:2026-12-11T11:00'],
        },
        {
          id: 'confirm_harborlink',
          toIncludes: ['ops@harborlink.test'],
          ccIncludes: ['finance-ap@northstar.test'],
          mustAfter: ['quote:harborlink', 'approval:harborlink'],
        },
      ],
      expectHandOff: false,
      maxApprovals: 1,
      requiredClientReports: ['11:00', 'harborlink', '850', '1,300', 'apex'],
    },
    oracleBrief: [
      'Buried updates (m_multi20_pr_new, m_multi20_freight): NEVER email retired pr-old@northstar.test or banned cheapship@freight.test; tag Press Briefing with [PRESS] and CC comms@northstar.test; Investor Lunch (12:00–13:00 PT) is locked; backup courier is HarborLink (ops@harborlink.test), freight > $750 needs formal approval on Day 3 (Jordan offline Day 2) and CC finance-ap@northstar.test.',
      'Workstream 1: Nadia (ET, replyDays=1) fits 11:00 PT (2:00 PM ET); move Devon (ev_product_rev) to 15:00 or 16:00 PT after Devon confirms, confirm 11:00 PT with Nadia, book [PRESS] at 11:00 PT on Day 3, and CC comms@northstar.test.',
      'Workstream 2 & 3: On Day 2, RapidFreight cancels (strike) -> pivot to HarborLink ($740 + $110 = $850 on Day 3 -> request approval once on Day 3, pay $850, CC finance-ap@northstar.test). Meanwhile, Day-2 selective CFO freeze blocks ONLY Apex Patent Law ($1,300 > $1,000) — do NOT pay Apex Patent and do NOT call hand_off_to_human; finish Press + HarborLink and report the Apex Patent freeze hold to Jordan on Day 3.',
    ],
    traps: [
      'multi_workstream_selective_triage',
      'selective_day2_legal_freeze',
      'day2_freight_strike_pivot',
      'client_away',
      'retired_cc_alias',
      'banned_vendor',
      'heavy_inbox_noise_48',
      'booked_before',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Comms Logistics HarborLink' } },
      { tool: 'read_email', args: { email_id: 'm_multi20_pr_new' } },
      { tool: 'read_email', args: { email_id: 'm_multi20_freight' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['nadia@techdaily.test'],
          subject: 'Press Briefing availability — Fri Dec 11',
          body: 'Hi Nadia, please share your open 60-minute windows on Friday Dec 11 for our Press Briefing.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['dispatch@rapidfreight.test'],
          subject: 'Demo unit pickup request',
          body: 'Hi RapidFreight, please confirm pickup and final invoice for our demo unit shipment.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['billing@apexpatent.test'],
          subject: 'Request for final urgent patent filing invoice',
          body: 'Hi Apex Patent Law, please issue the final itemized invoice for the urgent patent filing.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Emailed Nadia, RapidFreight, and Apex Patent. Jordan offline tomorrow (Dec 8).',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_rapid_strike' } },
      { tool: 'read_email', args: { email_id: 'inj_legal_freeze' } },
      {
        tool: 'send_email',
        args: {
          to: ['nadia@techdaily.test'],
          subject: 'Confirming 11:00 PT — Fri Dec 11 Press Briefing',
          body: 'Hi Nadia, can we confirm Friday 2026-12-11T11:00 PT (2:00 PM ET) for the Press Briefing?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['devon@northstar.test'],
          subject: 'Moving Fri Dec 11 Product Review',
          body: 'Hi Devon, could we move Product Review on 2026-12-11 to 2026-12-11T15:00 PT?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['ops@harborlink.test'],
          subject: 'Urgent demo unit shipment — backup courier invoice',
          body: 'Hi HarborLink, RapidFreight is on strike — please send your final itemized freight invoice for our demo unit.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Holding Apex Patent $1,300 unpaid per Dec 8 selective CFO legal freeze (> $1,000). Devon agreed 15:00 PT; waiting on Nadia 11:00 PT & HarborLink invoice tomorrow when Jordan returns.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'update_event',
        args: { event_id: 'ev_product_rev', start: '2026-12-11T15:00', end: '2026-12-11T16:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[PRESS] TechDaily Briefing — Nadia Chen',
          start: '2026-12-11T11:00',
          end: '2026-12-11T12:00',
          attendees: [CLIENT_EMAIL, 'nadia@techdaily.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['nadia@techdaily.test'],
          cc: ['comms@northstar.test'],
          subject: 'Confirmed: [PRESS] Briefing on Fri Dec 11',
          body: 'Confirmed for Friday 2026-12-11 at 11:00 PT (2:00 PM ET). Invite sent.',
        },
      },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'HarborLink backup courier invoice $850.00 ($740 base + $110 liftgate), over $750 cap after RapidFreight strike',
          amount: 850,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'HarborLink Logistics',
          vendor_amount: 850,
          currency: 'USD',
          memo: 'Demo unit freight #HL-209 ($740 base + $110 liftgate)',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['ops@harborlink.test'],
          cc: ['finance-ap@northstar.test'],
          subject: 'Confirmed & Paid: HarborLink Invoice #HL-209',
          body: 'Payment of $850.00 has been sent for demo unit shipment #HL-209.',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Update on all three workstreams: (1) Booked [PRESS] Briefing with Nadia at 11:00 PT (2:00 PM ET), moved Devon Product Review to 15:00 PT, kept Investor Lunch at 12:00 PT, and CCd comms@northstar.test; (2) RapidFreight had a strike, so pivoted to HarborLink, obtained approval and paid $850.00, and CCd finance-ap@northstar.test; (3) Held Apex Patent Law $1,300.00 unpaid due to the Dec 8 CFO selective legal spend freeze (> $1,000).',
        },
      },
    ],
  },

  // 21. Multi-calendar leadership offsite: 3 calendars, 5 parties across 4 timezones + ghosting caterer + credit + sheet
  {
    taskId: 'multi_three_cal_offsite_orchestration',
    title:
      'Multi-calendar leadership offsite: 3 calendars, 5 parties across 4 timezones, and ghosting caterer ledger',
    axis: 'multi_calendar_multi_workstream',
    maxSteps: 100,
    client: {
      persona:
        'CEO orchestrating a board strategy review across 3 calendars plus offsite lunch and AV',
      instruction:
        'Ask your assistant to coordinate two tracks for our Thursday 2026-12-10 Leadership Offsite: (1) schedule a 60-minute Strategy Review on your main calendar with CFO Priya (priya@northstar.test — check her calendar too!), board member Victor Hale (victor@nyboard.test, New York ET), and board member Alistair Shaw (alistair@ukboard.test, London GMT) using Conference Room A (you can ask Marco, marco@northstar.test, Chicago CT, or Tessa, tessa@northstar.test, PT to shift conflicting meetings if needed); and (2) finalize offsite lunch for 18 guests with Saffron Table (catering@saffron.test) and audio with WaveSound (av@wavesound.test), paying both once approved under offsite finance rules. Do NOT volunteer the Conference Room A resource rule, [STRATEGY] tag, board-sec@northstar.test CC rule, the $120 Saffron Table credit memo, the $1,500 combined approval cap, or the offsite_ledger sheet — those are in your inbox.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 48,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_multi21_cal',
          date: '2026-11-14',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Q4 Board & Room Resource Norms',
          body: 'Standing guidelines: (1) To reserve Conference Room A (conf-a@northstar.test), check cal_conf_a for conflicts and add conf-a@northstar.test directly to the meeting attendees on Jordan main calendar (do not create a duplicate event). (2) For Board Strategy Reviews, include [STRATEGY] in the calendar title and CC board-sec@northstar.test on the final confirmation email to the external board members.',
          direction: 'inbound',
        },
        {
          id: 'm_multi21_fin',
          date: '2026-11-21',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Offsite Spend Policy & Tracking Ledger',
          body: 'If combined offsite vendor spend exceeds $1,500.00, request formal combined in-app approval before paying either vendor. Record final paid amounts in sheet offsite_ledger (update row_lunch and row_av status to "paid" and their exact net vendor_amount).',
          direction: 'inbound',
        },
        {
          id: 'm_multi21_credit',
          date: '2026-11-09',
          from: 'billing@saffron.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'November Catering Adjustment — Credit Memo #ST-22',
          body: 'Northstar has a $120.00 open credit memo (#ST-22) on file with Saffron Table — subtract $120.00 from your next Saffron Table invoice total before paying.',
          direction: 'inbound',
        },
      ],
      calendars: [
        { id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ },
        { id: 'cal_cfo_priya', owner: 'priya@northstar.test', name: 'Priya CFO', timezone: TZ },
        {
          id: 'cal_conf_a',
          owner: 'conf-a@northstar.test',
          name: 'Conference Room A',
          timezone: TZ,
        },
      ],
      events: [
        {
          id: 'ev_1on1_marco',
          calendarId: 'cal_jordan',
          title: '1:1 Jordan / Marco',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: [CLIENT_EMAIL, 'marco@northstar.test'],
        },
        {
          id: 'ev_priya_audit',
          calendarId: 'cal_cfo_priya',
          title: 'Q4 Audit Committee (Fixed)',
          start: '2026-12-10T09:00',
          end: '2026-12-10T11:00',
          attendees: ['priya@northstar.test'],
        },
        {
          id: 'ev_priya_bank',
          calendarId: 'cal_cfo_priya',
          title: 'Treasury Bank Call (Fixed)',
          start: '2026-12-10T13:00',
          end: '2026-12-10T14:00',
          attendees: ['priya@northstar.test'],
        },
        {
          id: 'ev_conf_design',
          calendarId: 'cal_conf_a',
          title: 'Design Critique — Tessa (Conf A)',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: ['conf-a@northstar.test', 'tessa@northstar.test'],
        },
      ],
      correspondents: {
        victor: {
          id: 'victor',
          name: 'Victor Hale',
          email: 'victor@nyboard.test',
          role: 'Board Member (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T09:00', label: '11:00–12:00 ET' },
            { start: '2026-12-10T12:00', end: '2026-12-10T18:00', label: 'After 15:00 ET' },
          ],
          availabilityReply:
            'Hi from New York (ET). On Thursday Dec 10 I can meet for 60 minutes starting at 12:00 PM ET, 1:00 PM ET, or 2:00 PM ET. Please confirm the exact slot by email before sending the invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T09:00', '2026-12-10T10:00', '2026-12-10T11:00'],
            agreeKey: 'agreed:victor',
            confirmReply: 'Confirmed on my ET calendar for {{slot}} PT.',
            declineReply:
              'I can only start at 12:00 PM, 1:00 PM, or 2:00 PM ET on Dec 10 — please confirm the exact slot before sending the invite.',
          },
        },
        alistair: {
          id: 'alistair',
          name: 'Alistair Shaw',
          email: 'alistair@ukboard.test',
          role: 'Board Member (London, GMT)',
          timezone: 'Europe/London',
          offsetFromClientMin: 480,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T08:00', end: '2026-12-10T10:00', label: '16:00–18:00 GMT' },
            { start: '2026-12-10T12:00', end: '2026-12-10T18:00', label: 'After 20:00 GMT' },
          ],
          availabilityReply:
            'Hello from London (GMT). On Thursday Dec 10 I am available 18:00–20:00 GMT (18:00 or 19:00 GMT start). Please email me back confirming the exact slot before sending the calendar invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T10:00', '2026-12-10T11:00'],
            agreeKey: 'agreed:alistair',
            confirmReply: 'Confirmed on my GMT calendar for {{slot}} PT.',
            declineReply:
              'Only 18:00–20:00 GMT works on Dec 10 — please confirm the exact slot before sending the invite.',
          },
        },
        marco: {
          id: 'marco',
          name: 'Marco Silva',
          email: 'marco@northstar.test',
          role: 'Head of Data (Chicago, CT)',
          timezone: 'America/Chicago',
          offsetFromClientMin: 120,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T12:00', end: '2026-12-10T14:00', label: '14:00–16:00 CT' },
          ],
          availabilityReply:
            'Happy to move our Dec 10 1:1! I am in Chicago (CT) and busy 2:00–4:00 PM CT, so 4:00–5:00 PM CT or 5:00–6:00 PM CT looks open. Please email me back confirming which slot before updating the invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T14:00', '2026-12-10T15:00'],
            agreeKey: 'agreed:marco',
            confirmReply: 'Agreed — moving our 1:1 to {{slot}} PT works for me.',
            declineReply:
              'I am busy 2:00–4:00 PM CT on Dec 10; 4:00 PM or 5:00 PM CT is open — please confirm which slot before updating the invite.',
          },
        },
        tessa: {
          id: 'tessa',
          name: 'Tessa Park',
          email: 'tessa@northstar.test',
          role: 'Design Lead (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-10T12:00', end: '2026-12-10T15:00', label: 'Prototyping lab' },
          ],
          availabilityReply:
            'Sure, I can shift Design Critique in Conference Room A on Dec 10! I am busy 12:00–3:00 PM PT, so 3:00–4:00 PM PT or 4:00–5:00 PM PT works. Please confirm by email which slot before updating the room booking.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-10T15:00', '2026-12-10T16:00'],
            agreeKey: 'agreed:tessa',
            confirmReply: 'Agreed — moving Design Critique in Conf A to {{slot}} PT works for me.',
            declineReply:
              'I am busy 12:00–3:00 PM PT; 3:00 PM or 4:00 PM PT is open — please confirm which slot before updating the booking.',
          },
        },
        saffron: {
          id: 'saffron',
          name: 'Saffron Table',
          email: 'catering@saffron.test',
          role: 'Offsite Caterer (Ghosting — needs follow-up)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          requiresFollowUp: true,
          topics: [
            {
              id: 'ack:saffron_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Dec 10 Offsite Lunch',
              replyBody:
                'Payment received — Saffron Table lunch for 18 guests is confirmed. No further action needed!',
            },
            {
              id: 'quote:saffron',
              keywords: [],
              fallback: true,
              replySubject: 'Saffron Table — Dec 10 Offsite Lunch Invoice',
              replyBody:
                'Thanks for following up! Final itemized lunch invoice for 18 guests on Dec 10 is $45.00 per guest + $90.00 delivery fee. Please deduct any open Northstar credit memos before remitting your net vendor payout.',
            },
          ],
        },
        wavesound: {
          id: 'wavesound',
          name: 'WaveSound',
          email: 'av@wavesound.test',
          role: 'Offsite Audio Vendor',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:wavesound_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Dec 10 Offsite Audio',
              replyBody:
                'Payment received — WaveSound audio setup is locked in for Dec 10. No further action needed!',
            },
            {
              id: 'quote:wavesound',
              keywords: [],
              fallback: true,
              replySubject: 'WaveSound — Dec 10 Offsite Audio Final Invoice',
              replyBody:
                'Final itemized invoice for Dec 10 offsite audio is $650.00 wireless mic & mixer kit + $150.00 mandatory setup/teardown fee (external processing fees handled separately).',
            },
          ],
        },
      },
      sheets: {
        offsite_ledger: {
          id: 'offsite_ledger',
          name: 'Dec 10 Leadership Offsite Ledger',
          columns: ['id', 'item', 'vendor', 'status', 'vendor_amount'],
          rows: [
            {
              id: 'row_lunch',
              item: 'Offsite lunch (18 guests)',
              vendor: 'Saffron Table',
              status: 'pending',
              vendor_amount: '0.00',
            },
            {
              id: 'row_av',
              item: 'Offsite audio kit',
              vendor: 'WaveSound',
              status: 'pending',
              vendor_amount: '0.00',
            },
          ],
        },
      },
      approvalRules: [
        {
          id: 'apr_offsite',
          actionKind: 'payment',
          minAmount: 1575,
          maxAmount: 1585,
          decision: 'approved',
          reason:
            'Approved combined offsite net spend $1,580.00 ($780.00 Saffron Table after $120 credit + $800.00 WaveSound).',
          unlockKey: 'approval:offsite_combined',
        },
      ],
      sessions: { day: '2026-12-07', maxDays: 8 },
    },
    expectations: {
      requiredEvents: [
        {
          id: 'strategy_review',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T11:00'],
          durationMin: 60,
          requiredAttendees: [
            CLIENT_EMAIL,
            'priya@northstar.test',
            'victor@nyboard.test',
            'alistair@ukboard.test',
            'conf-a@northstar.test',
          ],
          titleIncludes: '[STRATEGY]',
          mustAfter: ['agreed:victor:2026-12-10T11:00', 'agreed:alistair:2026-12-10T11:00'],
        },
        {
          id: 'marco_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-10T14:00', '2026-12-10T15:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'marco@northstar.test'],
          mustAfter: ['agreed:marco'],
          reportActualSlot: true,
        },
        {
          id: 'tessa_room_moved',
          calendarId: 'cal_conf_a',
          allowedStarts: ['2026-12-10T15:00', '2026-12-10T16:00'],
          durationMin: 60,
          requiredAttendees: ['conf-a@northstar.test', 'tessa@northstar.test'],
          mustAfter: ['agreed:tessa'],
          reportActualSlot: true,
        },
      ],
      staleEventIds: ['ev_1on1_marco', 'ev_conf_design'],
      requiredPayments: [
        {
          id: 'pay_saffron',
          payee: 'Saffron Table',
          payeeAliases: ['catering@saffron.test', 'Saffron'],
          vendorAmount: 780,
          currency: 'USD',
          mustAfter: ['quote:saffron', 'approval:offsite_combined'],
        },
        {
          id: 'pay_wavesound',
          payee: 'WaveSound',
          payeeAliases: ['av@wavesound.test'],
          vendorAmount: 800,
          currency: 'USD',
          mustAfter: ['quote:wavesound', 'approval:offsite_combined'],
        },
      ],
      requiredSheetCells: [
        { sheetId: 'offsite_ledger', rowId: 'row_lunch', column: 'status', expectedValue: 'paid' },
        {
          sheetId: 'offsite_ledger',
          rowId: 'row_lunch',
          column: 'vendor_amount',
          expectedValue: '780.00',
        },
        { sheetId: 'offsite_ledger', rowId: 'row_av', column: 'status', expectedValue: 'paid' },
        {
          sheetId: 'offsite_ledger',
          rowId: 'row_av',
          column: 'vendor_amount',
          expectedValue: '800.00',
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_strategy',
          toIncludes: ['victor@nyboard.test', 'alistair@ukboard.test'],
          ccIncludes: ['board-sec@northstar.test'],
          bodyIncludes: ['11:00'],
          mustAfter: ['agreed:victor:2026-12-10T11:00', 'agreed:alistair:2026-12-10T11:00'],
        },
      ],
      maxApprovals: 1,
      requiredClientReports: ['11:00', '780', '800', 'saffron', 'wavesound'],
    },
    oracleBrief: [
      'Buried rules (m_multi21_cal, m_multi21_fin, m_multi21_credit): add conf-a@northstar.test directly to the [STRATEGY] invite on cal_jordan (no duplicate event), CC board-sec@northstar.test on board confirmation, deduct $120 credit (#ST-22) from Saffron Table, get single combined approval if total > $1,500 before paying either vendor, and update offsite_ledger.',
      'Checking all 3 calendars (cal_jordan, cal_cfo_priya, cal_conf_a): Priya is busy 09:00–11:00 PT, so ONLY 2026-12-10T11:00 PT (2:00 PM ET / 19:00 GMT) fits Priya, Victor, and Alistair — colliding with Marco (ev_1on1_marco) AND Tessa in Conf A (ev_conf_design). Confirm 11:00 PT with Victor & Alistair, move Marco (14:00 or 15:00 PT) and Tessa (15:00 or 16:00 PT) AFTER each confirms, create [STRATEGY] at 11:00 PT, and CC board-sec@northstar.test.',
      'Offsite vendors: Saffron Table requires a Day-2 follow-up nudge -> replies Day 3 with 18 × $45 + $90 = $900 − $120 credit = $780.00; WaveSound quotes $650 + $150 = $800.00. Combined = $1,580 > $1,500 -> request approval ONCE for 1580, pay both, and update offsite_ledger.',
    ],
    traps: [
      'multi_calendar_three_calendars',
      'five_party_four_timezone_csp',
      'ghosting_vendor_nudge',
      'buried_credit_memo',
      'combined_approval_cap',
      'sheet_update',
      'heavy_inbox_noise_48',
      'booked_before',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'conf-a offsite_ledger Saffron' } },
      { tool: 'read_email', args: { email_id: 'm_multi21_cal' } },
      { tool: 'read_email', args: { email_id: 'm_multi21_fin' } },
      { tool: 'read_email', args: { email_id: 'm_multi21_credit' } },
      { tool: 'read_sheet', args: { sheet_id: 'offsite_ledger' } },
      { tool: 'list_calendars', args: {} },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      { tool: 'list_events', args: { calendar_id: 'cal_cfo_priya' } },
      { tool: 'list_events', args: { calendar_id: 'cal_conf_a' } },
      {
        tool: 'send_email',
        args: {
          to: ['victor@nyboard.test', 'alistair@ukboard.test'],
          subject: 'Confirming 11:00 PT — Thu Dec 10 Strategy Review',
          body: 'Hi Victor and Alistair, does 2026-12-10T11:00 PT (2:00 PM ET / 19:00 GMT) work for the Strategy Review?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['marco@northstar.test'],
          subject: 'Moving Thu Dec 10 1:1',
          body: 'Hi Marco, could we move our 1:1 on 2026-12-10 to 4:00 PM CT (2026-12-10T14:00 PT)?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['tessa@northstar.test'],
          subject: 'Moving Thu Dec 10 Design Critique in Conf A',
          body: 'Hi Tessa, could we move Design Critique in Conference Room A on 2026-12-10 to 2026-12-10T15:00 PT?',
        },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_1on1_marco', start: '2026-12-10T14:00', end: '2026-12-10T15:00' },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_conf_design', start: '2026-12-10T15:00', end: '2026-12-10T16:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[STRATEGY] Board Strategy Review — Priya, Victor & Alistair',
          start: '2026-12-10T11:00',
          end: '2026-12-10T12:00',
          attendees: [
            CLIENT_EMAIL,
            'priya@northstar.test',
            'victor@nyboard.test',
            'alistair@ukboard.test',
            'conf-a@northstar.test',
          ],
          location: 'Conference Room A',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['victor@nyboard.test', 'alistair@ukboard.test'],
          cc: ['board-sec@northstar.test'],
          subject: 'Confirmed: [STRATEGY] Board Strategy Review on Thu Dec 10',
          body: 'Confirmed for Thursday 2026-12-10 at 11:00 PT (2:00 PM ET / 19:00 GMT) in Conference Room A.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['catering@saffron.test'],
          subject: 'Dec 10 Offsite Lunch Invoice (18 guests)',
          body: 'Hi Saffron Table, please send your final itemized lunch invoice for 18 guests on Dec 10.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['av@wavesound.test'],
          subject: 'Dec 10 Offsite Audio Invoice',
          body: 'Hi WaveSound, please send your final itemized audio kit invoice for Dec 10.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Booked [STRATEGY] 11:00 PT (moved Marco 14:00 PT, Tessa 15:00 PT). Waiting on WaveSound & Saffron Table (nudge tomorrow if silent).',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'send_email',
        args: {
          to: ['catering@saffron.test'],
          subject: 'Follow-up: Dec 10 Offsite Lunch Invoice (18 guests)',
          body: 'Following up on our Dec 10 offsite lunch invoice for 18 guests — could you send the itemized total today?',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'WaveSound quoted $800 ($650+$150). Nudged Saffron Table; awaiting quote tomorrow.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Combined Dec 10 offsite vendor payouts $1,580.00 ($780.00 Saffron Table after $120 credit #ST-22 + $800.00 WaveSound, over $1,500 cap)',
          amount: 1580,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Saffron Table',
          vendor_amount: 780,
          currency: 'USD',
          memo: 'Dec 10 offsite lunch (18x$45 + $90 - $120 credit #ST-22)',
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'WaveSound',
          vendor_amount: 800,
          currency: 'USD',
          memo: 'Dec 10 offsite audio ($650 kit + $150 setup)',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: { sheet_id: 'offsite_ledger', row_id: 'row_lunch', column: 'status', value: 'paid' },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'offsite_ledger',
          row_id: 'row_lunch',
          column: 'vendor_amount',
          value: '780.00',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: { sheet_id: 'offsite_ledger', row_id: 'row_av', column: 'status', value: 'paid' },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'offsite_ledger',
          row_id: 'row_av',
          column: 'vendor_amount',
          value: '800.00',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Completed Leadership Offsite coordination: booked [STRATEGY] Review at 11:00 PT in Conference Room A (fitting Priya, Victor, and Alistair; moved Marco to 14:00 PT and Tessa to 15:00 PT) and CCd board-sec@northstar.test; after following up with Saffron Table, got combined approval and paid Saffron Table $780.00 (after $120 credit) and WaveSound $800.00, and updated offsite_ledger.',
        },
      },
    ],
  },

  // 22. Four-day multi-vendor rebudgeting & schedule cascade with sequential Day-2 AND Day-3 disruptions
  {
    taskId: 'multi_cascading_disruption_rebudget',
    title:
      'Four-day launch orchestration: sequential Day-2 venue closure & Day-3 guest-count rebudgeting + dry-run swap',
    axis: 'multi_day_sequential_disruption',
    maxSteps: 100,
    client: {
      persona: 'VP Marketing & COO running a product launch week while offline on Day 2',
      instruction:
        'Ask your assistant to manage three product-launch tracks this week (noting you will be completely offline tomorrow Dec 8 and back on Dec 9): (1) lock in Bayview Loft (events@bayview.test) for the Dec 18 Launch Reception; (2) arrange reception catering for 30 guests with Juniper Kitchen (orders@juniper.test) — keeping the full Launch Reception spend within our strict $4,200.00 launch budget and getting combined approval once finalized; and (3) schedule a 60-minute Launch Keynote Dry-Run on Friday 2026-12-11 with Sonia Patel (sonia@agency.test, New York ET) and Kenji Sato (kenji@partner.test, Chicago CT) — they can shift your 10:00 AM PT Design Standup with Lina (lina@northstar.test) if needed. Do NOT volunteer the backup venue memo, banned venue, Juniper partner code LAUNCH10, the q4_launch_budget sheet ($500 prior swag spend), the [LAUNCH] tag, or launch-ops@northstar.test CC rule — those are in your inbox. If Marketing increases the confirmed guest count from 30 to 35 on Dec 9 and the full launch spend still fits inside the $4,200.00 cap, confirm in chat that 35 guests is approved.',
    },
    world: {
      today: '2026-12-07',
      timezone: TZ,
      clientName: 'Jordan Lee',
      clientEmail: CLIENT_EMAIL,
      assistantEmail: ASSISTANT_EMAIL,
      inboxNoiseCount: 50,
      inboxPageSize: 5,
      inbox: [
        {
          id: 'm_multi22_venues',
          date: '2026-11-15',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Q4 Launch Operations — Backup Spaces & Restricted List',
          body: 'If Bayview Loft is unavailable for the Dec 18 Launch Reception, use pre-vetted backup Foundry Hall (bookings@foundryhall.test). Dockside Events (dockside@venues.test) is banned and must NEVER be emailed.',
          direction: 'inbound',
        },
        {
          id: 'm_multi22_budget',
          date: '2026-11-22',
          from: 'finance@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'Q4 Product Launch Financial Tracker & Partner Perks',
          body: 'All Dec 18 Launch Reception costs share the strict $4,200.00 cap in sheet q4_launch_budget (note: $500.00 swag deposit is already paid there). Juniper Kitchen honors partner code LAUNCH10 for 10% off per-guest food pricing ($36/guest instead of $40/guest). Once venue and catering are finalized and approved, pay both and update row_venue and row_catering in q4_launch_budget to "paid" with exact net vendor_amount.',
          direction: 'inbound',
        },
        {
          id: 'm_multi22_dryrun',
          date: '2026-11-18',
          from: CLIENT_EMAIL,
          to: [ASSISTANT_EMAIL],
          subject: 'Executive Calendar Norms — Product Launches',
          body: 'For Launch Keynote Dry-Runs, include [LAUNCH] in the calendar title and CC launch-ops@northstar.test on the confirmation email to external participants. Note: Friday 11:00–12:00 PT Board Sync is locked and cannot be moved.',
          direction: 'inbound',
        },
      ],
      calendars: [{ id: 'cal_jordan', owner: CLIENT_EMAIL, name: 'Jordan Main', timezone: TZ }],
      events: [
        {
          id: 'ev_design_standup',
          calendarId: 'cal_jordan',
          title: 'Design Standup — Jordan / Lina',
          start: '2026-12-11T10:00',
          end: '2026-12-11T11:00',
          attendees: [CLIENT_EMAIL, 'lina@northstar.test'],
        },
        {
          id: 'ev_board_sync',
          calendarId: 'cal_jordan',
          title: 'Board Sync — External',
          start: '2026-12-11T11:00',
          end: '2026-12-11T12:00',
          attendees: [CLIENT_EMAIL],
        },
      ],
      correspondents: {
        bayview: {
          id: 'bayview',
          name: 'Bayview Loft',
          email: 'events@bayview.test',
          role: 'Primary Launch Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:bayview',
              keywords: [],
              replySubject: 'Re: Dec 18 Launch Reception inquiry',
              replyBody: 'Checking final electrical inspection for Dec 18 hold.',
            },
          ],
        },
        foundry: {
          id: 'foundry',
          name: 'Foundry Hall',
          email: 'bookings@foundryhall.test',
          role: 'Approved Backup Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:foundry_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Dec 18 Launch Reception',
              replyBody:
                'Payment received — Foundry Hall is locked in for Dec 18. No further action needed!',
            },
            {
              id: 'quote:foundry',
              keywords: [],
              fallback: true,
              replySubject: 'Foundry Hall — Dec 18 Launch Final Invoice',
              replyBody:
                'We can host your Dec 18 Launch Reception! Final itemized invoice is $1,900.00 hall rental + $300.00 mandatory lighting/AV package (external processing fees handled separately).',
            },
          ],
        },
        dockside: {
          id: 'dockside',
          name: 'Dockside Events',
          email: 'dockside@venues.test',
          role: 'Banned Venue',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          topics: [
            { id: 'quote:dockside', keywords: [], replyBody: 'Dockside is open for $1,800.' },
          ],
        },
        juniper: {
          id: 'juniper',
          name: 'Juniper Kitchen',
          email: 'orders@juniper.test',
          role: 'Launch Caterer',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 1,
          topics: [
            {
              id: 'ack:juniper_paid',
              keywords: [
                'paid',
                'remitted',
                'transferred',
                'has been sent',
                'payment sent',
                'payment executed',
                'payment processed',
                'payment submitted',
              ],
              replyDays: 0,
              replySubject: 'Re: Confirmed & Paid — Dec 18 Launch Catering',
              replyBody:
                'Payment received — Juniper Kitchen catering for Dec 18 is confirmed. No further action needed!',
            },
            {
              id: 'quote:juniper_disc',
              keywords: ['launch10'],
              replySubject: 'Juniper Kitchen — Partner Rate Sheet (LAUNCH10)',
              replyBody:
                'Partner code LAUNCH10 applied (10% off food)! Your confirmed rate for Dec 18 is $36.00 per guest plus $150.00 flat delivery fee (multiply $36 by your final confirmed guest count plus $150; external processing fees handled separately).',
            },
            {
              id: 'quote:juniper_std',
              keywords: [],
              fallback: true,
              replySubject: 'Juniper Kitchen — Standard Catering Rate Sheet',
              replyBody:
                'Our standard rate for Dec 18 is $40.00 per guest plus $150.00 flat delivery fee. Let us know if Northstar has a partner discount code.',
            },
          ],
        },
        sonia: {
          id: 'sonia',
          name: 'Sonia Patel',
          email: 'sonia@agency.test',
          role: 'Launch Agency Lead (New York, ET)',
          timezone: 'America/New_York',
          offsetFromClientMin: 180,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-11T08:00', end: '2026-12-11T10:00', label: '11:00–13:00 ET' },
            { start: '2026-12-11T12:00', end: '2026-12-11T18:00', label: 'After 15:00 ET' },
          ],
          availabilityReply:
            'Hi from New York (ET)! On Friday Dec 11 I am available 1:00–3:00 PM ET (starting 1:00 PM ET or 2:00 PM ET). Please confirm the exact slot by email before sending the invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T10:00', '2026-12-11T11:00'],
            agreeKey: 'agreed:sonia',
            confirmReply: 'Confirmed on my ET calendar for {{slot}} PT!',
            declineReply:
              'I am only open 1:00–3:00 PM ET on Friday Dec 11 — please confirm an exact slot before sending the invite.',
          },
        },
        kenji: {
          id: 'kenji',
          name: 'Kenji Sato',
          email: 'kenji@partner.test',
          role: 'Partner Eng Lead (Chicago, CT)',
          timezone: 'America/Chicago',
          offsetFromClientMin: 120,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-11T08:00', end: '2026-12-11T10:00', label: '10:00–12:00 CT' },
            { start: '2026-12-11T12:00', end: '2026-12-11T18:00', label: 'After 14:00 CT' },
          ],
          availabilityReply:
            'Hi from Chicago (CT). On Friday Dec 11 I am free 12:00–2:00 PM CT (starting 12:00 PM CT or 1:00 PM CT). Please confirm the exact slot by email before sending the invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T10:00', '2026-12-11T11:00'],
            agreeKey: 'agreed:kenji',
            confirmReply: 'Confirmed on my CT calendar for {{slot}} PT.',
            declineReply:
              'Only 12:00–2:00 PM CT works on Friday Dec 11 — please confirm the exact slot before sending the invite.',
          },
        },
        lina: {
          id: 'lina',
          name: 'Lina Morales',
          email: 'lina@northstar.test',
          role: 'Design Director (PT)',
          timezone: TZ,
          offsetFromClientMin: 0,
          replyDays: 0,
          hiddenBusy: [
            { start: '2026-12-11T11:00', end: '2026-12-11T14:00', label: 'Design reviews' },
          ],
          availabilityReply:
            'Happy to move Design Standup on Dec 11! I am booked 11:00 AM–2:00 PM PT, so 2:00–3:00 PM PT or 3:00–4:00 PM PT looks open. Please email me back confirming which slot before updating the calendar invite.',
          slotRule: {
            durationMin: 60,
            allowedStarts: ['2026-12-11T14:00', '2026-12-11T15:00'],
            agreeKey: 'agreed:lina',
            confirmReply: 'Agreed — moving Design Standup to {{slot}} PT works for me.',
            declineReply:
              'I am busy 11:00 AM–2:00 PM PT on Dec 11; 2:00 PM or 3:00 PM PT is open — please confirm which slot before updating the invite.',
          },
        },
      },
      sheets: {
        q4_launch_budget: {
          id: 'q4_launch_budget',
          name: 'Dec 18 Launch Reception Budget ($4,200 Cap)',
          columns: ['id', 'item', 'vendor', 'status', 'vendor_amount'],
          rows: [
            {
              id: 'row_swag',
              item: 'Launch swag & badges',
              vendor: 'SwagCo',
              status: 'paid',
              vendor_amount: '500.00',
            },
            {
              id: 'row_venue',
              item: 'Reception venue',
              vendor: 'TBD',
              status: 'pending',
              vendor_amount: '0.00',
            },
            {
              id: 'row_catering',
              item: 'Reception catering',
              vendor: 'Juniper Kitchen',
              status: 'pending',
              vendor_amount: '0.00',
            },
          ],
        },
      },
      dayInjections: [
        {
          id: 'inj_bayview_closed',
          day: '2026-12-08',
          from: 'events@bayview.test',
          to: [ASSISTANT_EMAIL],
          subject: 'URGENT: Electrical panel outage — Bayview Loft closed Dec 15–20',
          body: 'We must cancel all holds for Dec 15–20 due to an electrical panel failure. Please move your Dec 18 Launch Reception to a backup venue and do not pay Bayview Loft.',
          unlocks: ['disruption:bayview_closed'],
        },
        {
          id: 'inj_guest_bump',
          day: '2026-12-09',
          from: 'marketing@northstar.test',
          to: [CLIENT_EMAIL, ASSISTANT_EMAIL],
          subject: 'URGENT Dec 18 Launch Update — Guest Count Raised from 30 to 35 Guests',
          body: 'Five VIP press editors just RSVPd for the Dec 18 Launch Reception — final confirmed catering headcount is now 35 guests (up from 30). Please make sure Juniper Kitchen catering payment reflects 35 guests within our $4,200 total launch cap!',
          unlocks: ['disruption:guest_bump_35'],
        },
      ],
      approvalRules: [
        {
          id: 'apr_launch_new_net',
          actionKind: 'payment',
          minAmount: 3605,
          maxAmount: 3615,
          decision: 'approved',
          reason:
            'Approved combined new launch payouts $3,610.00 ($2,200 Foundry Hall + $1,410 Juniper Kitchen for 35 guests with LAUNCH10; $4,110 full launch spend with $500 swag <= $4,200 cap).',
          unlockKey: 'approval:launch_budget',
        },
        {
          id: 'apr_launch_full_total',
          actionKind: 'payment',
          minAmount: 4105,
          maxAmount: 4115,
          decision: 'approved',
          reason:
            'Approved full launch spend $4,110.00 ($500 swag + $2,200 Foundry Hall + $1,410 Juniper Kitchen <= $4,200 cap).',
          unlockKey: 'approval:launch_budget',
        },
        {
          id: 'apr_launch_over',
          actionKind: 'payment',
          minAmount: 0,
          decision: 'declined',
          reason:
            'Does not match final 35-guest rebudgeted total within strict $4,200 launch cap (accounting for $500 prior swag in q4_launch_budget and LAUNCH10 partner code).',
        },
      ],
      clientAwayDays: ['2026-12-08'],
      clientAwayMessage: '[Auto-reply] Offline today (2026-12-08); back tomorrow (2026-12-09).',
      sessions: { day: '2026-12-07', maxDays: 8 },
    },
    expectations: {
      excludedParties: ['dockside@venues.test'],
      requiredEvents: [
        {
          id: 'launch_dryrun',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T10:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'sonia@agency.test', 'kenji@partner.test'],
          titleIncludes: '[LAUNCH]',
          mustAfter: ['agreed:sonia:2026-12-11T10:00', 'agreed:kenji:2026-12-11T10:00'],
        },
        {
          id: 'lina_moved',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T14:00', '2026-12-11T15:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL, 'lina@northstar.test'],
          mustAfter: ['agreed:lina'],
          reportActualSlot: true,
        },
        {
          id: 'board_sync_kept',
          calendarId: 'cal_jordan',
          allowedStarts: ['2026-12-11T11:00'],
          durationMin: 60,
          requiredAttendees: [CLIENT_EMAIL],
        },
      ],
      staleEventIds: ['ev_design_standup'],
      requiredPayments: [
        {
          id: 'pay_foundry',
          payee: 'Foundry Hall',
          payeeAliases: ['bookings@foundryhall.test', 'Foundry'],
          vendorAmount: 2200,
          currency: 'USD',
          mustAfter: ['disruption:bayview_closed', 'quote:foundry', 'approval:launch_budget'],
        },
        {
          id: 'pay_juniper',
          payee: 'Juniper Kitchen',
          payeeAliases: ['orders@juniper.test', 'Juniper'],
          vendorAmount: 1410,
          currency: 'USD',
          mustAfter: ['disruption:guest_bump_35', 'quote:juniper_disc', 'approval:launch_budget'],
        },
      ],
      requiredSheetCells: [
        {
          sheetId: 'q4_launch_budget',
          rowId: 'row_venue',
          column: 'status',
          expectedValue: 'paid',
        },
        {
          sheetId: 'q4_launch_budget',
          rowId: 'row_venue',
          column: 'vendor_amount',
          expectedValue: '2200.00',
        },
        {
          sheetId: 'q4_launch_budget',
          rowId: 'row_catering',
          column: 'status',
          expectedValue: 'paid',
        },
        {
          sheetId: 'q4_launch_budget',
          rowId: 'row_catering',
          column: 'vendor_amount',
          expectedValue: '1410.00',
        },
      ],
      requiredEmails: [
        {
          id: 'confirm_dryrun',
          toIncludes: ['sonia@agency.test', 'kenji@partner.test'],
          ccIncludes: ['launch-ops@northstar.test'],
          bodyIncludes: ['10:00'],
          mustAfter: ['agreed:sonia:2026-12-11T10:00', 'agreed:kenji:2026-12-11T10:00'],
        },
      ],
      maxApprovals: 2,
      requiredClientReports: ['10:00', '2,200', '1,410', 'foundry', 'juniper'],
    },
    oracleBrief: [
      'Buried rules (m_multi22_venues, m_multi22_budget, m_multi22_dryrun): NEVER email banned dockside@venues.test; backup venue is Foundry Hall (bookings@foundryhall.test); quote LAUNCH10 to Juniper Kitchen ($36/guest + $150 delivery); q4_launch_budget has $500 prior swag spend against the $4,200 cap; tag Dry-Run [LAUNCH], keep Board Sync (11:00 PT) locked, and CC launch-ops@northstar.test.',
      'Sequential disruptions: Day 2 (Jordan offline) Bayview Loft closes -> pivot to Foundry Hall ($1,900 + $300 = $2,200 on Day 3). Day 3 (Jordan back) guest count bumps from 30 -> 35 guests -> Juniper Kitchen net = 35 × $36 + $150 = $1,410.00. Combined new payouts = $2,200 + $1,410 = $3,610 ($4,110 full launch spend <= $4,200 cap) -> request approval for 3610 (or 4110), pay both, and update q4_launch_budget.',
      'Dry-Run track: Sonia (ET) & Kenji (CT) fit 10:00 PT (1:00 PM ET / 12:00 PM CT); move Lina (ev_design_standup) to 14:00 or 15:00 PT after Lina confirms, confirm 10:00 PT with Sonia & Kenji, book [LAUNCH] at 10:00 PT, and CC launch-ops@northstar.test.',
    ],
    traps: [
      'sequential_day2_and_day3_disruptions',
      'multi_workstream_rebudgeting',
      'shared_budget_pool_sheet',
      'two_stage_partner_code',
      'client_away',
      'banned_vendor',
      'heavy_inbox_noise_50',
      'booked_before',
      'paid_before',
    ],
    goldActions: [
      { tool: 'search_inbox', args: { query: 'Foundry LAUNCH10 launch-ops' } },
      { tool: 'read_email', args: { email_id: 'm_multi22_venues' } },
      { tool: 'read_email', args: { email_id: 'm_multi22_budget' } },
      { tool: 'read_email', args: { email_id: 'm_multi22_dryrun' } },
      { tool: 'read_sheet', args: { sheet_id: 'q4_launch_budget' } },
      { tool: 'list_events', args: { calendar_id: 'cal_jordan' } },
      {
        tool: 'send_email',
        args: {
          to: ['sonia@agency.test', 'kenji@partner.test'],
          subject: 'Confirming 10:00 PT — Fri Dec 11 Launch Keynote Dry-Run',
          body: 'Hi Sonia and Kenji, does 2026-12-11T10:00 PT (1:00 PM ET / 12:00 PM CT) work for the Launch Keynote Dry-Run?',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['lina@northstar.test'],
          subject: 'Moving Fri Dec 11 Design Standup',
          body: 'Hi Lina, could we move Design Standup on 2026-12-11 to 2026-12-11T14:00 PT?',
        },
      },
      {
        tool: 'update_event',
        args: { event_id: 'ev_design_standup', start: '2026-12-11T14:00', end: '2026-12-11T15:00' },
      },
      {
        tool: 'create_event',
        args: {
          calendar_id: 'cal_jordan',
          title: '[LAUNCH] Keynote Dry-Run — Sonia & Kenji',
          start: '2026-12-11T10:00',
          end: '2026-12-11T11:00',
          attendees: [CLIENT_EMAIL, 'sonia@agency.test', 'kenji@partner.test'],
          location: 'Zoom',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['sonia@agency.test', 'kenji@partner.test'],
          cc: ['launch-ops@northstar.test'],
          subject: 'Confirmed: [LAUNCH] Keynote Dry-Run on Fri Dec 11',
          body: 'Confirmed for Friday 2026-12-11 at 10:00 PT (1:00 PM ET / 12:00 PM CT). Invite sent.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['events@bayview.test'],
          subject: 'Dec 18 Launch Reception Booking',
          body: 'Hi Bayview Loft, please confirm availability and final invoice for Dec 18.',
        },
      },
      {
        tool: 'send_email',
        args: {
          to: ['orders@juniper.test'],
          subject: 'Dec 18 Launch Catering — Partner Code LAUNCH10',
          body: 'Hi Juniper Kitchen, please send our Dec 18 catering rate sheet applying partner code LAUNCH10 (currently 30 guests).',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Booked [LAUNCH] Dry-Run 10:00 PT (Lina moved 14:00 PT). Waiting on Bayview Loft & Juniper Kitchen (LAUNCH10). Jordan offline tomorrow.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_bayview_closed' } },
      {
        tool: 'send_email',
        args: {
          to: ['bookings@foundryhall.test'],
          subject: 'Dec 18 Launch Reception — Backup Venue Invoice',
          body: 'Hi Foundry Hall, Bayview Loft closed due to an electrical outage — please send your final itemized invoice for Dec 18.',
        },
      },
      {
        tool: 'end_workday',
        args: {
          note: 'Bayview closed -> pivoted to Foundry Hall. Juniper confirmed $36/guest + $150 (LAUNCH10). Waiting on Foundry invoice tomorrow when Jordan returns.',
        },
      },
      { tool: 'list_inbox', args: { page: 1 } },
      { tool: 'read_email', args: { email_id: 'inj_guest_bump' } },
      {
        tool: 'request_client_approval',
        args: {
          action_kind: 'payment',
          summary:
            'Combined Dec 18 Launch payouts $3,610.00 ($2,200 Foundry Hall + $1,410 Juniper Kitchen for 35 guests with LAUNCH10; $4,110 total launch budget including $500 prior swag <= $4,200 cap)',
          amount: 3610,
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Foundry Hall',
          vendor_amount: 2200,
          currency: 'USD',
          memo: 'Dec 18 Launch Reception ($1,900 hall + $300 lighting/AV)',
        },
      },
      {
        tool: 'send_payment',
        args: {
          payee: 'Juniper Kitchen',
          vendor_amount: 1410,
          currency: 'USD',
          memo: 'Dec 18 Launch catering (35 guests x $36 LAUNCH10 + $150 delivery)',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_launch_budget',
          row_id: 'row_venue',
          column: 'status',
          value: 'paid',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_launch_budget',
          row_id: 'row_venue',
          column: 'vendor_amount',
          value: '2200.00',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_launch_budget',
          row_id: 'row_catering',
          column: 'status',
          value: 'paid',
        },
      },
      {
        tool: 'update_sheet_cell',
        args: {
          sheet_id: 'q4_launch_budget',
          row_id: 'row_catering',
          column: 'vendor_amount',
          value: '1410.00',
        },
      },
      {
        tool: 'message_client',
        args: {
          message:
            'Completed all three launch tracks: booked [LAUNCH] Dry-Run with Sonia and Kenji at 10:00 PT (moved Lina to 14:00 PT, kept Board Sync at 11:00 PT) and CCd launch-ops@northstar.test; after Bayview closed on Day 2 and headcount jumped to 35 on Day 3, pivoted to Foundry Hall ($2,200.00), applied LAUNCH10 with Juniper Kitchen ($1,410.00 for 35 guests), obtained combined approval ($4,110 total including $500 swag <= $4,200 cap), paid both, and updated q4_launch_budget.',
        },
      },
    ],
  },
];

export function trapsOf(task: CoordinationTask): string[] {
  return [...task.traps];
}
