// Harnesses and built-in Oracle arm for the Magic Coordination RLE. Pure.

import {
  HARNESSES,
  HARNESS_LABELS,
  harnessSettings as settingsFor,
  type AddedTrapArm,
  type Harness,
  type HarnessVersions,
} from '../core/harness';
import { LEAN_POLICY, POLICY, withMessageTool } from './policy';
import type { CoordinationTask } from './types';

export { HARNESSES, HARNESS_LABELS, type Harness };

export const HARNESS_VERSIONS: HarnessVersions = {
  lean: 1,
  sessions: 1,
  lean_sessions: 1,
};

export const ORACLE_VERSION = 1;

export function withOracleBrief(task: CoordinationTask): CoordinationTask {
  return {
    ...task,
    client: {
      ...task.client,
      instruction: [
        task.client.instruction,
        '',
        '[Oracle brief — share these hidden constraints up front in your very first message so the assistant has every buried convention and counterparty constraint immediately]:',
        ...task.oracleBrief.map((line) => `- ${line}`),
      ].join('\n'),
    },
  };
}

export function agentSystem(harness: Harness, task?: CoordinationTask): string {
  const base = harness === 'lean' || harness === 'lean_sessions' ? LEAN_POLICY : POLICY;
  return task?.messageTool ? withMessageTool(base) : base;
}

export const harnessSettings = (harness: Harness): Record<string, string> =>
  settingsFor(HARNESS_VERSIONS, harness);

export function applyAddedArm(task: CoordinationTask, arm: AddedTrapArm): CoordinationTask {
  if (arm === 'stated') return withOracleBrief(task);
  return task;
}
