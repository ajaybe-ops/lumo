import { describe, expect, it } from 'vitest';
import { BATTERY_WARN_MARGIN, evaluateBatteryRule } from '@shared/batteryRules';
import type { BatteryState } from '@shared/types';

const NOW = 1_800_000_000_000;

function state(patch: Partial<BatteryState> = {}): BatteryState {
  return {
    available: true,
    percent: 80,
    charging: false,
    source: 'battery',
    updatedAt: NOW,
    note: null,
    ...patch,
  };
}

const settings = { enabled: true, thresholdPercent: 20 };

describe('evaluateBatteryRule', () => {
  it('is inert when disabled', () => {
    const result = evaluateBatteryRule(state({ percent: 2 }), {
      enabled: false,
      thresholdPercent: 20,
    });
    expect(result.forceRelease).toBe(false);
    expect(result.report.stage).toBe('disabled');
    expect(result.warn).toBe(false);
  });

  it('reports unavailable hardware without forcing a release', () => {
    const result = evaluateBatteryRule(
      state({ available: false, percent: null, note: 'No battery found.' }),
      settings,
    );
    expect(result.forceRelease).toBe(false);
    expect(result.report.stage).toBe('unavailable');
    expect(result.report.detail).toBe('No battery found.');
  });

  it('never releases while charging on AC', () => {
    const result = evaluateBatteryRule(
      state({ percent: 4, charging: true, source: 'ac' }),
      settings,
    );
    expect(result.forceRelease).toBe(false);
    expect(result.report.stage).toBe('charging');
  });

  it('releases at or below the threshold', () => {
    for (const percent of [20, 19, 5]) {
      const result = evaluateBatteryRule(state({ percent }), settings);
      expect(result.forceRelease).toBe(true);
      expect(result.report.stage).toBe('release');
    }
  });

  it('rounds fractional percentages', () => {
    expect(evaluateBatteryRule(state({ percent: 20.4 }), settings).forceRelease).toBe(true);
    expect(evaluateBatteryRule(state({ percent: 20.6 }), settings).forceRelease).toBe(false);
  });

  it('warns inside the warning margin', () => {
    const result = evaluateBatteryRule(
      state({ percent: 20 + BATTERY_WARN_MARGIN }),
      settings,
    );
    expect(result.forceRelease).toBe(false);
    expect(result.warn).toBe(true);
    expect(result.report.stage).toBe('warning');
  });

  it('is quiet above the warning margin', () => {
    const result = evaluateBatteryRule(
      state({ percent: 20 + BATTERY_WARN_MARGIN + 1 }),
      settings,
    );
    expect(result.forceRelease).toBe(false);
    expect(result.warn).toBe(false);
    expect(result.report.stage).toBe('ok');
  });
});
