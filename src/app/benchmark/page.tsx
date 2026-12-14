import { ByokRunner } from '@/components/byok-runner';
import referenceRunsRaw from '@/data/reference-runs.json';
import { getPublicTaskSummaries } from '@/data/task-bank';
import type { ReferenceBenchmarkData } from '@/data/types';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

export default async function BenchmarkPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string }>;
}) {
  const params = await searchParams;
  const tasks = getPublicTaskSummaries();
  return (
    <ByokRunner
      tasks={tasks}
      initialTaskId={params.task}
      referenceLeaderboard={referenceData.leaderboard}
    />
  );
}
