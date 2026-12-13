import type { DetectorId, Settings } from '@shared/types';
import { activeRulesAt, nextScheduledRun } from '@shared/schedule';
import { formatDateTime } from '@shared/format';
import { BaseDetector, type DetectorSample } from './BaseDetector';

/**
 * IDEA 7 — Awake Schedule.
 *
 * Evaluated in-process every 10 seconds against local wall-clock time. No cron
 * dependency, no daemon: rules are plain JSON persisted with the settings.
 */
export class ScheduleDetector extends BaseDetector {
  readonly id: DetectorId = 'schedule';
  readonly label = 'Awake Schedule';
  private nextRunLabel: string | null = null;
  private nextRunAt: number | null = null;

  constructor(settings: Settings, log: (message: string, meta?: unknown) => void) {
    super(settings, { intervalMs: 10_000, onSamples: 1, offSamples: 1 }, log);
  }

  /** Next enabled rule, for the settings UI. */
  get nextRun(): { label: string; at: number } | null {
    return this.nextRunAt !== null && this.nextRunLabel !== null
      ? { label: this.nextRunLabel, at: this.nextRunAt }
      : null;
  }

  protected async sample(): Promise<DetectorSample> {
    const config = this.settings.schedule;
    const next = nextScheduledRun(config.rules, new Date());
    this.nextRunAt = next?.at ?? null;
    this.nextRunLabel = next?.label ?? null;

    if (!config.enabled) {
      return { active: false, reason: null, detail: 'Schedule is off.', note: null };
    }

    const active = activeRulesAt(config.rules, new Date());
    const detailParts = active.map((rule) => `${rule.label} (${rule.start}–${rule.end})`);
    const nextText = next ? `Next: ${next.label} at ${formatDateTime(next.at)}` : null;

    return {
      active: active.length > 0,
      available: true,
      reason:
        active.length > 0
          ? `${active[0]?.label ?? 'Schedule'}${active.length > 1 ? ` +${active.length - 1}` : ''}`
          : null,
      detail:
        active.length > 0
          ? detailParts.join(' · ')
          : nextText ?? 'No matching rule right now.',
      note: nextText && active.length > 0 ? nextText : null,
    };
  }
}
