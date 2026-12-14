import { spawn, type ChildProcess } from 'node:child_process';
import type { PowerBackend } from './types';

/**
 * macOS: `caffeinate -d -i -w <lumomamto-pid>`
 *
 * -d  prevent the display from sleeping
 * -i  prevent the system from idle-sleeping
 * -w  wait for the given PID, then exit
 *
 * `-w` is the crash-safety net: if Lumomamto is killed with SIGKILL (no cleanup
 * possible), caffeinate notices the parent is gone and exits on its own, so the
 * machine can never be left permanently awake by a zombie process.
 */
export class MacPowerBackend implements PowerBackend {
  readonly id = 'caffeinate';
  private child: ChildProcess | null = null;

  get engaged(): boolean {
    return this.child !== null;
  }

  async engage(): Promise<void> {
    if (this.child) return;
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        '/usr/bin/caffeinate',
        ['-d', '-i', '-w', String(process.pid)],
        { stdio: 'ignore' },
      );
      this.child = child;

      const onError = (error: Error): void => {
        this.child = null;
        reject(error);
      };
      child.once('error', onError);
      child.once('spawn', () => {
        child.off('error', onError);
        child.once('exit', () => {
          if (this.child === child) this.child = null;
        });
        resolve();
      });
    });
  }

  async disengage(): Promise<void> {
    const child = this.child;
    if (!child) return;
    this.child = null;
    child.kill('SIGTERM');
    // caffeinate exits immediately on SIGTERM; give it a moment, then insist.
    setTimeout(() => {
      if (child.exitCode === null && !child.killed) {
        try {
          child.kill('SIGKILL');
        } catch {
          /* already gone */
        }
      }
    }, 800).unref();
  }

  killNow(): void {
    const child = this.child;
    this.child = null;
    if (!child) return;
    try {
      child.kill('SIGKILL');
    } catch {
      /* already gone */
    }
  }
}
