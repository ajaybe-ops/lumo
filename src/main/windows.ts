import { BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import type { IPC } from '@shared/ipc';
import type { SettingsSection } from '@shared/types';
import { isDev, resourcePath } from './util/resources';
import { readWindowBounds, writeWindowBounds } from './store';
import { logger } from './logger';

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private settingsWindow: BrowserWindow | null = null;
  private quitting = false;

  setQuitting(value: boolean): void {
    this.quitting = value;
  }

  createMainWindow(show = true): BrowserWindow {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      if (show) this.showMain();
      return this.mainWindow;
    }

    const saved = readWindowBounds();
    const win = new BrowserWindow({
      width: Math.min(Math.max(saved.width, 380), 520),
      height: Math.min(Math.max(saved.height, 480), 760),
      x: saved.x,
      y: saved.y,
      minWidth: 380,
      minHeight: 480,
      show: false,
      title: 'Lumomamto',
      backgroundColor: '#0a0c11',
      autoHideMenuBar: true,
      maximizable: false,
      fullscreenable: false,
      frame: process.platform === 'darwin',
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 12 } : undefined,
      icon: resourcePath('icon.png'),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
      },
    });

    this.harden(win);
    this.mainWindow = win;

    win.once('ready-to-show', () => {
      if (show) win.show();
    });

    win.on('close', (event) => {
      this.persistBounds(win);
      if (!this.quitting) {
        event.preventDefault();
        win.hide();
      }
    });

    win.on('closed', () => {
      this.mainWindow = null;
    });

    this.loadPage(win, 'index');
    if (!show) win.once('ready-to-show', () => win.hide());
    return win;
  }

  showMain(): void {
    const win = this.createMainWindow(true);
    if (win.isMinimized()) win.restore();
    if (!win.isVisible()) win.show();
    win.focus();
  }

  openSettings(section?: SettingsSection): void {
    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      this.settingsWindow.show();
      this.settingsWindow.focus();
      if (section) {
        this.settingsWindow.webContents.send('lumomamto:evt:navigate', section);
      }
      return;
    }

    const win = new BrowserWindow({
      width: 720,
      height: 640,
      minWidth: 620,
      minHeight: 520,
      show: false,
      title: 'Lumomamto Settings',
      backgroundColor: '#0a0c11',
      autoHideMenuBar: true,
      frame: process.platform === 'darwin',
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      trafficLightPosition: process.platform === 'darwin' ? { x: 14, y: 12 } : undefined,
      icon: resourcePath('icon.png'),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false,
      },
    });

    this.harden(win);
    this.settingsWindow = win;

    win.once('ready-to-show', () => {
      win.show();
      if (section) win.webContents.send('lumomamto:evt:navigate', section);
    });
    win.on('closed', () => {
      this.settingsWindow = null;
    });

    this.loadPage(win, 'settings');
  }

  closeSettings(): void {
    if (this.settingsWindow && !this.settingsWindow.isDestroyed()) {
      this.settingsWindow.close();
    }
  }

  send(channel: (typeof IPC)[keyof typeof IPC], payload: unknown): void {
    for (const win of [this.mainWindow, this.settingsWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send(channel, payload);
      }
    }
  }

  hasWindows(): boolean {
    return Boolean(
      (this.mainWindow && !this.mainWindow.isDestroyed()) ||
        (this.settingsWindow && !this.settingsWindow.isDestroyed()),
    );
  }

  destroyAll(): void {
    for (const win of [this.mainWindow, this.settingsWindow]) {
      if (win && !win.isDestroyed()) win.destroy();
    }
    this.mainWindow = null;
    this.settingsWindow = null;
  }

  private persistBounds(win: BrowserWindow): void {
    try {
      const bounds = win.getBounds();
      writeWindowBounds({
        width: bounds.width,
        height: bounds.height,
        x: bounds.x,
        y: bounds.y,
      });
    } catch {
      /* window already gone */
    }
  }

  private harden(win: BrowserWindow): void {
    win.webContents.setWindowOpenHandler(({ url }) => {
      // Lumomamto makes no network calls; only open real external links in the OS.
      if (url.startsWith('https://')) void shell.openExternal(url);
      return { action: 'deny' };
    });

    win.webContents.on('will-navigate', (event, url) => {
      const current = win.webContents.getURL();
      if (url !== current) {
        event.preventDefault();
        logger.warn('windows', 'blocked navigation', url);
      }
    });

    win.webContents.on('render-process-gone', (_event, details) => {
      logger.error('windows', 'renderer gone', details);
    });
  }

  private loadPage(win: BrowserWindow, page: 'index' | 'settings'): void {
    const devUrl = process.env['ELECTRON_RENDERER_URL'];
    if (isDev() && devUrl) {
      void win.loadURL(`${devUrl}/${page}.html`);
      return;
    }
    const file = join(__dirname, `../renderer/${page}.html`);
    void win.loadFile(file);
  }
}


