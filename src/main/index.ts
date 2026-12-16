import {
  app,
  dialog,
  Menu,
  Notification,
  type MenuItemConstructorOptions,
} from 'electron';
import { IPC } from '@shared/ipc';
import type { HotkeySettings, LumomamtoStatus, Settings, Toast } from '@shared/types';
import { LumomamtoController } from './controller';
import { WindowManager } from './windows';
import { TrayController } from './tray';
import { registerIpcHandlers } from './ipcHandlers';
import { applyLaunchAtLogin } from './autostart';
import { registerHotkeys, unregisterHotkeys } from './hotkeys';
import { isDev, resourcePath } from './util/resources';
import { logger } from './logger';

const APP_ID = 'app.lumomamto.keepawake';

let windows: WindowManager | null = null;
let controller: LumomamtoController | null = null;
let tray: TrayController | null = null;
let shuttingDown = false;
let promptOpen = false;

const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) {
  app.quit();
} else {
  bootstrap();
}

function bootstrap(): void {
  app.setAppUserModelId(APP_ID);

  app.on('second-instance', () => {
    windows?.showMain();
  });

  app.on('window-all-closed', () => {
    // Tray app: closing the window must not quit Lumomamto. Quit happens from the
    // tray menu, Cmd+Q, or the main-process shutdown path.
  });

  app.on('activate', () => {
    windows?.showMain();
  });

  app.on('before-quit', (event) => {
    windows?.setQuitting(true);
    if (shuttingDown) return;
    event.preventDefault();
    if (promptOpen) return;
    promptOpen = true;

    void (async () => {
      const allowed = await confirmQuit();
      promptOpen = false;
      if (!allowed) {
        windows?.setQuitting(false);
        return;
      }

      shuttingDown = true;
      const forceExit = setTimeout(() => {
        logger.warn('app', 'shutdown timed out — forcing exit');
        app.exit(0);
      }, 4000);

      try {
        await controller?.shutdown();
      } catch (error) {
        logger.warn('app', 'shutdown error', error);
      }
      clearTimeout(forceExit);
      app.quit();
    })();
  });

  app.on('will-quit', () => {
    unregisterHotkeys();
    controller?.killPowerLock();
    tray?.destroy();
    windows?.destroyAll();
  });

  void app.whenReady().then(startApp).catch((error: unknown) => {
    logger.error('app', 'failed to start', error);
    app.exit(1);
  });
}

async function startApp(): Promise<void> {
  logger.info('app', `Lumomamto ${app.getVersion()} starting on ${process.platform}`);

  windows = new WindowManager();

  controller = new LumomamtoController({
    broadcastStatus: (status: LumomamtoStatus) => {
      windows?.send(IPC.eventsStatus, status);
      tray?.setStatus(status);
    },
    broadcastSettings: (settings: Settings) => {
      windows?.send(IPC.eventsSettings, settings);
    },
    pushToast: (toast: Toast) => {
      windows?.send(IPC.eventsToast, toast);
      showNativeToast(toast);
    },
    onTrayUpdate: (status: LumomamtoStatus) => {
      tray?.setStatus(status);
    },
    registerHotkeys: (hotkeys: HotkeySettings) => {
      const active = controller;
      if (!active) {
        return {
          toggle: { accelerator: hotkeys.toggle, registered: false, error: 'App is still starting.' },
          presentation: {
            accelerator: hotkeys.presentation,
            registered: false,
            error: 'App is still starting.',
          },
        };
      }
      return registerHotkeys(hotkeys, {
        toggle: () => {
          void active.toggle();
        },
        presentation: () => {
          if (active.status.presentation) void active.stopPresentation();
          else void active.startPresentation();
        },
      });
    },
    applyLaunchAtLogin: (enabled: boolean) => applyLaunchAtLogin(enabled),
  });

  registerIpcHandlers(controller, windows);
  tray = new TrayController(controller, windows);
  buildMenu(windows);

  await controller.init();

  windows.createMainWindow(!controller.getSettings().general.startMinimized);

  installCrashHandlers();
}

async function confirmQuit(): Promise<boolean> {
  const active = controller;
  if (!active) return true;
  const status = active.status;
  const settings = active.getSettings();
  if (!settings.general.confirmQuitWhileAwake || !status.awake) return true;

  try {
    const result = await dialog.showMessageBox({
      type: 'question',
      buttons: ['Quit anyway', 'Stay awake'],
      defaultId: 1,
      cancelId: 1,
      title: 'Quit Lumomamto?',
      message: 'Lumomamto is keeping your screen awake.',
      detail: `${status.decision.reasons[0]?.label ?? 'A smart trigger'} is active. Quitting releases the keep-awake lock.`,
      noLink: true,
    });
    return result.response === 0;
  } catch (error) {
    logger.warn('app', 'quit confirmation failed', error);
    return true;
  }
}

function buildMenu(windowManager: WindowManager): void {
  const isMac = process.platform === 'darwin';
  const template: MenuItemConstructorOptions[] = [];

  if (isMac) {
    template.push({ role: 'appMenu' });
  }

  template.push({
    label: 'File',
    submenu: [
      {
        label: 'Open Lumomamto',
        accelerator: 'CmdOrCtrl+O',
        click: () => windowManager.showMain(),
      },
      {
        label: 'Settings…',
        accelerator: 'CmdOrCtrl+,',
        click: () => windowManager.openSettings(),
      },
      { type: 'separator' },
      { role: 'quit' },
    ],
  });

  template.push({ role: 'editMenu' });
  if (isDev()) template.push({ role: 'viewMenu' });
  template.push({ role: 'windowMenu' });

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function showNativeToast(toast: Toast): void {
  try {
    const settings = controller?.getSettings();
    if (!settings?.general.showNotifications) return;
    if (!Notification.isSupported()) return;
    const notification = new Notification({
      title: toast.title,
      body: toast.message ?? '',
      silent: toast.kind === 'info',
      urgency: toast.kind === 'error' || toast.kind === 'warning' ? 'critical' : 'normal',
      icon: process.platform === 'darwin' ? undefined : resourcePath('icon.png'),
    });
    notification.on('click', () => windows?.showMain());
    notification.show();
  } catch (error) {
    logger.warn('notifications', 'could not show native notification', error);
  }
}

function installCrashHandlers(): void {
  process.on('uncaughtException', (error) => {
    logger.error('crash', 'uncaught exception', error);
    controller?.killPowerLock();
    app.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('crash', 'unhandled rejection', reason);
  });

  const releaseAndQuit = (signal: NodeJS.Signals): void => {
    logger.warn('app', `received ${signal} — releasing power lock`);
    controller?.killPowerLock();
    // Signals bypass the interactive quit guard; a signal means "stop now".
    app.exit(0);
  };

  process.on('SIGINT', () => releaseAndQuit('SIGINT'));
  process.on('SIGTERM', () => releaseAndQuit('SIGTERM'));
  process.on('exit', () => {
    // Last line of defence: synchronous kill of caffeinate / PowerShell /
    // systemd-inhibit / xset.
    controller?.killPowerLock();
  });
}
