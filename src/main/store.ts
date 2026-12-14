import Store from 'electron-store';
import { DEFAULT_MANUAL, DEFAULT_SETTINGS } from '@shared/defaults';
import type { Settings, TimerMode } from '@shared/types';
import { sanitizeSettings } from './util/settings';

export interface ManualSeed {
  enabled: boolean;
  mode: TimerMode;
  expiresAt: number | null;
  startedAt: number | null;
}

export interface WindowBounds {
  width: number;
  height: number;
  x?: number;
  y?: number;
}

interface PersistedState {
  settings: Settings;
  manual: ManualSeed;
  window: WindowBounds;
}

const store = new Store<PersistedState>({
  name: 'lumomamto',
  defaults: {
    settings: DEFAULT_SETTINGS,
    manual: DEFAULT_MANUAL,
    window: { width: 460, height: 720 },
  },
});

export function readSettings(): Settings {
  return sanitizeSettings(store.get('settings'));
}

export function writeSettings(settings: Settings): void {
  store.set('settings', settings);
}

const TIMER_MODES: TimerMode[] = ['15m', '30m', '1h', '2h', 'infinite'];

export function readManual(): ManualSeed {
  const manual = store.get('manual');
  const mode = TIMER_MODES.includes(manual?.mode as TimerMode)
    ? (manual?.mode as TimerMode)
    : '30m';
  return {
    enabled: manual?.enabled === true,
    mode,
    expiresAt: typeof manual?.expiresAt === 'number' ? manual.expiresAt : null,
    startedAt: typeof manual?.startedAt === 'number' ? manual.startedAt : null,
  };
}

export function writeManual(manual: ManualSeed): void {
  store.set('manual', manual);
}

export function readWindowBounds(): WindowBounds {
  const bounds = store.get('window');
  if (
    bounds &&
    typeof bounds.width === 'number' &&
    typeof bounds.height === 'number' &&
    bounds.width >= 360 &&
    bounds.height >= 480
  ) {
    return bounds;
  }
  return { width: 460, height: 720 };
}

export function writeWindowBounds(bounds: WindowBounds): void {
  store.set('window', bounds);
}
