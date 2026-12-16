import { useEffect, useMemo, useRef, useState } from 'react';
import { DAY_NAMES } from '@shared/types';
import type { ScheduleRule } from '@shared/types';
import { cn } from '../../lib/cn';

/** 0 = free, 1 = awake (enabled), 2 = saved but paused. */
type Cell = 0 | 1 | 2;
type Matrix = Cell[][];

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

const toMatrix = (rules: ScheduleRule[]): Matrix => {
  const matrix: Matrix = DAY_NAMES.map(() => Array<Cell>(24).fill(0));
  for (const rule of rules) {
    const startMatch = /^(\d{2}):(\d{2})$/.exec(rule.start);
    const endMatch = /^(\d{2}):(\d{2})$/.exec(rule.end);
    if (!startMatch || !endMatch) continue;
    const start = Number(startMatch[1]);
    const end = Number(endMatch[1]);
    const state: Cell = rule.enabled ? 1 : 2;

    for (const day of rule.days) {
      if (day < 0 || day > 6) continue;

      if (start === end) {
        // Whole day.
        for (let hour = 0; hour < 24; hour += 1) matrix[day]![hour] = state;
        continue;
      }
      if (start < end) {
        for (let hour = start; hour < end; hour += 1) matrix[day]![hour] = state;
        continue;
      }
      // Overnight: this day owns start → midnight, the next day owns 0 → end.
      for (let hour = start; hour < 24; hour += 1) matrix[day]![hour] = state;
      const nextDay = (day + 1) % 7;
      for (let hour = 0; hour < end; hour += 1) matrix[nextDay]![hour] = state;
    }
  }
  return matrix;
};

const pad = (hour: number): string => `${hour.toString().padStart(2, '0')}:00`;

const daysLabel = (days: number[]): string => {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  if (sorted.length === 5 && sorted.every((day, index) => day === index + 1)) {
    return 'Weekdays';
  }
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) return 'Weekend';
  return sorted.map((day) => DAY_NAMES[day]).join(', ');
};

/** Turn painted cells back into rules, merging days that share a time range. */
export function matrixToRules(matrix: Matrix, previous: ScheduleRule[]): ScheduleRule[] {
  const groups = new Map<
    string,
    { start: string; end: string; enabled: boolean; days: number[] }
  >();

  matrix.forEach((row, day) => {
    let hour = 0;
    while (hour < 24) {
      const state = row[hour];
      if (state === 0) {
        hour += 1;
        continue;
      }
      let end = hour;
      while (end < 24 && row[end] === state) end += 1;

      const start = pad(hour);
      const finish = end === 24 ? '00:00' : pad(end);
      const key = `${start}-${finish}-${state}`;
      const existing = groups.get(key);
      if (existing) {
        existing.days.push(day);
      } else {
        groups.set(key, {
          start,
          end: finish,
          enabled: state === 1,
          days: [day],
        });
      }
      hour = end;
    }
  });

  return [...groups.values()].map((group) => {
    const days = group.days.sort((a, b) => a - b);
    const match = previous.find(
      (rule) =>
        rule.start === group.start &&
        rule.end === group.end &&
        rule.enabled === group.enabled &&
        rule.days.length === days.length &&
        rule.days.every((day, index) => day === days[index]),
    );
    const range =
      group.start === group.end
        ? 'all day'
        : `${group.start}–${group.end === '00:00' ? '24:00' : group.end}`;
    return {
      id:
        match?.id ??
        (typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `rule-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`),
      label: match?.label ?? `${daysLabel(days)} · ${range}`,
      enabled: group.enabled,
      days,
      start: group.start,
      end: group.end,
    } satisfies ScheduleRule;
  });
}

export function SchedulePainter({
  rules,
  onCommit,
}: {
  rules: ScheduleRule[];
  onCommit: (rules: ScheduleRule[]) => void;
}): JSX.Element {
  const [matrix, setMatrix] = useState<Matrix>(() => toMatrix(rules));
  const dragRef = useRef<{ value: Cell; touched: boolean } | null>(null);
  const matrixRef = useRef<Matrix>(matrix);
  const [dragging, setDragging] = useState(false);

  const signature = useMemo(() => JSON.stringify(rules), [rules]);

  const writeMatrix = (updater: (current: Matrix) => Matrix): void => {
    const next = updater(matrixRef.current);
    matrixRef.current = next;
    setMatrix(next);
  };

  useEffect(() => {
    const parsed = JSON.parse(signature) as ScheduleRule[];
    const next = toMatrix(parsed);
    matrixRef.current = next;
    setMatrix(next);
  }, [signature]);

  useEffect(() => {
    const finish = (): void => {
      const drag = dragRef.current;
      dragRef.current = null;
      setDragging(false);
      if (!drag?.touched) return;
      onCommit(matrixToRules(matrixRef.current, JSON.parse(signature) as ScheduleRule[]));
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    return () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
    };
  }, [onCommit, signature]);

  const apply = (day: number, hour: number, mode: 'start' | 'move'): void => {
    if (mode === 'start') {
      const current = matrixRef.current[day]![hour]!;
      const value: Cell = current === 1 ? 0 : 1;
      dragRef.current = { value, touched: true };
      setDragging(true);
      writeMatrix((prev) => paintCell(prev, day, hour, value));
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    writeMatrix((prev) => paintCell(prev, day, hour, drag.value));
  };

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[10.5px] text-muted">
          Drag to paint awake hours. Click again to clear.
        </p>
        <div className="flex items-center gap-2.5 text-[9.5px] text-faint">
          <span className="flex items-center gap-1">
            <span className="aurora-fill h-2 w-2 rounded-[3px]" aria-hidden="true" />
            awake
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-[3px] border border-dashed border-lineStrong/70" aria-hidden="true" />
            paused
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        data-painter="week"
        className={cn(
          'rounded-xl border border-line/60 bg-inset/40 p-2',
          dragging && 'cursor-crosshair',
        )}
      >
        <div className="flex gap-1">
          <div className="w-6 shrink-0" />
          {DAY_NAMES.map((day) => (
            <div
              key={day}
              className="flex-1 pb-1 text-center text-[9px] font-medium uppercase tracking-wide text-faint"
            >
              {day.slice(0, 1)}
            </div>
          ))}
        </div>

        <div className="flex gap-1">
          <div className="flex w-6 shrink-0 flex-col">
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="flex h-[13px] items-center justify-end pr-1 text-[8px] tabular leading-none text-faint/80"
              >
                {hour % 3 === 0 ? hour.toString().padStart(2, '0') : ''}
              </div>
            ))}
          </div>

          {DAY_NAMES.map((day, dayIndex) => (
            <div key={day} className="flex flex-1 flex-col overflow-hidden rounded-[5px]">
              {HOURS.map((hour) => {
                const state = matrix[dayIndex]![hour]!;
                const prev = hour > 0 ? matrix[dayIndex]![hour - 1]! : 0;
                const next = hour < 23 ? matrix[dayIndex]![hour + 1]! : 0;
                const left = dayIndex > 0 ? matrix[dayIndex - 1]![hour]! : 0;
                const right = dayIndex < DAY_NAMES.length - 1 ? matrix[dayIndex + 1]![hour]! : 0;
                return (
                  <div
                    key={hour}
                    data-state={state}
                    data-day={dayIndex}
                    data-hour={hour}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      apply(dayIndex, hour, 'start');
                    }}
                    onPointerEnter={() => apply(dayIndex, hour, 'move')}
                    className={cn(
                      'h-[13px] border-b border-canvas/60 transition-colors duration-75',
                      state === 1 && 'aurora-fill',
                      state === 0 && 'bg-elevated/25 hover:bg-aurora1/20',
                      hour === 0 && 'rounded-t-[5px]',
                      hour === 23 && 'rounded-b-[5px] border-b-0',
                    )}
                  >
                    {state === 2 ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'block h-full bg-elevated/60',
                          prev !== 2 && 'border-t border-dashed border-lineStrong/55',
                          next !== 2 && 'border-b border-dashed border-lineStrong/55',
                          left !== 2 && 'border-l border-dashed border-lineStrong/55',
                          right !== 2 && 'border-r border-dashed border-lineStrong/55',
                          hour === 0 && 'rounded-t-[5px]',
                          hour === 23 && 'rounded-b-[5px]',
                        )}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function paintCell(matrix: Matrix, day: number, hour: number, value: Cell): Matrix {
  const current = matrix[day]![hour]!;
  if (value === 1 ? current === 1 : current !== 1) return matrix;
  const next = matrix.map((row) => [...row]);
  next[day]![hour] = value;
  return next;
}
