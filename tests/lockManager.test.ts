import { describe, expect, it, vi } from 'vitest';
import { PowerLockManager } from '../src/main/core/PowerLockManager';
import type { PowerBackend } from '../src/main/power/types';

class FakeBackend implements PowerBackend {
  readonly id = 'fake';
  engageCalls = 0;
  disengageCalls = 0;
  killCalls = 0;
  engaged = false;
  failEngage = false;
  failDisengage = false;

  async engage(): Promise<void> {
    this.engageCalls += 1;
    if (this.failEngage) throw new Error('boom');
    this.engaged = true;
  }

  async disengage(): Promise<void> {
    this.disengageCalls += 1;
    if (this.failDisengage) throw new Error('cannot stop');
    this.engaged = false;
  }

  killNow(): void {
    this.killCalls += 1;
    this.engaged = false;
  }
}

describe('PowerLockManager', () => {
  it('engages once for many owners', async () => {
    const backend = new FakeBackend();
    const lock = new PowerLockManager(backend);

    await lock.acquire('manual', 'Timer');
    await lock.acquire('meeting', 'Zoom');
    await lock.acquire('download', 'Big file');

    expect(backend.engageCalls).toBe(1);
    expect(lock.state.engaged).toBe(true);
    expect(lock.state.owners).toHaveLength(3);
    expect(lock.state.mode).toBe('native');
  });

  it('releases only when the final owner leaves', async () => {
    const backend = new FakeBackend();
    const lock = new PowerLockManager(backend);

    await lock.acquire('manual', 'Timer');
    await lock.acquire('meeting', 'Zoom');
    await lock.release('manual');
    expect(backend.disengageCalls).toBe(0);
    expect(lock.isEngaged).toBe(true);

    await lock.release('meeting');
    expect(backend.disengageCalls).toBe(1);
    expect(backend.engaged).toBe(false);
    expect(lock.isEngaged).toBe(false);
  });

  it('is idempotent for repeated acquire and release calls', async () => {
    const backend = new FakeBackend();
    const lock = new PowerLockManager(backend);

    await lock.acquire('manual', 'Timer');
    await lock.acquire('manual', 'Timer again');
    await lock.release('manual');
    await lock.release('manual');
    await lock.release('ghost');

    expect(backend.engageCalls).toBe(1);
    expect(backend.disengageCalls).toBe(1);
    expect(lock.state.owners).toHaveLength(0);
  });

  it('keeps the original owner timestamp when the reason changes', async () => {
    const backend = new FakeBackend();
    const lock = new PowerLockManager(backend);

    await lock.acquire('manual', 'First');
    const since = lock.state.owners[0]?.since;
    await lock.acquire('manual', 'Second');

    expect(lock.state.owners[0]?.since).toBe(since);
    expect(lock.state.owners[0]?.reason).toBe('Second');
  });

  it('falls back to the Electron blocker when native engaging fails', async () => {
    const backend = new FakeBackend();
    backend.failEngage = true;
    const onError = vi.fn();
    const fallbackStart = vi.fn();
    const fallbackStop = vi.fn();

    const lock = new PowerLockManager(backend, { onError, fallbackStart, fallbackStop });
    await lock.acquire('manual', 'Timer');

    expect(onError).toHaveBeenCalledOnce();
    expect(fallbackStart).toHaveBeenCalledOnce();
    expect(lock.state.mode).toBe('fallback');
    expect(lock.isEngaged).toBe(true);

    await lock.release('manual');
    expect(fallbackStop).toHaveBeenCalledOnce();
    expect(lock.isEngaged).toBe(false);
  });

  it('reports an error and stays disengaged when both paths fail', async () => {
    const backend = new FakeBackend();
    backend.failEngage = true;
    const onError = vi.fn();
    const lock = new PowerLockManager(backend, {
      onError,
      fallbackStart: () => {
        throw new Error('no fallback');
      },
    });

    await lock.acquire('manual', 'Timer');
    expect(onError).toHaveBeenCalledTimes(2);
    expect(lock.isEngaged).toBe(false);
  });

  it('killNow releases everything synchronously without awaiting', async () => {
    const backend = new FakeBackend();
    const fallbackStop = vi.fn();
    const lock = new PowerLockManager(backend, { fallbackStop });

    await lock.acquire('a', 'A');
    await lock.acquire('b', 'B');
    lock.killNow();

    expect(backend.killCalls).toBe(1);
    expect(lock.isEngaged).toBe(false);
    expect(lock.state.owners).toHaveLength(0);
  });

  it('releaseAll drops every owner and one disengage', async () => {
    const backend = new FakeBackend();
    const lock = new PowerLockManager(backend);
    await lock.acquire('a', 'A');
    await lock.acquire('b', 'B');

    await lock.releaseAll();
    expect(backend.disengageCalls).toBe(1);
    expect(lock.state.owners).toHaveLength(0);
  });

  it('survives a failing disengage by killing the backend', async () => {
    const backend = new FakeBackend();
    backend.failDisengage = true;
    const lock = new PowerLockManager(backend);

    await lock.acquire('manual', 'Timer');
    await lock.release('manual');

    expect(backend.killCalls).toBe(1);
    expect(lock.isEngaged).toBe(false);
  });
});
