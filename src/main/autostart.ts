import { app } from 'electron';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { logger } from './logger';

/**
 * Launch at login.
 *
 * macOS/Windows use Electron's login item API. Linux gets a standard XDG
 * autostart .desktop file. Dev mode is skipped: pointing the login item at the
 * Electron binary would be wrong, so we log it and keep the stored preference.
 */
export function applyLaunchAtLogin(enabled: boolean): void {
  try {
    if (process.platform === 'linux') {
      applyLinux(enabled);
      return;
    }
    if (!app.isPackaged) {
      logger.info('autostart', 'launch-at-login is applied in packaged builds only');
      return;
    }
    app.setLoginItemSettings({
      openAtLogin: enabled,
      openAsHidden: false,
      args: [],
    });
    logger.info('autostart', `launch at login ${enabled ? 'enabled' : 'disabled'}`);
  } catch (error) {
    logger.warn('autostart', 'could not update login item', error);
  }
}

function applyLinux(enabled: boolean): void {
  const dir = join(homedir(), '.config', 'autostart');
  const file = join(dir, 'lumomamto.desktop');
  if (!enabled) {
    if (existsSync(file)) rmSync(file, { force: true });
    logger.info('autostart', 'removed Linux autostart entry');
    return;
  }
  mkdirSync(dir, { recursive: true });
  const execPath = process.execPath.replace(/"/g, '\\"');
  const contents = `[Desktop Entry]
Type=Application
Name=Lumomamto
Comment=Smart keep-awake utility
Exec="${execPath}"${app.isPackaged ? '' : ` "${app.getAppPath()}"`}
X-GNOME-Autostart-enabled=true
Terminal=false
Categories=Utility;
`;
  writeFileSync(file, contents, 'utf8');
  logger.info('autostart', 'wrote Linux autostart entry');
}
