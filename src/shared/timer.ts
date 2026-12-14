import { TIMER_MINUTES } from './defaults';
import type { ManualState, TimerMode } from './types';

export interface ManualSeed {
  enabled: boolean;
  mode: TimerMode;
  expiresAt: number | null;
  startedAt: number | null;
}

/** Duration in ms for a timer mode, or null for infinite. */
export function durationForMode(mode: TimerMode): number | null {
  const minutes = TIMER_MINUTES[mode];
  return minutes === null ? null : minutes * 60_000;
}

export function remainingMs(expiresAt: number | null, now: number): number | null {
  if (expiresAt === null) return null;
  return Math.max(0, expiresAt - now);
}

export function hasExpired(expiresAt: number | null, now: number): boolean {
  return expiresAt !== null && expiresAt <= now;
}

/**
 * Turn a persisted manual seed into a live state. A finite timer that expired
 * while Lumomamto was closed is cleared instead of being restored as active.
 */
export function restoreManual(seed: ManualSeed, now: number): ManualState {
  if (!seed.enabled) {
    return {
      enabled: false,
      mode: seed.mode,
      expiresAt: null,
      startedAt: null,
      remainingMs: null,
    };
  }
  if (seed.expiresAt !== null && seed.expiresAt <= now) {
    return {
      enabled: false,
      mode: seed.mode,
      expiresAt: null,
      startedAt: null,
      remainingMs: null,
    };
  }
  return {
    enabled: true,
    mode: seed.mode,
    expiresAt: seed.expiresAt,
    startedAt: seed.startedAt,
    remainingMs: remainingMs(seed.expiresAt, now),
  };
}

/** Start a timer (or infinite keep-awake) now. */
export function startManual(mode: TimerMode, now: number): ManualState {
  const duration = durationForMode(mode);
  const expiresAt = duration === null ? null : now + duration;
  return {
    enabled: true,
    mode,
    expiresAt,
    startedAt: now,
    remainingMs: duration,
  };
}

export function stopManual(mode: TimerMode): ManualState {
  return {
    enabled: false,
    mode,
    expiresAt: null,
    startedAt: null,
    remainingMs: null,
  };
}

/** Recompute countdown for a state snapshot. */
export function tickManual(state: ManualState, now: number): ManualState {
  if (!state.enabled) return state;
  return { ...state, remainingMs: remainingMs(state.expiresAt, now) };
}
