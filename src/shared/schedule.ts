import type { ScheduleNextRun, ScheduleRule } from './types';

/** Parse "HH:mm" into minutes since midnight, or null when invalid. */
export function parseHHMM(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function minutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/** Whether the rule's selected days include the given weekday. */
export function ruleMatchesDay(rule: ScheduleRule, weekday: number): boolean {
  return rule.days.includes(weekday);
}

/**
 * Is the rule active at `date` (local time)?
 *
 * - `start === end` means the whole selected day (24h window).
 * - `end < start` means the window spans midnight; the *start* day decides
 *   which weekday applies (Mon 22:00 → Tue 02:00 is a Monday rule).
 */
export function ruleActiveAt(rule: ScheduleRule, date: Date): boolean {
  if (!rule.enabled) return false;
  const start = parseHHMM(rule.start);
  const end = parseHHMM(rule.end);
  if (start === null || end === null) return false;
  if (rule.days.length === 0) return false;

  const nowMinutes = minutesSinceMidnight(date);
  const weekday = date.getDay();

  if (start === end) {
    return ruleMatchesDay(rule, weekday);
  }

  if (start < end) {
    return ruleMatchesDay(rule, weekday) && nowMinutes >= start && nowMinutes < end;
  }

  // Overnight window.
  if (nowMinutes >= start) {
    return ruleMatchesDay(rule, weekday);
  }
  if (nowMinutes < end) {
    const previousDay = (weekday + 6) % 7;
    return ruleMatchesDay(rule, previousDay);
  }
  return false;
}

export function activeRulesAt(rules: ScheduleRule[], date: Date): ScheduleRule[] {
  return rules.filter((rule) => ruleActiveAt(rule, date));
}

/** Next start time (epoch ms) strictly after `from`, looking up to 8 days. */
export function nextRuleStart(rule: ScheduleRule, from: Date): number | null {
  if (!rule.enabled || rule.days.length === 0) return null;
  const start = parseHHMM(rule.start);
  if (start === null) return null;

  for (let offset = 0; offset <= 8; offset += 1) {
    const candidate = new Date(from);
    candidate.setDate(candidate.getDate() + offset);
    candidate.setHours(Math.floor(start / 60), start % 60, 0, 0);
    if (candidate.getTime() <= from.getTime()) continue;
    if (!ruleMatchesDay(rule, candidate.getDay())) continue;
    return candidate.getTime();
  }
  return null;
}

export function nextScheduledRun(rules: ScheduleRule[], from: Date): ScheduleNextRun | null {
  let best: ScheduleNextRun | null = null;
  for (const rule of rules) {
    if (!rule.enabled) continue;
    const at = nextRuleStart(rule, from);
    if (at === null) continue;
    if (best === null || at < best.at) best = { label: rule.label, at };
  }
  return best;
}

export function validateRule(rule: ScheduleRule): string | null {
  if (!rule.label.trim()) return 'Give the rule a name.';
  if (parseHHMM(rule.start) === null) return 'Start time must be HH:mm.';
  if (parseHHMM(rule.end) === null) return 'End time must be HH:mm.';
  if (rule.days.length === 0) return 'Pick at least one day.';
  if (rule.days.some((day) => day < 0 || day > 6 || !Number.isInteger(day))) {
    return 'Days must be between Sunday and Saturday.';
  }
  return null;
}
