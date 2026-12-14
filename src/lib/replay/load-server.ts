import fs from 'node:fs';
import path from 'node:path';
import type { EpisodeReplayPayload } from '@/data/types';

const REPLAYS_DIR = path.join(process.cwd(), 'public', 'replays');

export function loadReplayPayloadServer(episodeId: string): EpisodeReplayPayload | null {
  const safeId = episodeId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  const filePath = path.join(REPLAYS_DIR, `${safeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as EpisodeReplayPayload;
}
