import { TrainingPortal } from '@/components/training-portal';
import referenceRunsRaw from '@/data/reference-runs.json';
import type { ReferenceBenchmarkData } from '@/data/types';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

export default function TrainingPage() {
  return <TrainingPortal data={referenceData} />;
}
