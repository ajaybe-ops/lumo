import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { commandExists } from '../util/exec';
import type { PowerBackend } from './types';

/**
 * Linux: `systemd-inhibit` (works on X11 and Wayland) with an X11 fallback.
 *
 * `systemd-inhibit --what=idle:sleep --mode=block sh -c "<watcher>"`
 * keeps an inhibitor lock for as long as the watcher runs. The watcher polls
 * Lumomamto's PID so the lock disappears with the app even after a hard crash.
 *
 * Fallback for systems without logind: `xset s off -dpms`. This unavoidably
 * replaces the user's X11 blanking settings; we restore the common default
 * (`xset s on +dpms`) on release and document the limitation.
 */
export class LinuxPowerBackend implements PowerBackend {
  readonly id = 'systemd-inhibit/xset';
  private child: ChildProcess | null = null;
  private xsetActive = false;
  private systemdAvailable: boolean | null = null;

  get engaged(): boolean {
    return this.child !== null || this.xsetActive;
  }

  async engage(): Promise<void> {
    if (this.engaged) return;
    if (this.systemdAvailable === null) {
      this.systemdAvailable = await commandExists('systemd-inhibit');
    }

    if (this.systemdAvailable) {
      try {
        await this.engageSystemd();
        return;
      } catch {
        this.systemdAvailable = false;
      }
    }

    await this.engageXset();
  }

  private async engageSystemd(): Promise<void> {
    const watcher = `while kill -0 ${Math.floor(process.pid)} 2>/dev/null; do sleep 5; done`;
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        'systemd-inhibit',
        [
          '--what=idle:sleep',
          '--who=Lumomamto',
          '--why=Smart keep-awake',
          '--mode=block',
          'sh',
          '-c',
          watcher,
        ],
        { stdio: 'ignore' },
      );
      this.child = child;

      let settled = false;
      child.once('error', (error) => {
        if (settled) return;
        settled = true;
        this.child = null;
        reject(error);
      });
      child.once('spawn', () => {
        // systemd-inhibit stays in the foreground for as long as the watcher
        // runs. A quick exit means logind/D-Bus refused the lock (common in
        // containers), so give it half a second before calling it engaged.
        setTimeout(() => {
          if (settled) return;
          if (child.exitCode !== null) {
            settled = true;
            this.child = null;
            reject(new Error(`systemd-inhibit exited with code ${child.exitCode}`));
            return;
          }
          settled = true;
          resolve();
        }, 500).unref();
      });
      child.once('exit', () => {
        if (this.child === child) this.child = null;
      });
    });
  }

  private async engageXset(): Promise<void> {
    const result = spawnSync('xset', ['s', 'off', '-dpms'], { encoding: 'utf8' });
    if (result.error || result.status !== 0) {
      throw new Error(
        `No usable Linux power API: systemd-inhibit unavailable and xset failed (${result.error?.message ?? result.stderr})`,
      );
    }
    this.xsetActive = true;
  }

  async disengage(): Promise<void> {
    const child = this.child;
    this.child = null;
    if (child) {
      child.kill('SIGTERM');
    }
    if (this.xsetActive) {
      this.xsetActive = false;
      spawnSync('xset', ['s', 'on', '+dpms'], { encoding: 'utf8' });
    }
  }

  killNow(): void {
    const child = this.child;
    this.child = null;
    if (child) {
      try {
        child.kill('SIGTERM');
      } catch {
        /* gone */
      }
    }
    if (this.xsetActive) {
      this.xsetActive = false;
      try {
        spawnSync('xset', ['s', 'on', '+dpms'], { encoding: 'utf8' });
      } catch {
        /* no display server */
      }
    }
  }
}
