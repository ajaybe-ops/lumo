import type { TimerMode } from '@shared/types';
import { TIMER_MODE_LABELS } from '@shared/defaults';
import { cn } from '../lib/cn';

const modes: Array<{ mode: TimerMode; short: string }> = [
  { mode: '15m', short: '15m' },
  { mode: '30m', short: '30m' },
  { mode: '1h', short: '1h' },
  { mode: '2h', short: '2h' },
  { mode: 'infinite', short: '∞' },
];

export function TimerPicker({
  current,
  active,
  disableInfinite,
  onSelect,
}: {
  current: TimerMode;
  active: boolean;
  disableInfinite: boolean;
  onSelect: (mode: TimerMode) => void;
}): JSX.Element {
  return (
    <div
      role="group"
      aria-label="Keep-awake timer"
      className="grid grid-cols-5 gap-1.5"
    >
      {modes.map((entry) => {
        const disabled = entry.mode === 'infinite' && disableInfinite;
        const selected = active && current === entry.mode;
        return (
          <button
            key={entry.mode}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            title={
              disabled
                ? 'Disabled while Proof-of-Work is on'
                : TIMER_MODE_LABELS[entry.mode]
            }
            onClick={() => onSelect(entry.mode)}
            className={cn(
              'flex h-9 items-center justify-center rounded-xl border text-xs font-medium transition',
              selected
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-line/80 bg-surface text-muted hover:bg-elevated hover:text-ink',
              disabled && 'cursor-not-allowed opacity-40 hover:bg-surface hover:text-muted',
            )}
          >
            {entry.short}
          </button>
        );
      })}
    </div>
  );
}
