// Portable launcher for `npm run rescore` / `pnpm rescore` using os.tmpdir() instead of a hardcoded path.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coordination-rescore-'));
const tscBin = path.join(
  process.cwd(),
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'tsc.cmd' : 'tsc',
);

try {
  execFileSync(
    tscBin,
    [
      '--strict',
      '--module',
      'commonjs',
      '--moduleResolution',
      'node',
      '--target',
      'ES2022',
      '--esModuleInterop',
      '--resolveJsonModule',
      '--skipLibCheck',
      '--outDir',
      outDir,
      'scripts/rescore.ts',
    ],
    { stdio: 'inherit' },
  );
  execFileSync(process.execPath, [path.join(outDir, 'scripts', 'rescore.js')], {
    stdio: 'inherit',
  });
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
