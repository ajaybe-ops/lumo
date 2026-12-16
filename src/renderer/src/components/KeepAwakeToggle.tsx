import { useEffect, useMemo, useState } from 'react';
import { formatDuration } from '@shared/format';
import { cn } from '../lib/cn';
import { Icon } from './Icon';

interface Particle {
  x: number;
  size: number;
  duration: number;
  delay: number;
  hue: 1 | 2 | 3;
}

/** Deterministic particle field — no Math.random so frames never jump. */
const PARTICLES: Particle[] = [
  { x: -54, size: 4, duration: 7.5, delay: 0, hue: 1 },
  { x: -28, size: 3, duration: 6.2, delay: 1.4, hue: 2 },
  { x: -6, size: 5, duration: 8.4, delay: 2.8, hue: 3 },
  { x: 18, size: 3, duration: 6.8, delay: 0.7, hue: 1 },
  { x: 38, size: 4, duration: 7.9, delay: 3.6, hue: 2 },
  { x: 58, size: 3, duration: 6.4, delay: 2.1, hue: 3 },
  { x: 74, size: 4, duration: 8.8, delay: 4.4, hue: 1 },
];

export function KeepAwakeToggle({
  engaged,
  awake,
  forced,
  remaining,
  onToggle,
}: {
  engaged: boolean;
  awake: boolean;
  forced: boolean;
  remaining: number | null;
  onToggle: () => void;
}): JSX.Element {
  /** Replay the activation spring only when the lock actually turns on. */
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (awake) setPulse((value) => value + 1);
  }, [awake]);

  const urgent = remaining !== null && remaining > 0 && remaining <= 30_000;
  const label = awake ? 'Awake' : engaged ? 'Paused' : 'Resting';
  const hint = engaged
    ? 'Tap to release'
    : awake
      ? 'Held automatically'
      : 'Tap to keep awake';

  const countdown = useMemo(
    () => (remaining === null ? null : formatDuration(remaining)),
    [remaining],
  );

  return (
    <div className="relative flex flex-col items-center">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={engaged}
        aria-label={engaged ? 'Turn keep-awake off' : 'Turn keep-awake on'}
        className={cn('hero-toggle', awake && 'hero-toggle--awake', forced && 'hero-toggle--paused')}
      >
        <span className="hero-toggle__glow" aria-hidden="true" />
        <span className="hero-toggle__ring" aria-hidden="true" />

        {awake ? (
          <span className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
            {PARTICLES.map((particle, index) => (
              <span
                key={index}
                className="hero-particle"
                style={
                  {
                    '--x': `${particle.x}px`,
                    '--size': `${particle.size}px`,
                    '--drift-dur': `${particle.duration}s`,
                    '--drift-delay': `${particle.delay}s`,
                    '--particle': `var(--aurora-${particle.hue})`,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        ) : null}

        <span
          key={pulse}
          className={cn('hero-toggle__body', awake && 'hero-toggle__body--active')}
        >
          <span className="flex flex-col items-center gap-1">
            <Icon
              name={awake ? 'sun' : forced ? 'lock' : 'moon'}
              className={cn(
                'hero-toggle__icon h-7 w-7',
                awake && 'drop-shadow-[0_2px_8px_oklch(0.1_0_0/0.35)]',
              )}
              strokeWidth={1.7}
            />
            <span className="hero-toggle__label text-[15px] font-semibold leading-5">
              {label}
            </span>

            {countdown ? (
              <span
                className={cn(
                  'hero-toggle__count font-mono text-[25px] font-medium leading-8',
                  urgent && 'hero-toggle__count--urgent',
                )}
                aria-hidden="true"
              >
                {countdown}
              </span>
            ) : (
              <span className="hero-toggle__sub text-[9.5px] uppercase tracking-[0.2em]">
                {hint}
              </span>
            )}

            {countdown ? (
              <span className="hero-toggle__sub text-[9.5px] uppercase tracking-[0.18em]">
                {urgent ? 'Ending soon' : hint}
              </span>
            ) : null}
          </span>
        </span>
      </button>

      <p className="sr-only" aria-live="polite">
        {awake
          ? `Screen is being kept awake${countdown ? `, ${countdown} remaining` : ''}.`
          : engaged
            ? 'Keep-awake is paused.'
            : 'Screen can sleep.'}
      </p>
    </div>
  );
}
