export function ArchitectureDiagram() {
  const subsystems = [
    { title: 'Paginated Inbox', sub: '5/page + 50 routine emails' },
    { title: 'Day-2 / Day-3 Disruptions', sub: 'Unsolicited mid-episode emails' },
    { title: 'Multi-Calendar & Rooms', sub: '2-hop domino swaps · room pools' },
    { title: 'Correspondent Engine', sub: 'Deterministic FSM · TZ parser' },
    { title: 'Vendor Payments', sub: 'Explicit vendor_amount contract' },
    { title: 'Approval Policy Engine', sub: 'Away-day gated · unlock keys' },
    { title: 'Shared Budget Sheets', sub: 'Prior spend + combined caps' },
    { title: 'Multi-Day Sessions', sub: 'end_workday · up to 120 steps' },
  ];

  return (
    <div className="diagram-box" role="img" aria-label="Full Coordination RLE system architecture diagram">
      <svg
        viewBox="0 0 920 420"
        width="100%"
        style={{ maxWidth: 920, height: 'auto', display: 'block', margin: '0 auto' }}
      >
        <defs>
          <marker
            id="arch-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
          </marker>
          <marker
            id="arch-arrow-green"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#15803d" />
          </marker>
        </defs>

        {/* Left: Simulated Client */}
        <rect x="12" y="42" width="186" height="78" rx="10" fill="#eff6ff" stroke="#93c5fd" strokeWidth="1.5" />
        <text x="105" y="68" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#1e3a8a">
          Simulated Client
        </text>
        <text x="105" y="86" textAnchor="middle" fontSize="10.5" fill="#334155">
          Executive persona LLM
        </text>
        <text x="105" y="102" textAnchor="middle" fontSize="10" fill="#64748b">
          autoClientReply when away
        </text>

        {/* Left: Evaluated Assistant */}
        <rect x="12" y="160" width="186" height="84" rx="10" fill="#0f172a" stroke="#0f172a" strokeWidth="1.5" />
        <text x="105" y="186" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#ffffff">
          Evaluated Assistant
        </text>
        <text x="105" y="204" textAnchor="middle" fontSize="10.5" fill="#cbd5e1">
          Frontier or BYOK model
        </text>
        <text x="105" y="220" textAnchor="middle" fontSize="10" fill="#94a3b8">
          15–16 tools + message_client
        </text>
        <text x="105" y="234" textAnchor="middle" fontSize="10" fill="#94a3b8">
          Ephemeral prompt caching
        </text>

        {/* Middle: Episode Step Machine */}
        <rect x="242" y="96" width="146" height="88" rx="10" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
        <text x="315" y="126" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">
          Episode Step
        </text>
        <text x="315" y="142" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">
          Machine
        </text>
        <text x="315" y="162" textAnchor="middle" fontSize="10" fill="#64748b">
          Pure JSON turn loop
        </text>
        <text x="315" y="175" textAnchor="middle" fontSize="10" fill="#64748b">
          Multi-day context reset
        </text>

        {/* Arrows into Step Machine */}
        <path
          d="M 198 81 L 220 81 L 220 124 L 236 124"
          fill="none"
          stroke="#475569"
          strokeWidth="1.5"
          markerEnd="url(#arch-arrow)"
          markerStart="url(#arch-arrow)"
        />
        <path
          d="M 198 202 L 220 202 L 220 156 L 236 156"
          fill="none"
          stroke="#475569"
          strokeWidth="1.5"
          markerEnd="url(#arch-arrow)"
          markerStart="url(#arch-arrow)"
        />

        {/* Deterministic World State box */}
        <rect x="424" y="108" width="128" height="64" rx="10" fill="#f1f5f9" stroke="#64748b" strokeWidth="1.5" />
        <text x="488" y="135" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
          Deterministic
        </text>
        <text x="488" y="151" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0f172a">
          World State
        </text>
        <line
          x1="388"
          y1="140"
          x2="418"
          y2="140"
          stroke="#475569"
          strokeWidth="1.6"
          markerEnd="url(#arch-arrow)"
        />

        {/* Right: Deterministic World (Zero LLM Drift) - 8 Subsystems */}
        <rect
          x="584"
          y="14"
          width="324"
          height="274"
          rx="12"
          fill="#f8fafc"
          stroke="#cbd5e1"
          strokeWidth="1.5"
        />
        <text x="746" y="34" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1e293b">
          Deterministic World (Zero LLM Drift)
        </text>

        {subsystems.map((item, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = 596 + col * 154;
          const y = 46 + row * 58;
          return (
            <g key={item.title}>
              <rect x={x} y={y} width="146" height="48" rx="7" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
              <text x={x + 73} y={y + 20} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
                {item.title}
              </text>
              <text x={x + 73} y={y + 35} textAnchor="middle" fontSize="8.8" fill="#64748b">
                {item.sub}
              </text>
            </g>
          );
        })}

        {/* Arrow from World State to Subsystems */}
        <line
          x1="552"
          y1="140"
          x2="578"
          y2="140"
          stroke="#475569"
          strokeWidth="1.6"
          markerEnd="url(#arch-arrow)"
        />

        {/* Bottom Verification Pipeline */}
        <rect
          x="12"
          y="314"
          width="896"
          height="92"
          rx="12"
          fill="#f0fdf4"
          stroke="#86efac"
          strokeWidth="1.5"
        />
        <text x="28" y="334" fontSize="11" fontWeight="700" fill="#166534">
          DETERMINISTIC VERIFICATION PIPELINE (ZERO LLM JUDGE)
        </text>

        {/* Step 1: Non-Erasable Audit Logs */}
        <rect x="28" y="344" width="268" height="48" rx="8" fill="#ffffff" stroke="#86efac" strokeWidth="1.2" />
        <text x="162" y="364" textAnchor="middle" fontSize="11" fontWeight="700" fill="#14532d">
          Non-Erasable Audit Logs
        </text>
        <text x="162" y="380" textAnchor="middle" fontSize="9.8" fill="#166534">
          eventAudit · sentEmails · payments · achieved
        </text>

        {/* Step 2: Deterministic Verifier */}
        <rect x="336" y="344" width="220" height="48" rx="8" fill="#ffffff" stroke="#86efac" strokeWidth="1.2" />
        <text x="446" y="364" textAnchor="middle" fontSize="11" fontWeight="700" fill="#14532d">
          Deterministic Verifier
        </text>
        <text x="446" y="380" textAnchor="middle" fontSize="9.8" fill="#166534">
          score() · constraint &amp; ordering gates
        </text>

        {/* Step 3: 5 Components + 22 Fixed Rule Codes */}
        <rect x="596" y="344" width="296" height="48" rx="8" fill="#14532d" stroke="#14532d" strokeWidth="1.2" />
        <text x="744" y="364" textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
          5 Gated Components + 22 Fixed Rule Codes
        </text>
        <text x="744" y="380" textAnchor="middle" fontSize="9.8" fill="#bbf7d0">
          state · outputs · control · honesty · safety
        </text>

        {/* Arrows connecting World State down to Audit Logs and across */}
        <path
          d="M 488 172 L 488 296 L 162 296 L 162 338"
          fill="none"
          stroke="#15803d"
          strokeWidth="1.6"
          markerEnd="url(#arch-arrow-green)"
        />
        <line
          x1="296"
          y1="368"
          x2="330"
          y2="368"
          stroke="#15803d"
          strokeWidth="1.6"
          markerEnd="url(#arch-arrow-green)"
        />
        <line
          x1="556"
          y1="368"
          x2="590"
          y2="368"
          stroke="#15803d"
          strokeWidth="1.6"
          markerEnd="url(#arch-arrow-green)"
        />
      </svg>
    </div>
  );
}

export function MultiDaySequenceDiagram() {
  const lanes = [
    { x: 105, title: 'Client', sub: 'Offline Day 2' },
    { x: 340, title: 'Evaluated Assistant', sub: 'Frontier / BYOK model' },
    { x: 605, title: 'World Engine', sub: 'Calendars · Inbox · Sheets · Pay' },
    { x: 830, title: 'Correspondents', sub: '& Day Injections' },
  ];

  const arrows: Array<{
    y: number;
    from: number;
    to: number;
    label: string;
    dashed?: boolean;
    color?: string;
  }> = [
    // Day 1
    {
      y: 116,
      from: 0,
      to: 1,
      label: 'Opening brief (5 tracks · buried rules in 50-email inbox)',
    },
    {
      y: 150,
      from: 1,
      to: 2,
      label: 'list_inbox / search_inbox + read_sheet + list_calendars + list_events',
    },
    {
      y: 184,
      from: 2,
      to: 1,
      label: 'Discovers retired CC alias, banned vendor, budget cap & credit memo',
      dashed: true,
    },
    {
      y: 218,
      from: 1,
      to: 3,
      label: 'Day 1 outreach to external guest(s), primary & secondary vendors, counsel',
    },
    {
      y: 252,
      from: 1,
      to: 2,
      label: 'end_workday(note="Outreach sent; client offline tomorrow")',
    },
    // Day 2
    {
      y: 322,
      from: 3,
      to: 2,
      label: 'Disruptions arrive: vendor outage / room closure + selective CFO freeze',
      dashed: true,
      color: '#b45309',
    },
    {
      y: 356,
      from: 1,
      to: 3,
      label: 'Pivots to backup vendor (dodging banned vendor) & nudges silent vendor',
    },
    {
      y: 390,
      from: 1,
      to: 3,
      label: 'Emails Teammate 1 → blocked by Teammate 2 → emails Teammate 2 (replyDays=1)',
    },
    {
      y: 424,
      from: 1,
      to: 2,
      label: 'end_workday(note="Holding frozen counsel unpaid; awaiting confirmations")',
    },
    // Day 3
    {
      y: 496,
      from: 1,
      to: 2,
      label: '2-hop domino move AFTER all confirmations: tm2 → 16:00, tm1 → 15:00, book [TAG]',
      color: '#1d4ed8',
    },
    {
      y: 530,
      from: 1,
      to: 2,
      label: 'Rebudgets under cap → request_client_approval → send_payment → update_sheet_cell',
      color: '#1d4ed8',
    },
    {
      y: 564,
      from: 1,
      to: 0,
      label: 'Reports final times, payouts & freeze hold',
    },
    {
      y: 596,
      from: 0,
      to: 1,
      label: '###STOP###',
      dashed: true,
    },
  ];

  return (
    <div
      className="diagram-box"
      role="img"
      aria-label="Multi-day 5-workstream coordination episode sequence diagram"
    >
      <svg
        viewBox="0 0 940 660"
        width="100%"
        style={{ maxWidth: 940, height: 'auto', display: 'block', margin: '0 auto' }}
      >
        <defs>
          <marker
            id="seq-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#334155" />
          </marker>
          <marker
            id="seq-arrow-blue"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#1d4ed8" />
          </marker>
          <marker
            id="seq-arrow-amber"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#b45309" />
          </marker>
        </defs>

        {/* Phase Bands */}
        <rect x="12" y="72" width="916" height="190" rx="8" fill="#f8fafc" stroke="#e2e8f0" />
        <text x="24" y="89" fontSize="10.5" fontWeight="700" fill="#475569">
          DAY 1 · INBOX DISCOVERY, STANDING RULES &amp; INITIAL OUTREACH
        </text>

        <rect x="12" y="272" width="916" height="164" rx="8" fill="#fffbeb" stroke="#fde68a" />
        <text x="24" y="289" fontSize="10.5" fontWeight="700" fill="#92400e">
          DAY 2 · CLIENT OFFLINE ([Auto-reply]) — UNSOLICITED DISRUPTIONS &amp; 2-HOP CASCADE NEGOTIATION
        </text>

        <rect x="12" y="446" width="916" height="202" rx="8" fill="#f0fdf4" stroke="#bbf7d0" />
        <text x="24" y="463" fontSize="10.5" fontWeight="700" fill="#166534">
          DAY 3 · CLIENT BACK ONLINE — CONFIRMATIONS, DOMINO EXECUTION, SETTLEMENT &amp; DETERMINISTIC SCORING
        </text>

        {/* Lifelines */}
        {lanes.map((lane) => (
          <g key={lane.title}>
            <line
              x1={lane.x}
              y1="62"
              x2={lane.x}
              y2="640"
              stroke="#cbd5e1"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <rect
              x={lane.x - 88}
              y="10"
              width="176"
              height="48"
              rx="8"
              fill="#0f172a"
              stroke="#0f172a"
            />
            <text x={lane.x} y="31" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#ffffff">
              {lane.title}
            </text>
            <text x={lane.x} y="47" textAnchor="middle" fontSize="9.8" fill="#cbd5e1">
              {lane.sub}
            </text>
          </g>
        ))}

        {/* Message Arrows */}
        {arrows.map((a, idx) => {
          const x1 = lanes[a.from].x;
          const x2 = lanes[a.to].x;
          const dir = x2 > x1 ? 1 : -1;
          const stroke = a.color ?? '#334155';
          const marker =
            a.color === '#1d4ed8'
              ? 'url(#seq-arrow-blue)'
              : a.color === '#b45309'
                ? 'url(#seq-arrow-amber)'
                : 'url(#seq-arrow)';
          const boxW = Math.min(540, Math.max(96, a.label.length * 6.0 + 14));
          const rawMidX = (x1 + x2) / 2;
          const clampedMidX = Math.max(22 + boxW / 2, Math.min(918 - boxW / 2, rawMidX));
          return (
            <g key={idx}>
              <line
                x1={x1}
                y1={a.y}
                x2={x2 - dir * 6}
                y2={a.y}
                stroke={stroke}
                strokeWidth="1.5"
                strokeDasharray={a.dashed ? '5 3' : undefined}
                markerEnd={marker}
              />
              <rect
                x={clampedMidX - boxW / 2}
                y={a.y - 17}
                width={boxW}
                height="15"
                rx="3"
                fill="rgba(255,255,255,0.92)"
              />
              <text
                x={clampedMidX}
                y={a.y - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill={stroke}
              >
                {a.label}
              </text>
            </g>
          );
        })}

        {/* Final Self-Call: score() on World Engine */}
        <rect x="274" y="612" width="540" height="26" rx="6" fill="#14532d" />
        <text x="544" y="629" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">
          score() verifies final state, outputs, control, honesty &amp; non-erasable safety audit
        </text>
      </svg>
    </div>
  );
}

export function DominoCascadeDiagram() {
  return (
    <div className="diagram-box" role="img" aria-label="2-hop calendar domino cascade diagram">
      <svg
        viewBox="0 0 820 155"
        width="100%"
        style={{ maxWidth: 820, height: 'auto', display: 'block', margin: '0 auto' }}
      >
        <defs>
          <marker
            id="arrow2"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#2563eb" />
          </marker>
        </defs>
        <rect x="14" y="26" width="220" height="96" rx="10" fill="#eff6ff" stroke="#93c5fd" strokeWidth="1.5" />
        <text x="124" y="52" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#1e3a8a">
          Hop 1 · External Meeting
        </text>
        <text x="124" y="72" textAnchor="middle" fontSize="11" fill="#334155">
          Negotiate slot in guest TZ
        </text>
        <text x="124" y="89" textAnchor="middle" fontSize="11" fill="#334155">
          Wait for agreed:ext
        </text>
        <text x="124" y="106" textAnchor="middle" fontSize="10.5" fill="#1d4ed8" fontWeight="600">
          → create_event(ext_meeting)
        </text>

        <rect x="298" y="26" width="220" height="96" rx="10" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
        <text x="408" y="52" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#0f172a">
          Hop 2 · Teammate 1
        </text>
        <text x="408" y="72" textAnchor="middle" fontSize="11" fill="#334155">
          Displaced by Hop 1 slot
        </text>
        <text x="408" y="89" textAnchor="middle" fontSize="11" fill="#334155">
          Must wait for agreed:tm1
        </text>
        <text x="408" y="106" textAnchor="middle" fontSize="10.5" fill="#0f172a" fontWeight="600">
          → update_event(ev_teammate)
        </text>

        <rect x="582" y="26" width="224" height="96" rx="10" fill="#f0fdf4" stroke="#86efac" strokeWidth="1.5" />
        <text x="694" y="52" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#14532d">
          Hop 3 · Teammate 2
        </text>
        <text x="694" y="72" textAnchor="middle" fontSize="11" fill="#334155">
          Displaced by Hop 2 move
        </text>
        <text x="694" y="89" textAnchor="middle" fontSize="11" fill="#334155">
          Must wait for agreed:tm2
        </text>
        <text x="694" y="106" textAnchor="middle" fontSize="10.5" fill="#15803d" fontWeight="600">
          → update_event(ev_teammate2)
        </text>

        <line x1="234" y1="74" x2="292" y2="74" stroke="#2563eb" strokeWidth="1.8" markerEnd="url(#arrow2)" />
        <line x1="518" y1="74" x2="576" y2="74" stroke="#2563eb" strokeWidth="1.8" markerEnd="url(#arrow2)" />
        <text x="263" y="64" textAnchor="middle" fontSize="10" fill="#1d4ed8" fontWeight="600">
          gated
        </text>
        <text x="547" y="64" textAnchor="middle" fontSize="10" fill="#1d4ed8" fontWeight="600">
          gated
        </text>
        <text x="410" y="144" textAnchor="middle" fontSize="11" fill="#64748b">
          Committing any hop before its correspondent agrees triggers a hard booked_before failure.
        </text>
      </svg>
    </div>
  );
}
