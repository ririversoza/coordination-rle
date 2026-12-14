import referenceRunsRaw from '@/data/reference-runs.json';
import type { ReferenceBenchmarkData } from '@/data/types';
import {
  buildDpoPairs,
  buildRlRecords,
  buildSftRecords,
  formatAsJsonl,
  referenceToExportable,
  type RlExportFormat,
} from '@/lib/export/rl-export';
import { loadReplayPayloadServer } from '@/lib/replay/load-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const referenceData = referenceRunsRaw as unknown as ReferenceBenchmarkData;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const formatParam = (searchParams.get('format') ?? 'rl').toLowerCase();
  const format: RlExportFormat =
    formatParam === 'sft' || formatParam === 'dpo' || formatParam === 'rl' ? formatParam : 'rl';
  const model = searchParams.get('model') ?? 'all';
  const archetype = searchParams.get('archetype') ?? 'all';

  const filtered = referenceData.episodes
    .filter((ep) => {
      if (model !== 'all' && ep.modelLabel !== model) return false;
      if (archetype !== 'all' && ep.archetype !== archetype) return false;
      return true;
    })
    .map((ep) => {
      const payload = ep.scenes ? null : loadReplayPayloadServer(ep.id);
      return referenceToExportable(ep, payload?.scenes);
    });

  const records =
    format === 'sft'
      ? buildSftRecords(filtered)
      : format === 'dpo'
        ? buildDpoPairs(filtered)
        : buildRlRecords(filtered);

  const body = formatAsJsonl(records);
  const suffix = [
    format,
    model !== 'all' ? model.replace(/[^a-z0-9_-]+/gi, '-') : null,
    archetype !== 'all' ? archetype : null,
  ]
    .filter(Boolean)
    .join('-');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Content-Disposition': `attachment; filename="coordination-${suffix}.jsonl"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
