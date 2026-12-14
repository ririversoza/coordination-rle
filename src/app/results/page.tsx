import { ResultsExplorer } from '@/components/results-explorer';
import referenceRunsRaw from '@/data/reference-runs.json';
import type { ReferenceBenchmarkData } from '@/data/types';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ episode?: string; step?: string }>;
}) {
  const params = await searchParams;
  const parsedStep = params.step ? Number(params.step) : undefined;
  return (
    <ResultsExplorer
      data={referenceData}
      initialEpisodeId={params.episode}
      initialStep={
        parsedStep !== undefined && Number.isFinite(parsedStep) ? parsedStep : undefined
      }
    />
  );
}
