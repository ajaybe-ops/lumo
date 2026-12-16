import { StabilityFilter } from '@shared/stability';
import type { DetectorId, DetectorSnapshot, Settings } from '@shared/types';

export interface DetectorSample {
  active: boolean;
  available?: boolean;
  reason?: string | null;
  detail?: string | null;
  note?: string | null;
}

export interface BaseDetectorOptions {
  /** Poll cadence in ms. */
  intervalMs: number;
  onSamples?: number;
  offSamples?: number;
}

/**
 * Common lifecycle for every Lumomamto detector.
 *
 * Guarantees:
 *  - start/stop are idempotent; no timer outlives `stop()`
 *  - polls never overlap (a slow OS probe cannot queue up)
 *  - errors degrade the detector (available=false + note) instead of crashing
 *  - raw samples are debounced through StabilityFilter before they can affect
 *    the power lock
 *  - listeners are notified only on real state transitions
 */
export abstract class BaseDetector {
  abstract readonly id: DetectorId;
  abstract readonly label: string;

  protected settings: Settings;
  private readonly filter: StabilityFilter;
  private snapshot: DetectorSnapshot;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private inFlight = false;
  private onChange: ((snapshot: DetectorSnapshot) => void) | null = null;
  private readonly log: (message: string, meta?: unknown) => void;

  constructor(
    settings: Settings,
    options: BaseDetectorOptions,
    log: (message: string, meta?: unknown) => void,
  ) {
    this.settings = settings;
    this.filter = new StabilityFilter(options.onSamples ?? 1, options.offSamples ?? 2);
    this.log = log;
    this.snapshot = {
      id: 'meeting', // replaced by subclass in `initSnapshot`
      label: '',
      active: false,
      available: true,
      reason: null,
      detail: null,
      since: null,
      note: null,
    };
    this.intervalMs = options.intervalMs;
  }

  private readonly intervalMs: number;

  /** The subclass owns the raw observation. */
  protected abstract sample(): Promise<DetectorSample> | DetectorSample;

  /** Hooks for subclasses to (re)initialise resources. */
  protected onStart(): void {}
  protected onStop(): void {}
  protected onConfigure(_previous: Settings): void {}

  protected initializeSnapshot(): void {
    this.snapshot = {
      ...this.snapshot,
      id: this.id,
      label: this.label,
    };
  }

  get current(): DetectorSnapshot {
    // The id/label fields are only reliable once the subclass has finished
    // constructing, so always read them from the instance itself.
    return { ...this.snapshot, id: this.id, label: this.label };
  }

  setOnChange(listener: ((snapshot: DetectorSnapshot) => void) | null): void {
    this.onChange = listener;
  }

  configure(settings: Settings): void {
    const previous = this.settings;
    this.settings = settings;
    this.onConfigure(previous);
    if (this.running) this.emit();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.initializeSnapshot();
    try {
      this.onStart();
    } catch (error) {
      this.log(`failed to start ${this.id}`, error);
    }
    void this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.onStop();
    } catch (error) {
      this.log(`failed to stop ${this.id}`, error);
    }
    this.inFlight = false;
  }

  async refresh(): Promise<void> {
    await this.tick();
  }

  reset(): void {
    this.filter.reset();
    this.snapshot = {
      ...this.snapshot,
      active: false,
      reason: null,
      since: null,
    };
    this.emit();
  }

  private async tick(): Promise<void> {
    if (!this.running || this.inFlight) return;
    this.inFlight = true;
    try {
      const result = await this.sample();
      this.apply(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log(`${this.id} detector error`, error);
      this.filter.push(false);
      const firstLine = message.split('\n')[0] ?? message;
      this.apply({
        active: false,
        available: false,
        reason: null,
        detail: null,
        note: `Probe failed: ${firstLine.slice(0, 140)}`,
      });
    } finally {
      this.inFlight = false;
    }
  }

  private apply(sample: DetectorSample): void {
    const available = sample.available !== false;
    const rawActive = available ? sample.active : false;
    const active = this.filter.push(rawActive);
    const now = Date.now();

    const previous = this.snapshot;
    const next: DetectorSnapshot = {
      id: this.id,
      label: this.label,
      active,
      available,
      reason: active ? (sample.reason ?? previous.reason ?? 'Active') : null,
      detail: sample.detail ?? (active ? previous.detail : null),
      since: active ? (previous.active ? previous.since : now) : null,
      note: sample.note !== undefined ? sample.note : previous.note,
    };

    if (sameSnapshot(previous, next)) {
      this.snapshot = next;
      return;
    }
    this.snapshot = next;
    this.emit();
  }

  private emit(): void {
    if (!this.onChange) return;
    try {
      this.onChange({ ...this.snapshot });
    } catch (error) {
      this.log(`listener error for ${this.id}`, error);
    }
  }
}

function sameSnapshot(a: DetectorSnapshot, b: DetectorSnapshot): boolean {
  return (
    a.active === b.active &&
    a.available === b.available &&
    a.reason === b.reason &&
    a.detail === b.detail &&
    a.note === b.note &&
    a.since === b.since &&
    a.label === b.label
  );
}
