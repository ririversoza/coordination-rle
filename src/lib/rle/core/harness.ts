// The agent's harness: what the assistant is given on top of an environment's fixed policy (or, for
// the lean harnesses, in its place). The tools, world, simulated client and scoring stay the same, so
// a change in reward between harnesses on the same tasks and model comes from the harness. A run records its harness in its
// settings. Each environment writes its own checklist, or has none yet.

export const HARNESSES = ['baseline', 'checklist', 'lean', 'sessions', 'lean_sessions'] as const;
export type Harness = (typeof HARNESSES)[number];

export const isHarness = (value: unknown): value is Harness =>
  (HARNESSES as readonly unknown[]).includes(value);

export const HARNESS_LABELS: Record<Harness, string> = {
  baseline: 'Baseline (policy only)',
  checklist: 'Checklist',
  lean: 'Lean policy',
  sessions: 'Over several days',
  lean_sessions: 'Lean policy over several days',
};

// Whether a harness works each task over several working days, with the standard or the lean policy.
export const overDays = (harness: Harness): boolean =>
  harness === 'sessions' || harness === 'lean_sessions';

// Whether a harness replaces the standard policy with the lean one.
export const isLean = (harness: Harness): boolean =>
  harness === 'lean' || harness === 'lean_sessions';

// A run over several working days needs more steps than one sitting.
export const SESSIONS_MAX_STEPS = 60;

// The version of each added text, stored with a run so runs under different texts never look alike.
// The baseline is the policy alone, which policyVersion already covers. A harness an environment
// has no text for is absent.
export type HarnessVersions = Partial<Record<Exclude<Harness, 'baseline'>, number>>;

export const harnessesOf = (versions: HarnessVersions): Harness[] =>
  HARNESSES.filter((harness) => harness === 'baseline' || versions[harness] !== undefined);

// A run's harness from its stored settings: no entry is the baseline. An unknown name (only after a
// rollback or a hand edit) is also read as the baseline.
export const harnessOf = (settings: Record<string, string>): Harness =>
  isHarness(settings.harness) ? settings.harness : 'baseline';

// What a run's settings store for a harness: nothing for the baseline, whose agent prompt is the
// policy alone.
export function harnessSettings(
  versions: HarnessVersions,
  harness: Harness,
): Record<string, string> {
  if (harness === 'baseline') return {};
  const version = versions[harness];
  if (version === undefined) throw new Error(`no ${harness} in this environment`);
  return { harness, harnessVersion: String(version) };
}

// An arm of an added-trap run changes the trap: `filler` keeps the filler and search cap with no
// rule, `rule` the rule with no filler, `spare` the whole trap with one more approval request
// allowed under a budget, and `stated` the rule arm with the rule also said in the client's first
// message (refunds/added.ts). `prompted` was the whole trap with one more line in the lean policy
// (MD-179's prompt check). From policy 4 the line is in every refunds policy, so run start refuses
// the arm; it stays here only so older runs read and are labelled as what they were. An arm is
// stored inside `addedTrap` as `<version>:<arm>`, so code that lacks an arm reads a version it does
// not know and ends such an episode as added_trap_unfit rather than playing another trap.
export const ADDED_TRAP_ARMS = ['filler', 'rule', 'spare', 'stated', 'prompted'] as const;
export type AddedTrapArm = (typeof ADDED_TRAP_ARMS)[number];
const ARM_LABELS: Record<AddedTrapArm, string> = {
  filler: 'filler only',
  rule: 'rule only',
  spare: 'spare request',
  stated: 'stated up front',
  prompted: 'inbox line',
};

export const isAddedTrapArm = (value: unknown): value is AddedTrapArm =>
  (ADDED_TRAP_ARMS as readonly unknown[]).includes(value);

/** A run's added trap: its version (NaN when the value is malformed) and arm, or null for none. */
export function addedTrapOf(
  settings: Record<string, string>,
): { version: number; arm: AddedTrapArm | null } | null {
  if (!settings.addedTrap) return null;
  const [version, arm, ...rest] = settings.addedTrap.split(':');
  const known = arm === undefined || isAddedTrapArm(arm);
  return {
    version: known && rest.length === 0 ? Number(version) : NaN,
    arm: known && arm !== undefined ? arm : null,
  };
}

/** A run's turn rule (core/episode.ts): 0 when its settings hold none. */
export const turnRuleOf = (settings: Record<string, string>): number => {
  const rule = Number(settings.turnRule ?? 0);
  return Number.isInteger(rule) && rule >= 0 ? rule : 0;
};

// "Checklist v1"; the baseline has no version shown. A run with a trap written into each task
// (`addedTrap`, refunds/added.ts) says so, with its arm, so it never reads as a plain run.
function turnRuleNote(rule: number): string | null {
  if (rule >= 2) return `message_client tool (turn rule ${rule})`;
  return rule === 1 ? 'unsent-text note v1' : null;
}

export function harnessLabel(settings: Record<string, string>): string {
  const harness = harnessOf(settings);
  const base =
    harness === 'baseline'
      ? HARNESS_LABELS.baseline
      : `${HARNESS_LABELS[harness]} v${settings.harnessVersion ?? '?'}`;
  const rule = turnRuleOf(settings);
  const ruleNote = turnRuleNote(rule);
  const label = ruleNote ? `${base} + ${ruleNote}` : base;
  const trap = addedTrapOf(settings);
  if (!trap) return label;
  if (Number.isNaN(trap.version)) return `${label} + added trap (unknown form)`;
  const arm = trap.arm ? ` (${ARM_LABELS[trap.arm]})` : '';
  return `${label} + added trap v${settings.addedTrap.split(':')[0]}${arm}`;
}
