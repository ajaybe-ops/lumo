import { describe, expect, it } from 'vitest';
import {
  durationForMode,
  hasExpired,
  remainingMs,
  restoreManual,
  startManual,
  stopManual,
  tickManual,
} from '@shared/timer';

const NOW = 1_800_000_000_000;

describe('durationForMode', () => {
  it('maps finite modes to milliseconds', () => {
    expect(durationForMode('15m')).toBe(15 * 60_000);
    expect(durationForMode('30m')).toBe(30 * 60_000);
    expect(durationForMode('1h')).toBe(60 * 60_000);
    expect(durationForMode('2h')).toBe(120 * 60_000);
  });

  it('maps infinite to null', () => {
    expect(durationForMode('infinite')).toBeNull();
  });
});

describe('startManual', () => {
  it('starts a finite countdown', () => {
    const state = startManual('30m', NOW);
    expect(state.enabled).toBe(true);
    expect(state.mode).toBe('30m');
    expect(state.startedAt).toBe(NOW);
    expect(state.expiresAt).toBe(NOW + 30 * 60_000);
    expect(state.remainingMs).toBe(30 * 60_000);
  });

  it('starts an unlimited state for infinite', () => {
    const state = startManual('infinite', NOW);
    expect(state.enabled).toBe(true);
    expect(state.expiresAt).toBeNull();
    expect(state.remainingMs).toBeNull();
  });
});

describe('remainingMs / hasExpired', () => {
  it('never reports a negative remaining time', () => {
    expect(remainingMs(NOW - 5_000, NOW)).toBe(0);
    expect(remainingMs(NOW + 5_000, NOW)).toBe(5_000);
    expect(remainingMs(null, NOW)).toBeNull();
  });

  it('detects expiry exactly at the boundary', () => {
    expect(hasExpired(NOW, NOW)).toBe(true);
    expect(hasExpired(NOW - 1, NOW)).toBe(true);
    expect(hasExpired(NOW + 1, NOW)).toBe(false);
    expect(hasExpired(null, NOW)).toBe(false);
  });
});

describe('tickManual', () => {
  it('recomputes the countdown', () => {
    const state = startManual('1h', NOW);
    const ticked = tickManual(state, NOW + 10 * 60_000);
    expect(ticked.remainingMs).toBe(50 * 60_000);
    expect(ticked.enabled).toBe(true);
  });

  it('leaves an inactive state untouched', () => {
    const off = stopManual('30m');
    expect(tickManual(off, NOW)).toEqual(off);
  });
});

describe('restoreManual', () => {
  it('restores a still-valid timer', () => {
    const restored = restoreManual(
      { enabled: true, mode: '30m', expiresAt: NOW + 60_000, startedAt: NOW - 60_000 },
      NOW,
    );
    expect(restored.enabled).toBe(true);
    expect(restored.remainingMs).toBe(60_000);
  });

  it('clears a timer that expired while Lumomamto was closed', () => {
    const restored = restoreManual(
      { enabled: true, mode: '15m', expiresAt: NOW - 1, startedAt: NOW - 900_000 },
      NOW,
    );
    expect(restored.enabled).toBe(false);
    expect(restored.expiresAt).toBeNull();
    expect(restored.remainingMs).toBeNull();
  });

  it('preserves an infinite timer across restarts', () => {
    const restored = restoreManual(
      { enabled: true, mode: 'infinite', expiresAt: null, startedAt: NOW - 1_000 },
      NOW,
    );
    expect(restored.enabled).toBe(true);
    expect(restored.expiresAt).toBeNull();
    expect(restored.remainingMs).toBeNull();
  });

  it('returns a clean state when disabled', () => {
    const restored = restoreManual(
      { enabled: false, mode: '2h', expiresAt: NOW + 1_000, startedAt: NOW },
      NOW,
    );
    expect(restored.enabled).toBe(false);
    expect(restored.expiresAt).toBeNull();
    expect(restored.startedAt).toBeNull();
  });
});
