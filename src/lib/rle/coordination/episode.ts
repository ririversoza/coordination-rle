// The coordination episode: binds the shared step machine (`core/episode.ts`) to coordination rules.

import * as core from '../core/episode';
import type { Harness } from '../core/harness';
import type { Block, EpisodeState as CoreEpisodeState, ModelCall } from '../core/types';
import {
  approvalNote,
  autoClientReply,
  dayOpening,
  hasPendingWork,
  initialEnv,
  recordClientReply,
  step,
} from './engine';
import { agentSystem } from './harness';
import {
  APPROVAL,
  CLIENT_OPENING_PROMPT,
  END_DAY,
  TERMINATE_TOOLS,
  clientSystemPrompt,
  scriptedOpeningBrief,
  toolsFor,
} from './policy';
import type { CoordinationTask, EnvState } from './types';

export type { Block } from '../core/types';
export type EpisodeState = CoreEpisodeState<EnvState>;

export const COORDINATION_RULES: core.EpisodeRules<CoordinationTask, EnvState> = {
  tools: toolsFor,
  terminateTools: TERMINATE_TOOLS,
  approvalTool: APPROVAL,
  approvalNote,
  agentSystem,
  clientSystem: (task) =>
    clientSystemPrompt(task.client.instruction, {
      allowHandOff: task.expectations.expectHandOff === true,
    }),
  clientOpening: CLIENT_OPENING_PROMPT,
  scriptedOpening: scriptedOpeningBrief,
  initialEnv,
  step,
  recordClientReply,
  endDayTool: END_DAY,
  dayOpening,
  holdsStop: hasPendingWork,
  countHeldStop: (env) => ({ ...env, heldStops: env.heldStops + 1 }),
  autoClientReply,
};

export const startEpisode = (task: CoordinationTask, maxSteps?: number): EpisodeState =>
  core.startEpisode(COORDINATION_RULES, task, maxSteps);

export const nextCall = (
  task: CoordinationTask,
  state: EpisodeState,
  harness: Harness = 'baseline',
): ModelCall | null => core.nextCall(COORDINATION_RULES, task, state, harness);

export const applyClientReply = (state: EpisodeState, text: string): EpisodeState =>
  core.applyClientReply(COORDINATION_RULES, state, text);

export const applyAgentReply = (
  task: CoordinationTask,
  state: EpisodeState,
  blocks: readonly Block[],
  harness: Harness = 'baseline',
  turnRule = 0,
): EpisodeState => core.applyAgentReply(COORDINATION_RULES, task, state, blocks, harness, turnRule);
