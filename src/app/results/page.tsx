import { ResultsExplorer } from '@/components/results-explorer';
import referenceRunsRaw from '@/data/reference-runs.json';
import type { ReferenceBenchmarkData } from '@/data/types';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

export default function ResultsPage() {
  return <ResultsExplorer data={referenceData} />;
}
