import type { PresentationSettings } from '@shared/types';
import { run } from './util/exec';
import { logger } from './logger';

const DND_SHORTCUT_ON = 'Lumomamto Presentation On';
const DND_SHORTCUT_OFF = 'Lumomamto Presentation Off';

/**
 * IDEA 4 — Presentation Mode.
 *
 * Display sleep is already blocked by the PowerLockManager (caffeinate /
 * SetThreadExecutionState / systemd-inhibit). This module adds the extras:
 *  - screensaver suppression (macOS defaults, Windows SystemParametersInfo)
 *  - Do Not Disturb where a safe public mechanism exists
 *    (macOS Shortcuts, GNOME gsettings). Windows has no public API, so we say so
 *    instead of silently pretending.
 *
 * Everything toggled on start is restored on stop. Failures are reported as
 * notes, never thrown.
 */
export class PresentationMode {
  private active = false;
  private savedScreensaverIdle: string | null = null;
  private screensaverChanged = false;
  private dndEngaged = false;

  get isActive(): boolean {
    return this.active;
  }

  async start(settings: PresentationSettings): Promise<string[]> {
    if (this.active) return [];
    this.active = true;
    const notes: string[] = [];

    if (settings.disableScreensaver) {
      const note = await this.disableScreensaver();
      if (note) notes.push(note);
    }

    if (settings.doNotDisturb) {
      const note = await this.enableDnd();
      if (note) notes.push(note);
    }

    return notes;
  }

  async stop(_settings: PresentationSettings): Promise<void> {
    if (!this.active) return;
    this.active = false;

    // Restore based on what was actually changed, not on the current settings:
    // a user may have toggled a sub-option off while Presentation Mode was on.
    if (this.screensaverChanged) {
      await this.restoreScreensaver();
    }
    if (this.dndEngaged) {
      await this.disableDnd();
    }
  }

  private async disableScreensaver(): Promise<string | null> {
    try {
      if (process.platform === 'darwin') {
        const current = await run('defaults', ['-currentHost', 'read', 'com.apple.screensaver', 'idleTime']);
        this.savedScreensaverIdle = current.stdout.trim() || null;
        const write = await run('defaults', [
          '-currentHost',
          'write',
          'com.apple.screensaver',
          'idleTime',
          '-int',
          '0',
        ]);
        if (write.code !== 0) return 'Could not change the macOS screensaver setting.';
        this.screensaverChanged = true;
        return null;
      }

      if (process.platform === 'win32') {
        const script = `
Add-Type -Namespace LumomamtoPres -Name Native -MemberDefinition '[DllImport("user32.dll", SetLastError = true)] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);'
[LumomamtoPres.Native]::SystemParametersInfo(0x0011, 0, [IntPtr]::Zero, 0x01) | Out-Null
`;
        const result = await run('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-EncodedCommand',
          Buffer.from(script, 'utf16le').toString('base64'),
        ]);
        if (result.code !== 0) return 'Could not disable the Windows screensaver.';
        this.screensaverChanged = true;
        return null;
      }

      // Linux: the idle inhibitor from the power lock covers screensaver idle.
      return null;
    } catch (error) {
      logger.warn('presentation', 'screensaver suppression failed', error);
      return 'Screensaver suppression failed on this system.';
    }
  }

  private async restoreScreensaver(): Promise<void> {
    try {
      if (process.platform === 'darwin') {
        const value = this.savedScreensaverIdle ?? '600';
        await run('defaults', [
          '-currentHost',
          'write',
          'com.apple.screensaver',
          'idleTime',
          '-int',
          value,
        ]);
      } else if (process.platform === 'win32') {
        const script = `
Add-Type -Namespace LumomamtoPres -Name Native -MemberDefinition '[DllImport("user32.dll", SetLastError = true)] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);'
[LumomamtoPres.Native]::SystemParametersInfo(0x0011, 1, [IntPtr]::Zero, 0x01) | Out-Null
`;
        await run('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-EncodedCommand',
          Buffer.from(script, 'utf16le').toString('base64'),
        ]);
      }
    } catch (error) {
      logger.warn('presentation', 'screensaver restore failed', error);
    } finally {
      this.savedScreensaverIdle = null;
      this.screensaverChanged = false;
    }
  }

  private async enableDnd(): Promise<string | null> {
    if (process.platform === 'darwin') {
      try {
        const result = await run('shortcuts', ['run', DND_SHORTCUT_ON], { timeoutMs: 8000 });
        if (result.code === 0) {
          this.dndEngaged = true;
          return null;
        }
        return `Do Not Disturb needs a Shortcut named "${DND_SHORTCUT_ON}" (see PLATFORM_NOTES.md).`;
      } catch {
        return `Do Not Disturb needs a Shortcut named "${DND_SHORTCUT_ON}" (see PLATFORM_NOTES.md).`;
      }
    }

    if (process.platform === 'linux') {
      try {
        const result = await run('gsettings', [
          'set',
          'org.gnome.desktop.notifications',
          'show-banners',
          'false',
        ]);
        if (result.code === 0) {
          this.dndEngaged = true;
          return null;
        }
        return 'Do Not Disturb could not be enabled (gsettings unavailable).';
      } catch {
        return 'Do Not Disturb is only supported on GNOME on Linux.';
      }
    }

    return 'Windows has no public API for Focus Assist; enable it manually if needed.';
  }

  private async disableDnd(): Promise<void> {
    if (!this.dndEngaged) return;
    this.dndEngaged = false;
    try {
      if (process.platform === 'darwin') {
        await run('shortcuts', ['run', DND_SHORTCUT_OFF], { timeoutMs: 8000 });
      } else if (process.platform === 'linux') {
        await run('gsettings', [
          'set',
          'org.gnome.desktop.notifications',
          'show-banners',
          'true',
        ]);
      }
    } catch (error) {
      logger.warn('presentation', 'DND restore failed', error);
    }
  }
}
