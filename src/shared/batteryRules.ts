import type { BatteryReport, BatteryState, BatterySettings } from './types';

export const BATTERY_WARN_MARGIN = 3;

export interface BatteryRuleResult {
  report: BatteryReport;
  /** Rule demands the lock be released. */
  forceRelease: boolean;
  /** Approaching the threshold; show one warning toast. */
  warn: boolean;
}

/**
 * IDEA 5 — battery-aware awake.
 *
 * Release keep-awake when the machine is on battery at/below the threshold.
 * AC power always wins: we never force a release while charging.
 */
export function evaluateBatteryRule(
  battery: BatteryState,
  settings: BatterySettings,
): BatteryRuleResult {
  const threshold = settings.thresholdPercent;

  if (!settings.enabled) {
    return {
      report: {
        stage: 'disabled',
        percent: battery.percent,
        threshold,
        detail: 'Battery guard is off.',
      },
      forceRelease: false,
      warn: false,
    };
  }

  if (!battery.available || battery.percent === null) {
    return {
      report: {
        stage: 'unavailable',
        percent: null,
        threshold,
        detail: battery.note ?? 'Battery level is not readable on this system.',
      },
      forceRelease: false,
      warn: false,
    };
  }

  const percent = Math.round(battery.percent);
  if (battery.source === 'ac' || battery.charging === true) {
    return {
      report: {
        stage: 'charging',
        percent,
        threshold,
        detail: `On power at ${percent}% — battery guard idle.`,
      },
      forceRelease: false,
      warn: false,
    };
  }

  if (percent <= threshold) {
    return {
      report: {
        stage: 'release',
        percent,
        threshold,
        detail: `Battery at ${percent}% (limit ${threshold}%) — keep-awake released.`,
      },
      forceRelease: true,
      warn: false,
    };
  }

  if (percent <= threshold + BATTERY_WARN_MARGIN) {
    return {
      report: {
        stage: 'warning',
        percent,
        threshold,
        detail: `Battery at ${percent}% — keep-awake stops at ${threshold}%.`,
      },
      forceRelease: false,
      warn: true,
    };
  }

  return {
    report: {
      stage: 'ok',
      percent,
      threshold,
      detail: `Battery at ${percent}% (limit ${threshold}%).`,
    },
    forceRelease: false,
    warn: false,
  };
}
