import { useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '@shared/format';
import { nextScheduledRun, validateRule } from '@shared/schedule';
import { DAY_NAMES } from '@shared/types';
import type { ScheduleRule } from '@shared/types';
import { cn } from '../../lib/cn';
import { Icon } from '../Icon';
import { Button, Switch } from '../ui';
import { Note, SettingsPanel, ToggleRow, type SectionProps } from './Controls';
import { SchedulePainter } from './SchedulePainter';

export function ScheduleSection({ status, settings, update }: SectionProps): JSX.Element {
  const config = settings.schedule;
  const detector = status.detectors.find((entry) => entry.id === 'schedule');
  const next = status.scheduleNext;

  const commitRules = (rules: ScheduleRule[]): void => {
    void update({ schedule: { rules } });
  };

  const addRule = (): void => {
    const id =
      typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `rule-${Date.now()}`;
    commitRules([
      ...config.rules,
      {
        id,
        label: 'New awake window',
        enabled: true,
        days: [1, 2, 3, 4, 5],
        start: '09:00',
        end: '18:00',
      },
    ]);
  };

  return (
    <div className="space-y-4">
      <SettingsPanel
        title="Awake Schedule"
        description="Local wall-clock rules. Multiple overlapping rules combine with OR."
        icon="calendar"
        footer={
          <div className="flex items-center justify-between gap-3 text-[11px] text-muted">
            <span>
              Next:{' '}
              {next ? `${next.label} · ${formatDateTime(next.at)}` : 'nothing scheduled'}
            </span>
            <Button size="sm" variant="secondary" onClick={addRule}>
              <Icon name="plus" className="h-3.5 w-3.5" />
              Add window
            </Button>
          </div>
        }
      >
        <ToggleRow
          title="Enable scheduled awake windows"
          description="Rules are evaluated every 10 seconds against your local clock."
          checked={config.enabled}
          onChange={(enabled) => void update({ schedule: { enabled } })}
        />
        <div className="flex items-start justify-between gap-3 py-3 text-xs">
          <span className="text-muted">Right now</span>
          <span className="text-right">
            <span className={cn('font-medium', detector?.active ? 'text-good' : 'text-muted')}>
              {detector?.active ? 'Rule active' : 'No active rule'}
            </span>
            {detector?.detail ? (
              <span className="block text-[11px] text-muted">{detector.detail}</span>
            ) : null}
          </span>
        </div>

        <div className="border-t border-line/50 pt-3">
          <SchedulePainter rules={config.rules} onCommit={commitRules} />
        </div>
      </SettingsPanel>

      {config.rules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line/80 bg-surface/50 p-6 text-center">
          <Icon name="calendar" className="mx-auto h-5 w-5 text-muted" />
          <p className="mt-2 text-sm font-medium">No awake windows yet</p>
          <p className="mt-1 text-xs text-muted">
            Add one for weekday work hours or an overnight backup.
          </p>
          <Button size="sm" variant="primary" className="mt-3" onClick={addRule}>
            <Icon name="plus" className="h-3.5 w-3.5" />
            Add window
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {config.rules.map((rule) => (
            <RuleEditor
              key={rule.id}
              rule={rule}
              onChange={(nextRule) =>
                commitRules(config.rules.map((entry) => (entry.id === rule.id ? nextRule : entry)))
              }
              onDelete={() => commitRules(config.rules.filter((entry) => entry.id !== rule.id))}
            />
          ))}
        </div>
      )}

      <Note>
        Windows that cross midnight belong to their start day: “Mon 22:00–02:00” covers Tuesday
        01:00. If start and end are identical, the whole selected day is active.
      </Note>
    </div>
  );
}

function RuleEditor({
  rule,
  onChange,
  onDelete,
}: {
  rule: ScheduleRule;
  onChange: (next: ScheduleRule) => void;
  onDelete: () => void;
}): JSX.Element {
  const [draft, setDraft] = useState<ScheduleRule>(rule);

  useEffect(() => {
    setDraft(rule);
  }, [rule]);

  const error = validateRule(draft);
  const dirty = !sameRule(draft, rule);
  const nextRun = useMemo(
    () => nextScheduledRun([draft], new Date()),
    [draft],
  );

  const commit = (candidate: ScheduleRule): void => {
    setDraft(candidate);
    if (validateRule(candidate) === null) onChange(candidate);
  };

  const toggleDay = (day: number): void => {
    const days = draft.days.includes(day)
      ? draft.days.filter((entry) => entry !== day)
      : [...draft.days, day].sort((a, b) => a - b);
    commit({ ...draft, days });
  };

  return (
    <div className="rounded-2xl border border-line/80 bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <input
          aria-label="Rule name"
          value={draft.label}
          maxLength={80}
          onChange={(event) => setDraft({ ...draft, label: event.target.value })}
          onBlur={() => commit(draft)}
          className="h-8 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 text-sm font-semibold outline-none transition hover:border-line/70 focus:border-accent/60 focus:bg-elevated"
        />
        <Switch
          label={`Enable ${draft.label}`}
          checked={draft.enabled}
          onChange={(enabled) => commit({ ...draft, enabled })}
          size="sm"
        />
        <button
          type="button"
          aria-label={`Delete ${draft.label}`}
          onClick={onDelete}
          className="rounded-lg p-1.5 text-muted transition hover:bg-bad/10 hover:text-bad"
        >
          <Icon name="trash" className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1">
        {DAY_NAMES.map((day, index) => {
          const selected = draft.days.includes(index);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected}
              aria-label={day}
              onClick={() => toggleDay(index)}
              className={cn(
                'h-7 min-w-[38px] rounded-lg border text-[11px] font-medium transition',
                selected
                  ? 'border-accent/40 bg-accent-soft text-accent'
                  : 'border-line/70 bg-elevated/40 text-muted hover:text-ink',
              )}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-[11px] text-muted">
          From
          <input
            type="time"
            aria-label="Start time"
            value={draft.start}
            onChange={(event) => setDraft({ ...draft, start: event.target.value })}
            onBlur={() => commit(draft)}
            className="h-8 rounded-lg border border-line/80 bg-elevated px-2 text-xs tabular-nums outline-none focus:border-accent/60"
          />
        </label>
        <label className="flex items-center gap-1.5 text-[11px] text-muted">
          to
          <input
            type="time"
            aria-label="End time"
            value={draft.end}
            onChange={(event) => setDraft({ ...draft, end: event.target.value })}
            onBlur={() => commit(draft)}
            className="h-8 rounded-lg border border-line/80 bg-elevated px-2 text-xs tabular-nums outline-none focus:border-accent/60"
          />
        </label>
        <span className="ml-auto text-[10px] text-muted">
          {draft.enabled
            ? nextRun
              ? `Next ${formatDateTime(nextRun.at)}`
              : 'No upcoming run'
            : 'Disabled'}
        </span>
      </div>

      {error ? <p className="mt-2 text-[11px] text-warn">{error}</p> : null}

      {dirty ? (
        <div className="mt-2 flex items-center gap-2">
          <Button size="sm" variant="primary" disabled={error !== null} onClick={() => onChange(draft)}>
            Apply
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDraft(rule)}>
            Discard
          </Button>
          <span className="text-[10px] text-warn">Unsaved changes</span>
        </div>
      ) : null}
    </div>
  );
}

function sameRule(a: ScheduleRule, b: ScheduleRule): boolean {
  return (
    a.label === b.label &&
    a.enabled === b.enabled &&
    a.start === b.start &&
    a.end === b.end &&
    a.days.length === b.days.length &&
    a.days.every((day, index) => day === b.days[index])
  );
}
