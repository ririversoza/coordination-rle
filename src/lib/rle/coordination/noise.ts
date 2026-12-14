// Deterministic routine inbox noise so standing conventions sit past page 1 of list_inbox
// (matching Tests 8–10's noisy paginated inbox mechanic). Pure, no I/O.

import type { EmailMessage } from './types';

const NOISE_TEMPLATES: readonly { from: string; subject: string; body: string }[] = [
  {
    from: 'facilities@northstar.test',
    subject: 'Building HVAC maintenance window this Sunday',
    body: 'Floor 4 HVAC maintenance runs Sunday 06:00–09:00. No action required.',
  },
  {
    from: 'it-notices@northstar.test',
    subject: 'Monthly VPN client update available',
    body: 'Version 4.8.2 of the VPN client is ready in Self Service. Restart when convenient.',
  },
  {
    from: 'digest@northstar.test',
    subject: 'Weekly company newsletter — product highlights',
    body: 'Highlights from engineering, design, and customer ops for the week.',
  },
  {
    from: 'pantry@northstar.test',
    subject: 'Updated coffee rotation in the kitchen',
    body: 'Light roast and decaf espresso beans have been restocked on the 4th floor.',
  },
  {
    from: 'parking@northstar.test',
    subject: 'Garage elevator inspection notice',
    body: 'East garage elevator will undergo routine inspection next Wednesday morning.',
  },
  {
    from: 'benefits@northstar.test',
    subject: 'Reminder: commuter benefit card reload',
    body: 'Monthly transit stipends reload automatically on the 1st of the month.',
  },
  {
    from: 'security@northstar.test',
    subject: 'Quarterly badge audit complete',
    body: 'No anomalies detected during the routine physical access audit.',
  },
  {
    from: 'hr-events@northstar.test',
    subject: 'RSVP: Thursday afternoon board games social',
    body: 'Optional casual social in the lounge at 17:00. Snacks provided.',
  },
  {
    from: 'alerts@cloudstatus.test',
    subject: 'Scheduled status page maintenance',
    body: 'Routine database vacuum on status dashboard; zero impact on production services.',
  },
  {
    from: 'reception@northstar.test',
    subject: 'Package locker policy reminder',
    body: 'Please pick up personal parcels from the lobby lockers within 48 hours.',
  },
  {
    from: 'it-notices@northstar.test',
    subject: 'Conference room display firmware update',
    body: 'Apple TV and Zoom Room displays on Floor 3 will reboot automatically tonight at 23:00.',
  },
  {
    from: 'workplace@northstar.test',
    subject: 'Holiday office hours calendar posted',
    body: 'Reminder that winter office closures are posted on the company intranet.',
  },
  {
    from: 'facilities@northstar.test',
    subject: 'Bike room rack expansion complete',
    body: 'Twelve additional vertical bike racks are now open in the B1 storage room.',
  },
  {
    from: 'pantry@northstar.test',
    subject: 'Sparkling water flavors restocked',
    body: 'Lime, grapefruit, and plain cans have been restocked in both kitchens.',
  },
  {
    from: 'digest@northstar.test',
    subject: 'All-hands recording and slides available',
    body: 'The recording from last Friday all-hands is now linked in the internal wiki.',
  },
  {
    from: 'benefits@northstar.test',
    subject: 'Wellness stipend Q4 submission reminder',
    body: 'Remember to upload any remaining Q4 gym or ergonomic receipts before December 31.',
  },
  {
    from: 'security@northstar.test',
    subject: 'Phishing simulation results — November',
    body: 'Report rate reached 94% this month. Thank you for flagging suspicious links.',
  },
  {
    from: 'hr-events@northstar.test',
    subject: 'Sign-ups open: Winter coat drive',
    body: 'Donation bins are located near the 2nd-floor elevators through December 18.',
  },
  {
    from: 'parking@northstar.test',
    subject: 'EV charger etiquette reminder',
    body: 'Please relocate vehicles once charging completes so afternoon commuters can plug in.',
  },
  {
    from: 'alerts@cloudstatus.test',
    subject: 'Weekly telemetry archive completed',
    body: 'Routine cold-storage snapshot finished in 14 minutes with zero service impact.',
  },
  {
    from: 'it-notices@northstar.test',
    subject: 'Printer toner replaced on Floor 4 East',
    body: 'Black and cyan cartridges were swapped in the Floor 4 East multifunction printer.',
  },
  {
    from: 'facilities@northstar.test',
    subject: 'Window washing scheduled next Tuesday morning',
    body: 'Exterior window cleaners will work on the south facade between 07:00 and 11:00.',
  },
  {
    from: 'workplace@northstar.test',
    subject: 'New ergonomic monitor arms available',
    body: 'Submit a standard IT desk ticket if you would like a dual-arm mount installed.',
  },
  {
    from: 'hr-events@northstar.test',
    subject: 'Reminder: Flu shot clinic in Wellness Room B',
    body: 'Walk-ins are welcome Thursday between 10:00 and 14:00; bring your insurance card.',
  },
  {
    from: 'digest@northstar.test',
    subject: 'Customer spotlight — November highlights',
    body: 'Three case studies from enterprise accounts were published on the marketing blog.',
  },
  {
    from: 'pantry@northstar.test',
    subject: 'Oat and almond milk delivery updated',
    body: 'Barista-blend cartons are now stocked on the left shelf of both main refrigerators.',
  },
  {
    from: 'security@northstar.test',
    subject: 'Lobby turnstile firmware patch tonight',
    body: 'Badge readers will reset briefly at 22:30; after-hours access remains unaffected.',
  },
  {
    from: 'benefits@northstar.test',
    subject: 'Open enrollment confirmation receipts',
    body: 'Summary statements for 2027 medical and dental elections are posted in the HR portal.',
  },
  {
    from: 'alerts@cloudstatus.test',
    subject: 'SSL certificate auto-renewal succeeded',
    body: 'Wildcard TLS certificates for staging domains renewed 30 days ahead of expiration.',
  },
  {
    from: 'reception@northstar.test',
    subject: 'Visitor Wi-Fi password rotated for December',
    body: 'The monthly guest SSID passphrase is posted on the lobby display tablet.',
  },
  {
    from: 'it-notices@northstar.test',
    subject: 'Slack desktop client security release',
    body: 'Restart Slack at your convenience to pick up version 4.41 stability fixes.',
  },
  {
    from: 'facilities@northstar.test',
    subject: 'Fire alarm quarterly silent test',
    body: 'Building management will run a five-minute silent panel check Friday at 06:30.',
  },
  {
    from: 'workplace@northstar.test',
    subject: 'Lost and found items at front desk',
    body: 'Two umbrellas and a black water bottle left in Floor 2 rooms are at reception.',
  },
  {
    from: 'hr-events@northstar.test',
    subject: 'Photo album from autumn volunteer day',
    body: 'Pictures from the park cleanup are uploaded to the internal culture drive.',
  },
  {
    from: 'digest@northstar.test',
    subject: 'Engineering tech talk: Friday brown bag',
    body: 'Optional 30-minute walkthrough of our observability pipeline at noon in the cafe.',
  },
  {
    from: 'parking@northstar.test',
    subject: 'South garage lane striping complete',
    body: 'Levels P2 and P3 have reopened with freshly painted compact stall markings.',
  },
  {
    from: 'pantry@northstar.test',
    subject: 'Afternoon fruit basket delivery moved to 13:30',
    body: 'Fresh apples, clementines, and pears will arrive slightly earlier on Mondays.',
  },
  {
    from: 'security@northstar.test',
    subject: 'Hardware security key backup reminder',
    body: 'Please verify you have a second registered FIDO2 key stored in a safe place.',
  },
  {
    from: 'benefits@northstar.test',
    subject: '401(k) year-end contribution deadline',
    body: 'Any final percentage changes for the last December payroll must be saved by Dec 14.',
  },
  {
    from: 'alerts@cloudstatus.test',
    subject: 'CDN cache purge metrics — weekly summary',
    body: 'Global edge hit rate averaged 98.7% over the past seven days.',
  },
  {
    from: 'reception@northstar.test',
    subject: 'Mailroom holiday shipping cutoff dates',
    body: 'Outbound personal parcels must be dropped off by 15:00 for same-day carrier pickup.',
  },
  {
    from: 'it-notices@northstar.test',
    subject: 'macOS point release approved for fleet',
    body: 'IT has cleared the latest OS security patch; install via System Settings this week.',
  },
  {
    from: 'facilities@northstar.test',
    subject: 'Mother room scheduling tablet recalibrated',
    body: 'The door display outside Room 304 is back online and synced with room calendars.',
  },
  {
    from: 'workplace@northstar.test',
    subject: 'Quiet zone signage installed on Floor 5',
    body: 'Desks 5A–5H are designated phone-free focus seats during core hours.',
  },
  {
    from: 'hr-events@northstar.test',
    subject: 'Book club December pick announced',
    body: 'Optional meetup next Wednesday at 17:30 in the library nook.',
  },
  {
    from: 'digest@northstar.test',
    subject: 'Design system component release v3.4',
    body: 'Updated table density and tooltip tokens are now published in Storybook.',
  },
  {
    from: 'parking@northstar.test',
    subject: 'Shuttle timetable adjustment for rain',
    body: 'Caltrain morning connector vans may run 3–5 minutes behind during heavy rain.',
  },
  {
    from: 'pantry@northstar.test',
    subject: 'Espresso machine descaling complete',
    body: 'Both Floor 4 group heads are back in service after scheduled maintenance.',
  },
  {
    from: 'security@northstar.test',
    subject: 'Annual SOC 2 Type II field work concluded',
    body: 'External auditors completed sample collection with zero open workspace items.',
  },
  {
    from: 'alerts@cloudstatus.test',
    subject: 'Read-replica failover drill passed',
    body: 'Automated staging failover test completed in 19 seconds within SLA.',
  },
];

function shiftDate(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

/** Generate `count` deterministic routine emails dated across `today`..`today - 6` so older standing rules sit on later pages. */
export function buildInboxNoise(today: string, clientEmail: string, count: number): EmailMessage[] {
  const out: EmailMessage[] = [];
  for (let i = 0; i < count; i += 1) {
    const tpl = NOISE_TEMPLATES[i % NOISE_TEMPLATES.length]!;
    const dayOffset =
      i < 5 ? 0 : i < 12 ? -1 : i < 20 ? -2 : i < 28 ? -3 : i < 36 ? -4 : i < 44 ? -5 : -6;
    out.push({
      id: `noise_${i + 1}`,
      date: dayOffset === 0 ? today : shiftDate(today, dayOffset),
      from: tpl.from,
      to: [clientEmail],
      subject: tpl.subject,
      body: tpl.body,
      direction: 'inbound',
    });
  }
  return out;
}
