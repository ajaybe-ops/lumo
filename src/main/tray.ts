import { Menu, Tray, app, nativeImage } from 'electron';
import type { LumomamtoStatus, Toast } from '@shared/types';
import type { LumomamtoController } from './controller';
import type { WindowManager } from './windows';
import { formatDuration } from '@shared/format';
import { resourcePath } from './util/resources';
import { logger } from './logger';

/**
 * Tray / menu-bar controller.
 *
 * Icon colours: mint = manual/presentation lock, azure = smart auto lock,
 * amber = paused by a safety release, grey = off. The menu mirrors the main
 * window's quick actions.
 */
export class TrayController {
  private tray: Tray | null = null;
  private signature = '';
  private lastTooltip = '';

  constructor(
    private readonly controller: LumomamtoController,
    private readonly windows: WindowManager,
  ) {
    this.tray = this.createTray();
    this.setStatus(this.controller.status);
  }

  private createTray(): Tray | null {
    try {
      const tray = new Tray(loadIcon('off'));
      tray.setToolTip('Lumomamto');
      if (process.platform === 'darwin') {
        tray.setIgnoreDoubleClickEvents(true);
      }
      tray.on('click', () => {
        if (process.platform !== 'darwin') this.windows.showMain();
      });
      tray.on('double-click', () => this.windows.showMain());
      return tray;
    } catch (error) {
      logger.error('tray', 'could not create tray icon', error);
      return null;
    }
  }

  setStatus(status: LumomamtoStatus): void {
    if (!this.tray) return;
    const iconName = status.decision.forcedRelease
      ? 'paused'
      : !status.awake
        ? 'off'
        : status.mode === 'smart'
          ? 'auto'
          : 'active';
    const tooltip = this.tooltipFor(status);
    if (tooltip !== this.lastTooltip) {
      this.tray.setToolTip(tooltip);
      this.lastTooltip = tooltip;
    }

    const remainingBucket =
      status.manual.remainingMs === null ? 0 : Math.floor(status.manual.remainingMs / 30_000);
    const signature = [
      iconName,
      status.mode,
      status.awake,
      status.presentation,
      status.manual.mode,
      remainingBucket,
      status.team.peers.length,
      status.decision.forcedRelease?.id ?? '',
    ].join('|');

    if (signature === this.signature) return;
    this.signature = signature;
    this.tray.setImage(loadIcon(iconName));
    this.tray.setContextMenu(this.buildMenu(status));
  }

  private tooltipFor(status: LumomamtoStatus): string {
    if (!status.awake) {
      if (status.decision.forcedRelease) return `Lumomamto — Paused: ${status.decision.forcedRelease.label}`;
      return 'Lumomamto — Screen can sleep';
    }
    if (status.manual.remainingMs !== null) {
      return `Lumomamto — Screen stays awake — ${formatDuration(status.manual.remainingMs)} left`;
    }
    if (status.mode === 'smart') {
      const reason = status.decision.reasons[0]?.label ?? 'Smart mode';
      return `Lumomamto — Auto: ${reason}`;
    }
    return 'Lumomamto — Screen stays awake';
  }

  private buildMenu(status: LumomamtoStatus): Menu {
    const awake = status.awake;
    const remaining =
      status.manual.remainingMs !== null ? ` — ${formatDuration(status.manual.remainingMs)} left` : '';

    return Menu.buildFromTemplate([
      {
        label: awake ? `Screen stays awake${remaining}` : 'Screen can sleep',
        enabled: false,
      },
      { type: 'separator' },
      {
        label: awake ? 'Turn keep-awake off' : 'Turn keep-awake on',
        click: () => void this.controller.toggle(),
      },
      {
        label: 'Add time',
        submenu: [
          { label: '+15 minutes', click: () => void this.controller.extendTimer(15) },
          { label: '+30 minutes', click: () => void this.controller.extendTimer(30) },
          { label: '+60 minutes', click: () => void this.controller.extendTimer(60) },
        ],
      },
      {
        label: 'Presentation Mode',
        type: 'checkbox',
        checked: status.presentation,
        click: () => {
          if (status.presentation) void this.controller.stopPresentation();
          else void this.controller.startPresentation();
        },
      },
      { type: 'separator' },
      {
        label: status.team.peers.length > 0
          ? `Team Awake — ${status.team.peers.length} pinned`
          : 'Team Awake',
        enabled: false,
      },
      { type: 'separator' },
      { label: 'Open Lumomamto', click: () => this.windows.showMain() },
      { label: 'Settings…', click: () => this.windows.openSettings() },
      { type: 'separator' },
      { label: 'Quit Lumomamto', click: () => app.quit() },
    ]);
  }

  showToast(_toast: Toast): void {
    // Intentionally silent: native notifications are handled in index.ts.
  }

  destroy(): void {
    this.tray?.destroy();
    this.tray = null;
  }
}

function loadIcon(name: 'active' | 'off' | 'auto' | 'paused'): Electron.NativeImage {
  const file = resourcePath('tray', `${name}.png`);
  const image = nativeImage.createFromPath(file);
  if (!image.isEmpty()) {
    if (process.platform === 'darwin') image.setTemplateImage(false);
    return image;
  }
  logger.warn('tray', `tray icon missing: ${file}`);
  return nativeImage.createFromDataURL(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  );
}
