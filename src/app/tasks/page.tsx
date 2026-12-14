import { TaskBankExplorer } from '@/components/task-bank-explorer';
import referenceRunsRaw from '@/data/reference-runs.json';
import { getPublicTaskSummaries } from '@/data/task-bank';
import type { ReferenceBenchmarkData } from '@/data/types';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

export default function TasksPage() {
  const tasks = getPublicTaskSummaries();
  return (
    <TaskBankExplorer
      tasks={tasks}
      privateFiveTrackCount={referenceData.privateFiveTrackHoldoutSize}
      privateAdversarialCount={referenceData.privateAdversarialHoldoutSize}
    />
  );
}
