import { basenameOf } from './format';

export interface DownloadFileInfo {
  path: string;
  size: number;
  /** Last modification time (epoch ms). */
  modifiedAt: number;
}

export interface DownloadEntry {
  path: string;
  name: string;
  size: number;
  modifiedAt: number;
  activeSince: number;
  active: boolean;
}

export interface DownloadScanResult {
  active: boolean;
  entries: DownloadEntry[];
  primary: DownloadEntry | null;
}

export interface DownloadTrackerOptions {
  minBytes: number;
  growthWindowMs: number;
  settleMs: number;
}

/**
 * Stateful evaluation of a folder scan.
 *
 * A file counts as an "active large transfer" when:
 *   - it is at least `minBytes`, AND
 *   - its mtime is within `growthWindowMs` (it is growing right now), OR
 *   - it was already active and its mtime is within `settleMs` (grace period
 *     so a finished download doesn't instantly release the lock).
 *
 * Completed, stable files are dropped so memory stays flat.
 */
export class DownloadTracker {
  private entries = new Map<string, DownloadEntry>();

  update(
    files: DownloadFileInfo[],
    now: number,
    options: DownloadTrackerOptions,
  ): DownloadScanResult {
    const seen = new Set<string>();
    const next = new Map<string, DownloadEntry>();

    for (const file of files) {
      if (!Number.isFinite(file.size) || file.size < options.minBytes) continue;
      const age = now - file.modifiedAt;
      if (age > options.settleMs) continue;
      seen.add(file.path);

      const previous = this.entries.get(file.path);
      const growing = age <= options.growthWindowMs;
      const inGrace = previous !== undefined && previous.active && age <= options.settleMs;
      if (!growing && !inGrace) continue;

      const entry: DownloadEntry = {
        path: file.path,
        name: basenameOf(file.path),
        size: file.size,
        modifiedAt: file.modifiedAt,
        activeSince: previous?.activeSince ?? now,
        active: true,
      };
      next.set(file.path, entry);
    }

    // Entries that disappeared are kept for one settle window via mtime check
    // above; anything not seen and already stale is dropped here.
    for (const [path, entry] of this.entries) {
      if (seen.has(path)) continue;
      const age = now - entry.modifiedAt;
      if (age <= options.settleMs) {
        next.set(path, entry);
      }
    }

    this.entries = next;
    const entries = [...next.values()].filter((entry) => entry.active);
    entries.sort((a, b) => b.size - a.size);
    return {
      active: entries.length > 0,
      entries,
      primary: entries[0] ?? null,
    };
  }

  reset(): void {
    this.entries.clear();
  }
}
