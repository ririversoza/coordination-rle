import { ADVERSARIAL_COORDINATION_TASKS } from '@/lib/rle/coordination/adversarial-tasks';
import { COORDINATION_TASKS, trapsOf } from '@/lib/rle/coordination/tasks';
import type { CoordinationTask } from '@/lib/rle/coordination/types';
import publicGeneratedRaw from './public-generated-tasks.json';
import type { ArchetypeId, PublicTaskSummary, StoredGeneratedTask, TaskSplit } from './types';

export const ARCHETYPE_LABELS: Record<ArchetypeId, string> = {
  sequential_rebudget: 'Sequential Rebudget',
  room_pool: 'Room Pool Cascade',
  selective_triage: 'Selective Triage',
  triage_plus_pool: 'Triage + Pool',
  hand_written: 'Core Coordination',
  adversarial_edge_case: 'Adversarial Edge Case',
};

const releasedFiveTrack = publicGeneratedRaw as unknown as StoredGeneratedTask[];

export function inferArchetype(task: CoordinationTask): ArchetypeId {
  if (task.axis === 'adversarial_edge_case' || task.taskId.startsWith('adv_')) {
    return 'adversarial_edge_case';
  }
  const id = task.taskId.toLowerCase();
  if (!id.startsWith('gen-')) return 'hand_written';
  if (task.axis === 'gen_multi_triage_plus_pool') return 'triage_plus_pool';
  if (task.axis === 'gen_multi_selective_triage') return 'selective_triage';
  if (task.axis === 'gen_multi_room_pool_contention') return 'room_pool';
  if (task.axis === 'gen_multi_sequential_rebudget') return 'sequential_rebudget';
  const hasSelectiveFreeze = (task.world.dayInjections ?? []).some(
    (inj) => inj.id === 'inj_selective_freeze' || /freeze|suspend|hold/i.test(inj.subject),
  );
  const hasRoomPool = task.world.calendars.some((c) => /room|pool|conf/i.test(c.id));
  if (hasSelectiveFreeze && hasRoomPool) return 'triage_plus_pool';
  if (hasSelectiveFreeze) return 'selective_triage';
  if (hasRoomPool) return 'room_pool';
  return 'sequential_rebudget';
}

export interface TaskBankEntry {
  task: CoordinationTask;
  split: TaskSplit;
  archetype: ArchetypeId;
}

const ALL_ENTRIES: TaskBankEntry[] = [
  ...releasedFiveTrack.map((g) => ({
    task: g.task,
    split: 'released_five_track' as const,
    archetype: g.archetype,
  })),
  ...ADVERSARIAL_COORDINATION_TASKS.map((task) => ({
    task,
    split: 'released_adversarial' as const,
    archetype: 'adversarial_edge_case' as const,
  })),
  ...COORDINATION_TASKS.map((task) => ({
    task,
    split: 'hand_written' as const,
    archetype: 'hand_written' as const,
  })),
];

const BY_ID = new Map<string, TaskBankEntry>(ALL_ENTRIES.map((e) => [e.task.taskId, e]));

export function getAllTasks(): TaskBankEntry[] {
  return ALL_ENTRIES;
}

export function getTaskById(id: string): TaskBankEntry | undefined {
  return BY_ID.get(id);
}

export function summarizeTask(entry: TaskBankEntry): PublicTaskSummary {
  const { task, split, archetype } = entry;
  return {
    id: task.taskId,
    title: task.title,
    split,
    archetype,
    archetypeLabel: ARCHETYPE_LABELS[archetype],
    maxSteps: task.maxSteps ?? 120,
    traps: trapsOf(task),
    correspondentCount: Object.keys(task.world.correspondents).length,
    calendarCount: task.world.calendars.length,
    sheetCount: Object.keys(task.world.sheets ?? {}).length,
    inboxCount: task.world.inbox.length + (task.world.inboxNoiseCount ?? 0),
    clientTimezone: task.world.timezone,
    clientInstruction: task.client.instruction,
  };
}

export function getPublicTaskSummaries(): PublicTaskSummary[] {
  return ALL_ENTRIES.map(summarizeTask);
}
