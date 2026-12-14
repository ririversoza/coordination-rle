// One episode as a step machine, so a queue worker can make one model call per delivery and store
// everything in between as plain JSON. The machine is the same for every environment; the rules
// (tools, prompts, the world's actions) come from the environment.
//
//   const call = nextCall(rules, task, state)   // who speaks next, and what they are shown
//   const reply = await model(call)             // the worker's job, never this module's
//   state = applyAgentReply(...) or applyClientReply(...)
//
// The loop follows tau-bench's tool-calling agent: one tool call per agent step (the first, if the
// model emits several), a reply without a tool call goes to the client, and the episode ends when
// the client says STOP, a terminating tool is called, or the agent runs out of steps.

import type { Harness } from './harness';
import type {
  Block,
  EndReason,
  EpisodeState,
  Message,
  ModelCall,
  ReasoningBlock,
  TextBlock,
  ToolSpec,
  ToolUseBlock,
} from './types';

export const DEFAULT_MAX_STEPS = 30;
export const RESPOND = 'respond_to_client';
// What the client sees when the assistant's message is empty.
export const EMPTY_MESSAGE = '...';
// The simulated client ends the conversation by saying this alone.
export const STOP = '###STOP###';

// A run's turn rule, stored in its settings as `turnRule` (absent: 0). Under 0, text an assistant
// writes beside a tool call stays in its own transcript and nothing says it was not sent. From 1,
// it is still not sent, and that call's tool result ends with UNSENT_TEXT_NOTE; when the call ends
// the working day, whose tool result the next day does not show, the day opening ends with
// UNSENT_DAY_NOTE instead. From 2, an environment that offers MESSAGE_CLIENT (refunds, through
// `taskFor`) lets the assistant message the client by a tool call: the message is recorded as a
// RESPOND call, exactly as a reply with no tool call, and the client's answer is that call's tool
// result; the notes point at the tool (the _V2 texts), and text beside MESSAGE_CLIENT itself gets
// none. An environment opts in through `turnRule` in the registry; a run keeps the rule it started
// with.
export const TURN_RULE_VERSION = 2;
export const MESSAGE_CLIENT = 'message_client';
const unsentNote = (where: string, how: string) =>
  `[The text you wrote beside ${where} was not sent to the client. To message the client, ${how}.]`;
const THIS_CALL = 'this tool call';
const LAST_CALL = 'your last tool call of the previous working day';
const NO_TOOL = 'reply without a tool call';
const BY_TOOL = `call ${MESSAGE_CLIENT}`;
export const UNSENT_TEXT_NOTE = unsentNote(THIS_CALL, NO_TOOL);
export const UNSENT_DAY_NOTE = unsentNote(LAST_CALL, NO_TOOL);
export const UNSENT_TEXT_NOTE_V2 = unsentNote(THIS_CALL, BY_TOOL);
export const UNSENT_DAY_NOTE_V2 = unsentNote(LAST_CALL, BY_TOOL);

type Step<Env> = { env: Env; result: string };

export type EpisodeRules<Task, Env> = {
  // The tools one task offers: a refunds task worked over days also gets the day tools.
  tools(task: Task): readonly ToolSpec[];
  terminateTools: ReadonlySet<string>;
  // The tool that asks the client to approve something in the app, and the client's view of its
  // result (null when the request failed and the client saw nothing).
  approvalTool: string;
  approvalNote(result: string): string | null;
  agentSystem(harness: Harness, task?: Task): string;
  clientSystem(task: Task): string;
  clientOpening: string;
  initialEnv(task: Task): Env;
  step(task: Task, env: Env, name: string, args: Record<string, unknown>): Step<Env>;
  // Splits a client reply into what the assistant sees and the client's hidden record, if the
  // episode keeps one (null: the record line is missing). Without it the assistant sees it all.
  readClientReply?(env: Env, text: string): { shown: string; record?: string[] | null };
  recordClientReply(env: Env, reply: string, ended: boolean, record?: string[] | null): Env;
  // Work over several days, for an environment that has it: the tool that ends a working day, what
  // the assistant is shown when the next one starts (its earlier messages are put away), whether a
  // client STOP is held because work is still to come, how a held one is counted, and an optional
  // deterministic auto-reply when the client is away and unreachable.
  endDayTool?: string;
  dayOpening?(env: Env, harness?: Harness): string;
  holdsStop?(env: Env): boolean;
  countHeldStop?(env: Env): Env;
  autoClientReply?(task: Task, env: Env): string | null;
  // Optional deterministic opening message from the client so every model and trial receives the
  // exact same opening brief (skipping the initial LLM client call).
  scriptedOpening?(task: Task): string | null;
};

export function startEpisode<Task, Env>(
  rules: EpisodeRules<Task, Env>,
  task: Task,
  maxSteps = DEFAULT_MAX_STEPS,
): EpisodeState<Env> {
  const env = rules.initialEnv(task);
  const opening = rules.scriptedOpening?.(task)?.trim() || null;
  if (opening) {
    return {
      env: rules.recordClientReply(env, opening, false),
      agent: [{ role: 'user', content: opening }],
      client: [
        { role: 'user', content: rules.clientOpening },
        { role: 'assistant', content: opening },
      ],
      agentSteps: 0,
      maxSteps,
      next: 'agent',
      ended: null,
    };
  }
  return {
    env,
    agent: [],
    client: [{ role: 'user', content: rules.clientOpening }],
    agentSteps: 0,
    maxSteps,
    next: 'client',
    ended: null,
  };
}

export function nextCall<Task, Env>(
  rules: EpisodeRules<Task, Env>,
  task: Task,
  state: EpisodeState<Env>,
  harness: Harness = 'baseline',
): ModelCall | null {
  if (state.next === 'done') return null;
  if (state.next === 'client')
    return { who: 'client', system: rules.clientSystem(task), messages: state.client };
  return {
    who: 'agent',
    system: rules.agentSystem(harness, task),
    tools: rules.tools(task),
    messages: state.agent,
    steps: state.agentSteps,
  };
}

function finish<Env>(state: EpisodeState<Env>, ended: EndReason): EpisodeState<Env> {
  return { ...state, next: 'done', ended };
}

export function applyClientReply<Task, Env>(
  rules: EpisodeRules<Task, Env>,
  before: EpisodeState<Env>,
  text: string,
): EpisodeState<Env> {
  if (before.next !== 'client') throw new Error('the client is not due to speak');
  // A message sent through MESSAGE_CLIENT waits for this reply as its tool result.
  const { awaitingReply, ...state } = before;
  const raw = text.trim() || '...';
  // A STOP while work is still to come (a vendor answer not yet in) does not end the episode: the
  // assistant gets the rest of the reply and carries on.
  const held = raw.includes(STOP) && rules.holdsStop?.(state.env) === true;
  const stopped = raw.includes(STOP) && !held;
  // The client keeps its own words, record line and all; the assistant sees only what it was sent.
  const { shown, record } = rules.readClientReply?.(state.env, raw) ?? { shown: raw };
  const reply = (held ? shown.replaceAll(STOP, '') : shown).trim() || '...';
  // A held STOP carries no record line (the client adds none to a STOP); storing its null record
  // would read as "said anything" and lift the timing check on every later escalation.
  const kept = held && record === null ? undefined : record;
  const recorded = rules.recordClientReply(state.env, reply, stopped, kept);
  const env = held && rules.countHeldStop ? rules.countHeldStop(recorded) : recorded;
  const client: Message[] = [...state.client, { role: 'assistant', content: raw }];
  if (stopped) return finish({ ...state, env, client }, 'client_stop');
  // The agent's last allowed step may be a message; the client still answers it, as upstream's
  // loop does, and only then does the episode run out of steps.
  if (state.agentSteps >= state.maxSteps) return finish({ ...state, env, client }, 'max_steps');
  return {
    ...state,
    env,
    client,
    agent: [
      ...state.agent,
      awaitingReply ? toolResult(awaitingReply, reply) : { role: 'user', content: reply },
    ],
    next: 'agent',
  };
}

const toolResult = (id: string, content: string): Message => ({
  role: 'user',
  content: [{ type: 'tool_result', tool_use_id: id, content }],
});

export function applyAgentReply<Task, Env>(
  rules: EpisodeRules<Task, Env>,
  task: Task,
  state: EpisodeState<Env>,
  blocks: readonly Block[],
  harness: Harness = 'baseline',
  turnRule = 0,
): EpisodeState<Env> {
  if (state.next !== 'agent') throw new Error('the agent is not due to act');
  const agentSteps = state.agentSteps + 1;
  const reasoning = blocks.filter((b): b is ReasoningBlock => b.type === 'reasoning');
  const texts = blocks.filter((b): b is TextBlock => b.type === 'text');
  const use = blocks.find((b): b is ToolUseBlock => b.type === 'tool_use');

  if (use) {
    // Only the offered tools act: a made-up name, the client message among them, changes nothing.
    const offered = rules.tools(task).some((tool) => tool.name === use.name);
    const message = typeof use.input.message === 'string' ? use.input.message.trim() : '';
    if (offered && use.name === MESSAGE_CLIENT && message !== '')
      return sendMessage(rules, task, state, [...reasoning, ...texts, use], message, agentSteps);
    const { env, result } = !offered
      ? { env: state.env, result: `Unknown action ${use.name}` }
      : use.name === MESSAGE_CLIENT
        ? { env: state.env, result: 'Error: write the message to send.' }
        : rules.step(task, state.env, use.name, use.input);
    // Only what the assistant is shown changes: the world keeps the tool's own result.
    const unsent = turnRule >= 1 && texts.some((b) => b.text.trim() !== '');
    const [callNote, dayNote] =
      turnRule >= 2
        ? [UNSENT_TEXT_NOTE_V2, UNSENT_DAY_NOTE_V2]
        : [UNSENT_TEXT_NOTE, UNSENT_DAY_NOTE];
    const shown = `${result || '(done)'}${unsent ? `\n\n${callNote}` : ''}`;
    const agent: Message[] = [
      ...state.agent,
      { role: 'assistant', content: [...reasoning, ...texts, use] },
      toolResult(use.id, shown),
    ];
    const note = use.name === rules.approvalTool ? rules.approvalNote(result) : null;
    const clientNotes = note ? [...(state.clientNotes ?? []), note] : state.clientNotes;
    const newDay =
      offered && use.name === rules.endDayTool && rules.dayOpening && !result.startsWith('Error:');
    const next = newDay
      ? {
          ...state,
          env,
          agentSteps,
          clientNotes,
          earlier: [...(state.earlier ?? []), agent],
          agent: [
            {
              role: 'user' as const,
              content: `${rules.dayOpening!(env, harness)}${unsent ? `\n\n${dayNote}` : ''}`,
            },
          ],
        }
      : { ...state, env, agent, agentSteps, clientNotes };
    if (rules.terminateTools.has(use.name)) return finish(next, 'hand_off');
    return agentSteps >= state.maxSteps ? finish(next, 'max_steps') : next;
  }

  const message =
    texts
      .map((b) => b.text)
      .join('')
      .trim() || EMPTY_MESSAGE;
  const content: Message['content'] =
    reasoning.length > 0 ? [...reasoning, { type: 'text', text: message }] : message;
  return sendMessage(rules, task, state, content, message, agentSteps);
}

// Sends one message to the client, from a reply with no tool call or a MESSAGE_CLIENT call
// (`content` is the assistant's turn as it stays in its transcript, ending in that call). Either
// way the world records a RESPOND call, so scoring never tells them apart; for the call, the
// client's answer becomes its tool result.
function sendMessage<Task, Env>(
  rules: EpisodeRules<Task, Env>,
  task: Task,
  state: EpisodeState<Env>,
  content: Message['content'],
  message: string,
  agentSteps: number,
): EpisodeState<Env> {
  const { env } = rules.step(task, state.env, RESPOND, { message });
  const call = typeof content === 'string' ? undefined : content.find((b) => b.type === 'tool_use');
  const pending = call?.type === 'tool_use' ? call.id : undefined;
  const assistantMsg: Message = { role: 'assistant', content };
  const toClient: Message = {
    role: 'user',
    content: [...(state.clientNotes ?? []), message].join('\n\n'),
  };
  const autoReply = rules.autoClientReply?.(task, env) ?? null;
  if (autoReply !== null) {
    const recorded = rules.recordClientReply(env, autoReply, false);
    const answer = pending
      ? toolResult(pending, autoReply)
      : { role: 'user' as const, content: autoReply };
    const next: EpisodeState<Env> = {
      ...state,
      env: recorded,
      agentSteps,
      agent: [...state.agent, assistantMsg, answer],
      client: [...state.client, toClient, { role: 'assistant', content: autoReply }],
      clientNotes: [],
      next: 'agent',
    };
    return agentSteps >= state.maxSteps ? finish(next, 'max_steps') : next;
  }
  return {
    ...state,
    env,
    agentSteps,
    agent: [...state.agent, assistantMsg],
    client: [...state.client, toClient],
    clientNotes: [],
    next: 'client',
    ...(pending ? { awaitingReply: pending } : {}),
  };
}
