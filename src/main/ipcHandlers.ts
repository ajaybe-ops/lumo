import { BrowserWindow, app, clipboard, ipcMain, shell } from 'electron';
import { IPC } from '@shared/ipc';
import type {
  DeepPartial,
  PlatformInfo,
  Settings,
  SettingsSection,
  TimerMode,
} from '@shared/types';
import type { LumomamtoController } from './controller';
import type { WindowManager } from './windows';
import { commandExists } from './util/exec';
import { logger } from './logger';

const TIMER_MODES: TimerMode[] = ['15m', '30m', '1h', '2h', 'infinite'];
const SECTIONS: SettingsSection[] = [
  'general',
  'timers',
  'meeting',
  'downloads',
  'processes',
  'presentation',
  'battery',
  'pow',
  'schedule',
  'team',
  'about',
];

type Handler = (
  event: Electron.IpcMainInvokeEvent,
  ...args: unknown[]
) => unknown;

/**
 * Every renderer → main call goes through here.
 *
 * Handlers validate their inputs (the renderer is isolated but treated as
 * untrusted) and errors are logged then re-thrown as friendly messages.
 */
export function registerIpcHandlers(
  controller: LumomamtoController,
  windows: WindowManager,
): void {
  handle(IPC.statusGet, () => controller.status);
  handle(IPC.settingsGet, () => controller.getSettings());
  handle(IPC.settingsUpdate, (_event, patch) => {
    if (typeof patch !== 'object' || patch === null) {
      throw new Error('Invalid settings update.');
    }
    return controller.updateSettings(patch as DeepPartial<Settings>);
  });
  handle(IPC.settingsReset, () => controller.resetSettings());

  handle(IPC.manualSet, async (_event, enabled) => {
    if (typeof enabled !== 'boolean') throw new Error('enabled must be a boolean.');
    return controller.setManualEnabled(enabled);
  });

  handle(IPC.timerSet, async (_event, mode) => {
    if (typeof mode !== 'string' || !TIMER_MODES.includes(mode as TimerMode)) {
      throw new Error('Unknown timer mode.');
    }
    return controller.setTimer(mode as TimerMode);
  });

  handle(IPC.toggle, () => controller.toggle());
  handle(IPC.presentationStart, () => controller.startPresentation());
  handle(IPC.presentationStop, () => controller.stopPresentation());

  handle(IPC.openSettings, (_event, section) => {
    const target =
      typeof section === 'string' && SECTIONS.includes(section as SettingsSection)
        ? (section as SettingsSection)
        : undefined;
    windows.openSettings(target);
  });
  handle(IPC.closeSettings, () => windows.closeSettings());
  handle(IPC.openMain, () => windows.showMain());
  handle(IPC.windowMinimize, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });
  handle(IPC.windowClose, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });
  handle(IPC.quit, () => app.quit());

  handle(IPC.platformInfo, () => platformInfo());
  handle(IPC.revealLogs, () => {
    shell.showItemInFolder(logger.path);
  });
  handle(IPC.copyDiagnostics, () => {
    clipboard.writeText(diagnostics(controller));
  });
}

function handle(channel: string, handler: Handler): void {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return await handler(event, ...args);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error('ipc', `${channel} failed: ${message}`);
      throw new Error(`Lumomamto could not complete that action: ${message}`);
    }
  });
}

async function platformInfo(): Promise<PlatformInfo> {
  const isLinux = process.platform === 'linux';
  return {
    platform: process.platform,
    arch: process.arch,
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron ?? 'unknown',
    logFile: logger.path,
    userDataPath: app.getPath('userData'),
    supports: {
      audioProbe: true,
      cameraProbe: process.platform === 'win32',
      doNotDisturb: process.platform === 'darwin' || isLinux,
      launchAtLogin: true,
      systemdInhibit: isLinux ? await commandExists('systemd-inhibit') : false,
    },
  };
}

function diagnostics(controller: LumomamtoController): string {
  const status = controller.status;
  const settings = controller.getSettings();
  return [
    `Lumomamto ${app.getVersion()} diagnostics`,
    `Generated: ${new Date().toISOString()}`,
    `Platform: ${process.platform} ${process.arch}`,
    `Electron: ${process.versions.electron ?? 'unknown'} / Node: ${process.versions.node}`,
    `Awake: ${status.awake} (mode: ${status.mode})`,
    `Manual: ${status.manual.enabled ? `${status.manual.mode} / ${status.manual.expiresAt ?? 'unlimited'}` : 'off'}`,
    `Presentation: ${status.presentation}`,
    `Battery: ${status.battery.percent ?? '—'}% ${status.battery.source} (charging: ${status.battery.charging ?? '—'})`,
    `Idle: ${status.idleSeconds ?? '—'}s`,
    `Lock: ${controller.describeLock()}`,
    `Hotkeys: toggle=${status.hotkeys.toggle.accelerator} (${status.hotkeys.toggle.registered}), presentation=${status.hotkeys.presentation.accelerator} (${status.hotkeys.presentation.registered})`,
    `Detectors: ${status.detectors.map((detector) => `${detector.id}=${detector.active ? 'on' : 'off'}${detector.available ? '' : '(unavailable)'}`).join(', ')}`,
    '',
    'Settings:',
    JSON.stringify(settings, null, 2),
    '',
    'Log file:',
    logger.path,
  ].join('\n');
}
