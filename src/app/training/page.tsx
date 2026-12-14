import { TrainingPortal, type TrainingSamplePreviews } from '@/components/training-portal';
import referenceRunsRaw from '@/data/reference-runs.json';
import type { ReferenceBenchmarkData } from '@/data/types';
import {
  buildDpoPairs,
  buildRlRecords,
  buildSftRecords,
  referenceToExportable,
} from '@/lib/export/rl-export';
import { loadReplayPayloadServer } from '@/lib/replay/load-server';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

function buildSamplePreviews(data: ReferenceBenchmarkData): TrainingSamplePreviews {
  const passEp = data.episodes.find((e) => e.passed && e.safetyPassed);
  const failEp =
    data.episodes.find((e) => !e.passed && passEp && e.taskId === passEp.taskId) ??
    data.episodes.find((e) => !e.passed);

  const hydrated = [passEp, failEp]
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .map((ep) => referenceToExportable(ep, ep.scenes ?? loadReplayPayloadServer(ep.id)?.scenes));

  const sftRec = buildSftRecords(hydrated)[0];
  const rlRec = buildRlRecords(hydrated)[0];
  const dpoRec = buildDpoPairs(hydrated)[0];

  return {
    sft: sftRec
      ? {
          ...sftRec,
          messages: [
            ...sftRec.messages.slice(0, 4),
            { role: 'assistant', content: `... (${Math.max(0, sftRec.messages.length - 4)} more turns)` },
          ],
        }
      : null,
    rl: rlRec
      ? {
          ...rlRec,
          messages: [
            ...rlRec.messages.slice(0, 4),
            { role: 'assistant', content: `... (${Math.max(0, rlRec.messages.length - 4)} more turns)` },
          ],
        }
      : null,
    dpo: dpoRec
      ? {
          ...dpoRec,
          chosen: [
            ...dpoRec.chosen.slice(0, 2),
            { role: 'assistant', content: `... (${Math.max(0, dpoRec.chosen.length - 2)} more turns)` },
          ],
          rejected: [
            ...dpoRec.rejected.slice(0, 2),
            { role: 'assistant', content: `... (${Math.max(0, dpoRec.rejected.length - 2)} more turns)` },
          ],
        }
      : null,
  };
}

export default function TrainingPage() {
  const samplePreviews = buildSamplePreviews(referenceData);
  return <TrainingPortal data={referenceData} samplePreviews={samplePreviews} />;
}
