import type { PowerBackend } from '../power/types';

export interface LockOwnerInfo {
  owner: string;
  reason: string;
  since: number;
}

export interface LockManagerState {
  engaged: boolean;
  mode: 'native' | 'fallback' | null;
  backend: string;
  owners: LockOwnerInfo[];
}

export interface LockManagerOptions {
  /** Called with a friendly message when native power control fails. */
  onError?: (message: string) => void;
  /** Optional secondary mechanism (Electron powerSaveBlocker in the app). */
  fallbackStart?: () => void;
  fallbackStop?: () => void;
}

/**
 * Reference-counted owner of the platform power lock.
 *
 * Invariants:
 *  - At most one OS-level lock is held at any time.
 *  - The OS lock is engaged only on the 0 → 1 owner transition.
 *  - The OS lock is released only on the 1 → 0 owner transition.
 *  - acquire/release are idempotent and can be called in any order.
 *  - Operations are serialised, so overlapping calls cannot double-spawn
 *    caffeinate / PowerShell / systemd-inhibit.
 */
export class PowerLockManager {
  private owners = new Map<string, LockOwnerInfo>();
  private mode: 'native' | 'fallback' | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly backend: PowerBackend,
    private readonly options: LockManagerOptions = {},
  ) {}

  get isEngaged(): boolean {
    return this.mode !== null;
  }

  get state(): LockManagerState {
    return {
      engaged: this.mode !== null,
      mode: this.mode,
      backend: this.backend.id,
      owners: [...this.owners.values()],
    };
  }

  acquire(owner: string, reason: string): Promise<void> {
    const existing = this.owners.get(owner);
    this.owners.set(owner, {
      owner,
      reason,
      since: existing?.since ?? Date.now(),
    });
    if (this.mode !== null) return this.queue;
    return this.enqueue(async () => {
      if (this.mode !== null || this.owners.size === 0) return;
      await this.engage();
    });
  }

  release(owner: string): Promise<void> {
    const removed = this.owners.delete(owner);
    if (!removed) return this.queue;
    if (this.owners.size > 0) return this.queue;
    return this.enqueue(async () => {
      if (this.owners.size !== 0 || this.mode === null) return;
      await this.disengage();
    });
  }

  async releaseAll(): Promise<void> {
    this.owners.clear();
    await this.enqueue(async () => {
      if (this.mode === null) return;
      await this.disengage();
    });
  }

  /** Synchronous cleanup for process exit / crash handlers. */
  killNow(): void {
    this.owners.clear();
    const wasEngaged = this.mode !== null;
    this.mode = null;
    try {
      this.backend.killNow();
    } catch {
      /* never throw from a signal handler */
    }
    if (wasEngaged && this.options.fallbackStop) {
      try {
        this.options.fallbackStop();
      } catch {
        /* ignore */
      }
    }
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    this.queue = this.queue
      .then(task)
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        this.options.onError?.(message);
      });
    return this.queue;
  }

  private async engage(): Promise<void> {
    try {
      await this.backend.engage();
      this.mode = 'native';
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.options.onError?.(
        `Native power control failed (${message}). Falling back to the Electron power blocker.`,
      );
    }

    if (this.options.fallbackStart) {
      try {
        this.options.fallbackStart();
        this.mode = 'fallback';
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.options.onError?.(`Could not keep the system awake: ${message}`);
        this.mode = null;
        return;
      }
    }
    this.mode = null;
  }

  private async disengage(): Promise<void> {
    const mode = this.mode;
    this.mode = null;
    if (mode === 'native') {
      try {
        await this.backend.disengage();
      } catch {
        this.backend.killNow();
      }
    } else if (mode === 'fallback') {
      try {
        this.options.fallbackStop?.();
      } catch {
        /* ignore */
      }
    }
  }
}
