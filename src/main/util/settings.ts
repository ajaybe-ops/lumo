import { DEFAULT_SETTINGS } from '@shared/defaults';
import { clampNumber } from '@shared/format';
import type {
  DeepPartial,
  ScheduleRule,
  Settings,
  ThemePreference,
  TimerMode,
} from '@shared/types';

const TIMER_MODES: TimerMode[] = ['15m', '30m', '1h', '2h', 'infinite'];
const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Deep merge where arrays replace wholesale and `undefined` is ignored. */
export function mergeDeep<T>(base: T, patch: unknown): T {
  if (patch === undefined) return base;
  if (patch === null) return base;
  if (Array.isArray(base)) {
    return (Array.isArray(patch) ? patch : base) as T;
  }
  if (isRecord(base) && isRecord(patch)) {
    const result: Record<string, unknown> = { ...base };
    for (const key of Object.keys(patch)) {
      if (!(key in base)) continue;
      result[key] = mergeDeep((base as Record<string, unknown>)[key], patch[key]);
    }
    return result as T;
  }
  return patch as T;
}

function stringList(value: unknown, fallback: string[], max = 40): string[] {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 200);
  return [...new Set(cleaned)].slice(0, max);
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function string(value: unknown, fallback: string, max = 300): string {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim().slice(0, max)
    : fallback;
}

function enumValue<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === 'string' && (allowed as string[]).includes(value) ? (value as T) : fallback;
}

function days(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const set = new Set<number>();
  for (const day of value) {
    if (typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) set.add(day);
  }
  return [...set].sort((a, b) => a - b);
}

function time(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim())
    ? value.trim()
    : fallback;
}

function sanitizeRule(raw: unknown, index: number): ScheduleRule | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id.slice(0, 80) : `rule-${index + 1}`;
  const label = string(raw.label, 'Schedule rule', 80);
  const rule: ScheduleRule = {
    id,
    label,
    enabled: bool(raw.enabled, true),
    days: days(raw.days),
    start: time(raw.start, '09:00'),
    end: time(raw.end, '18:00'),
  };
  if (rule.days.length === 0) rule.days = [1, 2, 3, 4, 5];
  return rule;
}

/**
 * Convert whatever was loaded from disk into a valid Settings object.
 * This is the last line of defence against corrupt stores and older versions.
 */
export function sanitizeSettings(candidate: unknown): Settings {
  const merged = mergeDeep(DEFAULT_SETTINGS, candidate);
  // mergeDeep guarantees the top-level shape, but values inside it may still
  // be corrupt, so each section is re-checked below.
  const source = merged as unknown as Record<string, unknown>;
  const general = isRecord(source['general']) ? source['general'] : {};
  const timer = isRecord(source['timer']) ? source['timer'] : {};
  const meeting = isRecord(source['meeting']) ? source['meeting'] : {};
  const download = isRecord(source['download']) ? source['download'] : {};
  const process = isRecord(source['process']) ? source['process'] : {};
  const presentation = isRecord(source['presentation']) ? source['presentation'] : {};
  const battery = isRecord(source['battery']) ? source['battery'] : {};
  const pow = isRecord(source['proofOfWork']) ? source['proofOfWork'] : {};
  const schedule = isRecord(source['schedule']) ? source['schedule'] : {};
  const team = isRecord(source['team']) ? source['team'] : {};
  const hotkeys = isRecord(source['hotkeys']) ? source['hotkeys'] : {};
  const hasRuleArray = Array.isArray(schedule['rules']);
  const rawRules: unknown[] = hasRuleArray ? (schedule['rules'] as unknown[]) : [];

  return {
    general: {
      launchAtLogin: bool(general.launchAtLogin, false),
      theme: enumValue(general.theme, THEMES, 'system'),
      highContrast: bool(general.highContrast, false),
      reduceMotion: bool(general.reduceMotion, false),
      startMinimized: bool(general.startMinimized, false),
      showNotifications: bool(general.showNotifications, true),
      confirmQuitWhileAwake: bool(general.confirmQuitWhileAwake, true),
    },
    timer: {
      defaultMode: enumValue(timer.defaultMode, TIMER_MODES, '30m'),
    },
    meeting: {
      enabled: bool(meeting.enabled, true),
      processNames: stringList(meeting.processNames, DEFAULT_SETTINGS.meeting.processNames, 60),
      audioSignals: bool(meeting.audioSignals, true),
    },
    download: {
      enabled: bool(download.enabled, true),
      folders: stringList(download.folders, DEFAULT_SETTINGS.download.folders, 10),
      minSizeMB: clampNumber(
        typeof download.minSizeMB === 'number' ? download.minSizeMB : 50,
        1,
        102400,
        50,
      ),
      growthWindowSec: clampNumber(
        typeof download.growthWindowSec === 'number' ? download.growthWindowSec : 8,
        2,
        120,
        8,
      ),
      settleSec: clampNumber(
        typeof download.settleSec === 'number' ? download.settleSec : 20,
        5,
        600,
        20,
      ),
    },
    process: {
      enabled: bool(process.enabled, true),
      allowList: stringList(process.allowList, DEFAULT_SETTINGS.process.allowList, 80),
    },
    presentation: {
      disableScreensaver: bool(presentation.disableScreensaver, true),
      doNotDisturb: bool(presentation.doNotDisturb, false),
    },
    battery: {
      enabled: bool(battery.enabled, true),
      thresholdPercent: Math.round(
        clampNumber(
          typeof battery.thresholdPercent === 'number' ? battery.thresholdPercent : 20,
          5,
          90,
          20,
        ),
      ),
    },
    proofOfWork: {
      enabled: bool(pow.enabled, false),
      idleMinutes: Math.round(
        clampNumber(typeof pow.idleMinutes === 'number' ? pow.idleMinutes : 5, 1, 120, 5),
      ),
      allowDetectorOverride: bool(pow.allowDetectorOverride, true),
    },
    schedule: {
      enabled: bool(schedule['enabled'], true),
      rules: hasRuleArray
        ? rawRules
            .slice(0, 40)
            .map((rule, index) => sanitizeRule(rule, index))
            .filter((rule): rule is ScheduleRule => rule !== null)
        : DEFAULT_SETTINGS.schedule.rules,
    },
    team: {
      enabled: bool(team.enabled, false),
      shareName: bool(team.shareName, false),
      displayName:
        typeof team.displayName === 'string' ? team.displayName.trim().slice(0, 40) : '',
      port: Math.round(
        clampNumber(typeof team.port === 'number' ? team.port : 41234, 1024, 65535, 41234),
      ),
    },
    hotkeys: {
      toggle: string(hotkeys.toggle, DEFAULT_SETTINGS.hotkeys.toggle, 60),
      presentation: string(hotkeys.presentation, DEFAULT_SETTINGS.hotkeys.presentation, 60),
    },
  };
}

export function applySettingsPatch(current: Settings, patch: DeepPartial<Settings>): Settings {
  return sanitizeSettings(mergeDeep(current, patch));
}
