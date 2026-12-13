import { describe, expect, it } from 'vitest';
import {
  activeRulesAt,
  minutesSinceMidnight,
  nextRuleStart,
  nextScheduledRun,
  parseHHMM,
  ruleActiveAt,
  validateRule,
} from '@shared/schedule';
import type { ScheduleRule } from '@shared/types';

function rule(patch: Partial<ScheduleRule> = {}): ScheduleRule {
  return {
    id: 'test',
    label: 'Test window',
    enabled: true,
    days: [1, 2, 3, 4, 5],
    start: '09:00',
    end: '18:00',
    ...patch,
  };
}

/** Monday 5 January 2026, local time. */
function monday(hours: number, minutes = 0): Date {
  return new Date(2026, 0, 5, hours, minutes, 0, 0);
}

describe('parseHHMM', () => {
  it('parses valid times', () => {
    expect(parseHHMM('00:00')).toBe(0);
    expect(parseHHMM('09:30')).toBe(570);
    expect(parseHHMM('23:59')).toBe(1439);
  });

  it('rejects malformed times', () => {
    for (const value of ['24:00', '9:00', '09:60', '', 'noon', '09:00:00']) {
      expect(parseHHMM(value)).toBeNull();
    }
  });

  it('derives minutes since midnight', () => {
    expect(minutesSinceMidnight(monday(13, 45))).toBe(825);
  });
});

describe('ruleActiveAt', () => {
  it('is active inside a same-day window on a selected day', () => {
    expect(ruleActiveAt(rule(), monday(9, 0))).toBe(true);
    expect(ruleActiveAt(rule(), monday(12, 30))).toBe(true);
    expect(ruleActiveAt(rule(), monday(17, 59))).toBe(true);
  });

  it('is inclusive of start and exclusive of end', () => {
    expect(ruleActiveAt(rule(), monday(8, 59))).toBe(false);
    expect(ruleActiveAt(rule(), monday(18, 0))).toBe(false);
  });

  it('is inactive on an unselected day', () => {
    // Sunday
    expect(ruleActiveAt(rule(), new Date(2026, 0, 4, 12, 0))).toBe(false);
  });

  it('is inactive when disabled or malformed', () => {
    expect(ruleActiveAt(rule({ enabled: false }), monday(12))).toBe(false);
    expect(ruleActiveAt(rule({ start: 'nope' }), monday(12))).toBe(false);
    expect(ruleActiveAt(rule({ days: [] }), monday(12))).toBe(false);
  });

  it('treats start === end as the whole selected day', () => {
    const allDay = rule({ start: '00:00', end: '00:00' });
    expect(ruleActiveAt(allDay, monday(0, 1))).toBe(true);
    expect(ruleActiveAt(allDay, monday(23, 59))).toBe(true);
    expect(ruleActiveAt(allDay, new Date(2026, 0, 4, 12, 0))).toBe(false);
  });

  it('spans midnight using the start day', () => {
    const overnight = rule({ days: [1], start: '22:00', end: '02:00' });
    // Monday 23:00 — Monday rule, after start
    expect(ruleActiveAt(overnight, monday(23))).toBe(true);
    // Tuesday 01:00 — still Monday's window
    expect(ruleActiveAt(overnight, new Date(2026, 0, 6, 1, 0))).toBe(true);
    // Tuesday 02:00 — window closed
    expect(ruleActiveAt(overnight, new Date(2026, 0, 6, 2, 0))).toBe(false);
    // Tuesday 23:00 — Tuesday is not selected
    expect(ruleActiveAt(overnight, new Date(2026, 0, 6, 23, 0))).toBe(false);
    // Monday 01:00 — previous day is Sunday, not selected
    expect(ruleActiveAt(overnight, monday(1))).toBe(false);
  });

  it('filters a list down to the active rules', () => {
    const active = activeRulesAt(
      [
        rule({ id: 'a', label: 'A' }),
        rule({ id: 'b', label: 'B', start: '20:00', end: '22:00' }),
        rule({ id: 'c', label: 'C', enabled: false }),
      ],
      monday(12),
    );
    expect(active.map((entry) => entry.id)).toEqual(['a']);
  });
});

describe('nextRuleStart / nextScheduledRun', () => {
  it('finds the next start strictly after now', () => {
    const at = nextRuleStart(rule(), monday(8, 0));
    expect(at).not.toBeNull();
    expect(new Date(at as number).getHours()).toBe(9);
    expect(new Date(at as number).getDay()).toBe(1);
  });

  it('rolls to the next selected day when today has passed', () => {
    const at = nextRuleStart(rule({ days: [1] }), monday(19, 0));
    expect(at).not.toBeNull();
    const date = new Date(at as number);
    expect(date.getDay()).toBe(1);
    expect(date.getDate()).toBe(12);
  });

  it('returns null for disabled rules or empty days', () => {
    expect(nextRuleStart(rule({ enabled: false }), monday(8))).toBeNull();
    expect(nextRuleStart(rule({ days: [] }), monday(8))).toBeNull();
  });

  it('picks the soonest run across rules', () => {
    const next = nextScheduledRun(
      [
        rule({ id: 'late', label: 'Late', start: '17:00' }),
        rule({ id: 'soon', label: 'Soon', start: '10:00' }),
      ],
      monday(9),
    );
    expect(next?.label).toBe('Soon');
  });

  it('returns null when nothing is scheduled', () => {
    expect(nextScheduledRun([], monday(9))).toBeNull();
  });
});

describe('validateRule', () => {
  it('accepts a complete rule', () => {
    expect(validateRule(rule())).toBeNull();
  });

  it('requires a label, times and at least one day', () => {
    expect(validateRule(rule({ label: '   ' }))).toMatch(/name/i);
    expect(validateRule(rule({ start: '99:99' }))).toMatch(/start/i);
    expect(validateRule(rule({ end: 'noon' }))).toMatch(/end/i);
    expect(validateRule(rule({ days: [] }))).toMatch(/day/i);
    expect(validateRule(rule({ days: [7] }))).toMatch(/Sunday/i);
  });
});
