import { MacPowerBackend } from './mac';
import { WindowsPowerBackend } from './win';
import { LinuxPowerBackend } from './linux';
import type { PowerBackend } from './types';

export type { PowerBackend } from './types';

export function createPowerBackend(platform: NodeJS.Platform = process.platform): PowerBackend {
  switch (platform) {
    case 'darwin':
      return new MacPowerBackend();
    case 'win32':
      return new WindowsPowerBackend();
    case 'linux':
      return new LinuxPowerBackend();
    default:
      throw new Error(`Lumomamto does not support power control on "${platform}".`);
  }
}
