import { describe, expect, it } from 'vitest';
import { DownloadTracker, type DownloadFileInfo } from '@shared/downloads';

const MB = 1024 * 1024;
const NOW = 1_800_000_000_000;

const options = {
  minBytes: 50 * MB,
  growthWindowMs: 8_000,
  settleMs: 20_000,
};

function file(name: string, size: number, ageMs = 0): DownloadFileInfo {
  return {
    path: `C:/Users/Test/Downloads/${name}`,
    size,
    modifiedAt: NOW - ageMs,
  };
}

describe('DownloadTracker', () => {
  it('ignores files below the minimum size', () => {
    const tracker = new DownloadTracker();
    const result = tracker.update([file('small.zip', 10 * MB)], NOW, options);
    expect(result.active).toBe(false);
    expect(result.entries).toHaveLength(0);
  });

  it('ignores large files that have not been touched recently', () => {
    const tracker = new DownloadTracker();
    const result = tracker.update([file('old.iso', 500 * MB, 60_000)], NOW, options);
    expect(result.active).toBe(false);
  });

  it('tracks a growing large file', () => {
    const tracker = new DownloadTracker();
    const result = tracker.update([file('big.iso', 500 * MB, 1_000)], NOW, options);
    expect(result.active).toBe(true);
    expect(result.primary?.name).toBe('big.iso');
    expect(result.primary?.size).toBe(500 * MB);
  });

  it('keeps the lock during the settle window after growth stops', () => {
    const tracker = new DownloadTracker();
    tracker.update([file('big.iso', 500 * MB, 1_000)], NOW, options);
    const result = tracker.update([file('big.iso', 500 * MB, 15_000)], NOW, options);
    expect(result.active).toBe(true);
  });

  it('releases once the settle window has passed', () => {
    const tracker = new DownloadTracker();
    tracker.update([file('big.iso', 500 * MB, 1_000)], NOW, options);
    // 29 seconds later the file has not been written to for 30 seconds.
    const result = tracker.update([file('big.iso', 500 * MB, 30_000)], NOW + 29_000, options);
    expect(result.active).toBe(false);
  });

  it('keeps a disappeared file for one settle window', () => {
    const tracker = new DownloadTracker();
    tracker.update([file('big.iso', 500 * MB, 1_000)], NOW, options);
    const stillSettling = tracker.update([], NOW + 10_000, options);
    expect(stillSettling.active).toBe(true);

    const settled = tracker.update([], NOW + 30_000, options);
    expect(settled.active).toBe(false);
  });

  it('sorts entries by size and reports the primary download', () => {
    const tracker = new DownloadTracker();
    const result = tracker.update(
      [file('a.iso', 100 * MB, 1_000), file('b.iso', 900 * MB, 1_000)],
      NOW,
      options,
    );
    expect(result.entries.map((entry) => entry.name)).toEqual(['b.iso', 'a.iso']);
    expect(result.primary?.name).toBe('b.iso');
  });

  it('reset clears all memory', () => {
    const tracker = new DownloadTracker();
    tracker.update([file('big.iso', 500 * MB, 1_000)], NOW, options);
    tracker.reset();
    const result = tracker.update([], NOW, options);
    expect(result.active).toBe(false);
  });
});
