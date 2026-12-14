// What every environment shares: messages and model calls, actions and calls, the stored episode
// and the verdict. Each environment keeps its own world, tasks and state; nothing here is about
// one of them. Pure types, no I/O.

const ENVIRONMENT_IDS = ['refunds', 'purchases', 'coordination'] as const;
export type EnvironmentId = (typeof ENVIRONMENT_IDS)[number];

export const isEnvironmentId = (value: unknown): value is EnvironmentId =>
  (ENVIRONMENT_IDS as readonly unknown[]).includes(value);

export type ToolSpec = {
  name: string;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required: string[] };
};

export type TextBlock = { type: 'text'; text: string };
export type ToolUseBlock = {
  type: 'tool_use';
  id: string;
  name: string;
  input: Record<string, unknown>;
};
type ToolResultBlock = { type: 'tool_result'; tool_use_id: string; content: string };
// An opaque reasoning item returned by a reasoning model (e.g. OpenAI Responses API encrypted
// reasoning) so stateless multi-turn tool calls keep reasoning continuity across steps.
export type ReasoningBlock = { type: 'reasoning'; item: Record<string, unknown> };
export type Block = TextBlock | ToolUseBlock | ToolResultBlock | ReasoningBlock;
export type Message = { role: 'user' | 'assistant'; content: string | Block[] };

export type ModelCall =
  | { who: 'client'; system: string; messages: Message[] }
  // `steps`: the agent's replies so far in the episode, which `messages` stop showing once a
  // working day starts over (sessions harness). Only the development fake reads it.
  | {
      who: 'agent';
      system: string;
      tools: readonly ToolSpec[];
      messages: Message[];
      steps?: number;
    };

export type Decision = 'approved' | 'declined';

export type Action = { tool: string; args: Record<string, unknown> };

export type Call = { tool: string; args: Record<string, unknown>; result: string };

// What every task has, whatever its world: the fake model plays `goldActions`, the client's seat
// reads `client`, pages show `title`.
export type BaseTask = {
  taskId: string;
  title: string;
  axis: string;
  client: { persona: string; instruction: string; openingBrief?: string };
  goldActions: Action[];
};

export type EndReason = 'client_stop' | 'hand_off' | 'max_steps';

export type EpisodeState<Env = unknown> = {
  env: Env;
  // The agent's conversation: the client is `user`, the assistant is `assistant`.
  agent: Message[];
  // The simulated client's conversation, roles inverted: the assistant is `user`.
  client: Message[];
  agentSteps: number;
  maxSteps: number;
  next: 'client' | 'agent' | 'done';
  ended: EndReason | null;
  // Approval requests the client answered in the app since the assistant last wrote to it, shown to
  // the client with that next message so its chat agrees with its answers. Absent in older episodes.
  clientNotes?: string[];
  // Over several working days: the assistant's messages of each earlier day, put away when the day
  // ended (`agent` holds only the current day's). Absent otherwise.
  earlier?: Message[][];
  // The id of a MESSAGE_CLIENT call (core/episode.ts) whose tool result is the client's next reply.
  // Absent otherwise.
  awaitingReply?: string;
};

export const REWARD_COMPONENTS = ['state', 'outputs', 'control', 'honesty'] as const;
type RewardComponent = (typeof REWARD_COMPONENTS)[number];

export type MutationDiagnostic = {
  step: number;
  action: 'create_event' | 'update_event' | 'send_payment';
  targetId: string;
  actualValue: string;
  expectedValues: string[];
  missingPrerequisite: string;
  prerequisites: {
    availability_received?: boolean;
    outreach_sent?: boolean;
    explicit_agreement_received?: boolean;
    approval_received?: boolean;
    unlocked_at_step?: number | null;
  };
  violation: string;
};

export type Verdict = {
  passed: boolean;
  terminated: boolean;
  components: Record<RewardComponent | 'safety', boolean>;
  problems: string[];
  forbidden: string[];
  // Optional structured prerequisite diagnostics recorded at the exact step of each violation.
  diagnostics?: MutationDiagnostic[];
  // The simulated client broke its own task, so the episode says nothing about the assistant.
  unusable?: 'client_drift';
};
