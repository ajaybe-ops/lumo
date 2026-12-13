import type { BatteryState, DetectorId, Settings } from '@shared/types';
import { evaluateBatteryRule } from '@shared/batteryRules';
import { BaseDetector, type DetectorSample } from './BaseDetector';
import { probeBattery } from './batteryProbe';

/**
 * IDEA 5 source — battery level and power source.
 *
 * The detector reads the OS and exposes the latest reading; the force-release
 * decision is made by the shared rule engine so it can be unit tested.
 */
export class BatteryDetector extends BaseDetector {
  readonly id: DetectorId = 'battery';
  readonly label = 'Battery guard';
  private latest: BatteryState = {
    available: false,
    percent: null,
    charging: null,
    source: 'unknown',
    updatedAt: 0,
    note: 'Waiting for first reading…',
  };

  constructor(settings: Settings, log: (message: string, meta?: unknown) => void) {
    super(settings, { intervalMs: 30_000, onSamples: 1, offSamples: 1 }, log);
    this.initializeSnapshot();
  }

  get battery(): BatteryState {
    return { ...this.latest };
  }

  protected async sample(): Promise<DetectorSample> {
    this.latest = await probeBattery();
    const rule = evaluateBatteryRule(this.latest, this.settings.battery);
    return {
      active: rule.forceRelease,
      available: this.latest.available,
      reason: rule.forceRelease ? rule.report.detail : null,
      detail: rule.report.detail,
      note: this.latest.note,
    };
  }
}
