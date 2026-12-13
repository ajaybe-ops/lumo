import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { DetectorId, Settings } from '@shared/types';
import { DownloadTracker, type DownloadFileInfo } from '@shared/downloads';
import { formatBytes } from '@shared/format';
import { BaseDetector, type DetectorSample } from './BaseDetector';
import { resolveFolders, shortPath } from '../util/paths';

const MAX_FILES = 600;
const MAX_DEPTH = 2;

/**
 * IDEA 2 — Download Buddy.
 *
 * Watches user folders and detects large files that are still being written
 * (mtime inside the growth window). Polling is intentional: fs.watch is
 * unreliable across network shares and does not recurse on Linux, while a
 * 4-second stat sweep is cheap and predictable.
 */
export class DownloadDetector extends BaseDetector {
  readonly id: DetectorId = 'download';
  readonly label = 'Download Buddy';
  private readonly tracker = new DownloadTracker();

  constructor(settings: Settings, log: (message: string, meta?: unknown) => void) {
    super(settings, { intervalMs: 4000, onSamples: 1, offSamples: 2 }, log);
  }

  protected override onConfigure(): void {
    this.tracker.reset();
  }

  protected async sample(): Promise<DetectorSample> {
    const config = this.settings.download;
    if (!config.enabled) {
      return { active: false, reason: null, detail: 'Download Buddy is off.', note: null };
    }

    const folders = resolveFolders(config.folders);
    const files: DownloadFileInfo[] = [];
    const missing: string[] = [];
    let readable = 0;

    for (const folder of folders) {
      try {
        await scanFolder(folder, 0, files);
        readable += 1;
      } catch {
        missing.push(shortPath(folder));
      }
    }

    const result = this.tracker.update(files, Date.now(), {
      minBytes: config.minSizeMB * 1024 * 1024,
      growthWindowMs: config.growthWindowSec * 1000,
      settleMs: config.settleSec * 1000,
    });

    let reason: string | null = null;
    let detail: string | null = null;
    if (result.primary) {
      reason = `Downloading: ${result.primary.name} (${formatBytes(result.primary.size)})`;
      detail =
        result.entries.length > 1
          ? `${result.entries.length} active transfers · largest ${formatBytes(result.primary.size)}`
          : shortPath(result.primary.path);
    } else {
      detail = readable > 0 ? `Watching ${readable} folder${readable === 1 ? '' : 's'}.` : 'No readable folders.';
    }

    return {
      active: result.active,
      available: readable > 0,
      reason,
      detail,
      note:
        missing.length > 0
          ? `Could not read: ${missing.join(', ')}`
          : readable === 0
            ? 'None of the watched folders exist.'
            : null,
    };
  }
}

async function scanFolder(folder: string, depth: number, out: DownloadFileInfo[]): Promise<void> {
  if (out.length >= MAX_FILES) return;
  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries) {
    if (out.length >= MAX_FILES) return;
    if (entry.name.startsWith('.')) continue;
    const fullPath = join(folder, entry.name);

    if (entry.isDirectory()) {
      if (depth >= MAX_DEPTH) continue;
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      try {
        await scanFolder(fullPath, depth + 1, out);
      } catch {
        /* permission or transient failure */
      }
      continue;
    }

    if (!entry.isFile()) continue;
    try {
      const info = await stat(fullPath);
      out.push({ path: fullPath, size: info.size, modifiedAt: info.mtimeMs });
    } catch {
      /* file vanished mid-scan */
    }
  }
}
