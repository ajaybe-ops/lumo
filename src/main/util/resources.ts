import { app } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Asset resolution for development and packaged builds.
 *
 * In a packaged app the resources are copied next to `app.asar` via
 * `extraResources`, so they live in `process.resourcesPath/resources`.
 *
 * In development the bundle runs from `out/main`, while `app.getAppPath()` can
 * point at either the project root (`electron-vite dev`) or the directory of
 * the entry script (`electron out/main/index.js`). Trying a small, ordered
 * list of roots keeps the tray icon working in both cases.
 */
export function resourcePath(...parts: string[]): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'resources', ...parts);
  }

  const fromAppPath = join(app.getAppPath(), 'resources');
  const candidates = [
    join(fromAppPath, ...parts),
    join(__dirname, '..', '..', 'resources', ...parts),
    join(process.cwd(), 'resources', ...parts),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }

  // Nothing exists yet: return the conventional location so error messages
  // show the path the app expects.
  return join(fromAppPath, ...parts);
}

export function isDev(): boolean {
  return Boolean(process.env['ELECTRON_RENDERER_URL']);
}
