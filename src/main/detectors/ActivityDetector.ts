import { powerMonitor } from 'electron';
import type { DetectorId, Settings } from '@shared/types';
import { formatLongDuration } from '@shared/format';
import { BaseDetector, type DetectorSample } from './BaseDetector';

const ACTIVE_WINDOW_SECONDS = 60;

/**
 * IDEA 6 input source — real user presence.
 *
 * `powerMonitor.getSystemIdleTime()` is the OS's own keyboard/mouse idle clock.
 * This detector only reports presence; the Proof-of-Work *rule* lives in the
 * shared rule engine so it can force a release.
 */
export class ActivityDetector extends BaseDetector {
  readonly id: DetectorId = 'activity';
  readonly label = 'User presence';
  private idle: number | null = null;

  constructor(settings: Settings, log: (message: string, meta?: unknown) => void) {
    super(settings, { intervalMs: 5000, onSamples: 1, offSamples: 1 }, log);
  }

  get idleSeconds(): number | null {
    return this.idle;
  }

  protected sample(): DetectorSample {
    let idle: number;
    try {
      idle = powerMonitor.getSystemIdleTime();
    } catch {
      return {
        active: false,
        available: false,
        reason: null,
        detail: null,
        note: 'System idle time is unavailable on this platform.',
      };
    }
    this.idle = idle;
    if (!this.settings.proofOfWork.enabled) {
      // Keep reporting idle time (the footer shows it) but never look like an
      // active keep-awake reason while the feature is switched off.
      return {
        active: false,
        available: true,
        reason: null,
        detail: 'Proof-of-Work is off.',
        note: null,
      };
    }
    const active = idle < ACTIVE_WINDOW_SECONDS;
    return {
      active,
      available: true,
      reason: 'You are active',
      detail: active
        ? `Last input ${idle}s ago.`
        : `No input for ${formatLongDuration(idle * 1000)}.`,
    };
  }
}
