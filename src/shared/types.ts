/**
 * Shared domain types for Lumomamto.
 *
 * This module is intentionally dependency-free (no Electron, no Node APIs) so it
 * can be imported by the main process, the preload bridge, the renderer and tests.
 */

export const APP_NAME = 'Lumomamto';
export const APP_ID = 'app.lumomamto.keepawake';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export type DayName = (typeof DAY_NAMES)[number];

export type ThemePreference = 'system' | 'light' | 'dark';

export type TimerMode = '15m' | '30m' | '1h' | '2h' | 'infinite';

export type PowerSource = 'ac' | 'battery' | 'unknown';

export type DetectorId =
  | 'meeting'
  | 'download'
  | 'process'
  | 'activity'
  | 'schedule'
  | 'battery'
  | 'team';

export type SettingsSection =
  | 'general'
  | 'timers'
  | 'meeting'
  | 'downloads'
  | 'processes'
  | 'presentation'
  | 'battery'
  | 'pow'
  | 'schedule'
  | 'team'
  | 'about';

export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface ScheduleRule {
  id: string;
  label: string;
  enabled: boolean;
  /** 0 = Sunday … 6 = Saturday */
  days: number[];
  /** "HH:mm" local time */
  start: string;
  /** "HH:mm" local time. If end <= start the rule spans midnight. */
  end: string;
}

export interface GeneralSettings {
  launchAtLogin: boolean;
  theme: ThemePreference;
  highContrast: boolean;
  reduceMotion: boolean;
  startMinimized: boolean;
  showNotifications: boolean;
  confirmQuitWhileAwake: boolean;
}

export interface TimerSettings {
  defaultMode: TimerMode;
}

export interface MeetingSettings {
  enabled: boolean;
  processNames: string[];
  /** Best-effort microphone/camera probes (OS dependent). */
  audioSignals: boolean;
}

export interface DownloadSettings {
  enabled: boolean;
  folders: string[];
  minSizeMB: number;
  /** A file counts as growing while modified within this window. */
  growthWindowSec: number;
  /** Release only after the file has been stable for this long. */
  settleSec: number;
}

export interface ProcessSettings {
  enabled: boolean;
  allowList: string[];
}

export interface PresentationSettings {
  disableScreensaver: boolean;
  doNotDisturb: boolean;
}

export interface BatterySettings {
  enabled: boolean;
  thresholdPercent: number;
}

export interface ProofOfWorkSettings {
  enabled: boolean;
  idleMinutes: number;
  /** Keep awake if a compile/download is genuinely still running. */
  allowDetectorOverride: boolean;
}

export interface ScheduleSettings {
  enabled: boolean;
  rules: ScheduleRule[];
}

export interface TeamSettings {
  /** Opt-in, off by default. LAN broadcast only, never internet. */
  enabled: boolean;
  shareName: boolean;
  displayName: string;
  port: number;
}

export interface HotkeySettings {
  toggle: string;
  presentation: string;
}

export interface Settings {
  general: GeneralSettings;
  timer: TimerSettings;
  meeting: MeetingSettings;
  download: DownloadSettings;
  process: ProcessSettings;
  presentation: PresentationSettings;
  battery: BatterySettings;
  proofOfWork: ProofOfWorkSettings;
  schedule: ScheduleSettings;
  team: TeamSettings;
  hotkeys: HotkeySettings;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? U[]
    : T[K] extends ReadonlyArray<infer U>
      ? U[]
      : T[K] extends object
        ? DeepPartial<T[K]>
        : T[K];
};

export interface BatteryState {
  available: boolean;
  percent: number | null;
  charging: boolean | null;
  source: PowerSource;
  updatedAt: number;
  note: string | null;
}

export interface ManualState {
  enabled: boolean;
  mode: TimerMode;
  /** Epoch ms, or null for "until I turn it off". */
  expiresAt: number | null;
  startedAt: number | null;
  remainingMs: number | null;
}

export interface ActiveReason {
  id: 'manual' | 'presentation' | DetectorId;
  label: string;
  detail: string | null;
}

export interface ForcedRelease {
  id: 'battery' | 'proof-of-work';
  label: string;
  detail: string;
}

export interface BatteryReport {
  stage:
    | 'disabled'
    | 'unavailable'
    | 'charging'
    | 'ok'
    | 'warning'
    | 'release';
  percent: number | null;
  threshold: number;
  detail: string;
}

export interface ProofOfWorkReport {
  enabled: boolean;
  triggered: boolean;
  idleSeconds: number | null;
  thresholdSeconds: number;
  overriddenBy: 'process' | 'download' | null;
}

export interface DetectorSnapshot {
  id: DetectorId;
  label: string;
  active: boolean;
  available: boolean;
  /** Human readable reason while active. */
  reason: string | null;
  detail: string | null;
  /** When the detector entered its current state. */
  since: number | null;
  /** Explanation when the detector had to be disabled/degraded. */
  note: string | null;
}

export interface Decision {
  awake: boolean;
  reasons: ActiveReason[];
  forcedRelease: ForcedRelease | null;
  battery: BatteryReport;
  proofOfWork: ProofOfWorkReport;
  computedAt: number;
}

export type LumomamtoMode = 'off' | 'manual' | 'smart' | 'presentation';

export interface HotkeyRegistration {
  accelerator: string;
  registered: boolean;
  error: string | null;
}

export interface HotkeyStatus {
  toggle: HotkeyRegistration;
  presentation: HotkeyRegistration;
}

export interface TeamPeer {
  id: string;
  name: string | null;
  active: boolean;
  reason: string | null;
  lastSeen: number;
}

export interface TeamState {
  enabled: boolean;
  status: 'off' | 'listening' | 'error';
  peers: TeamPeer[];
  error: string | null;
  port: number;
}

export interface ScheduleNextRun {
  label: string;
  at: number;
}

export interface LumomamtoStatus {
  awake: boolean;
  mode: LumomamtoMode;
  manual: ManualState;
  presentation: boolean;
  presentationSince: number | null;
  decision: Decision;
  detectors: DetectorSnapshot[];
  battery: BatteryState;
  idleSeconds: number | null;
  team: TeamState;
  hotkeys: HotkeyStatus;
  scheduleNext: ScheduleNextRun | null;
  platform: 'darwin' | 'win32' | 'linux' | 'other';
  version: string;
  startedAt: number | null;
}

export interface Toast {
  id: string;
  kind: ToastKind;
  title: string;
  message: string | null;
  at: number;
}

/** The `process.platform` union, spelled out so renderer code needs no Node types. */
export type NodePlatform =
  | 'aix'
  | 'android'
  | 'darwin'
  | 'freebsd'
  | 'haiku'
  | 'linux'
  | 'openbsd'
  | 'sunos'
  | 'win32'
  | 'cygwin'
  | 'netbsd';

export interface PlatformInfo {
  platform: NodePlatform;
  arch: string;
  appVersion: string;
  electronVersion: string;
  logFile: string;
  userDataPath: string;
  supports: {
    audioProbe: boolean;
    cameraProbe: boolean;
    doNotDisturb: boolean;
    launchAtLogin: boolean;
    systemdInhibit: boolean;
  };
}

/**
 * The typed API exposed as `window.lumomamto` by the preload bridge.
 * Every IPC channel used to implement it lives in `shared/ipc.ts`.
 */
export interface LumomamtoApi {
  getStatus(): Promise<LumomamtoStatus>;
  getSettings(): Promise<Settings>;
  updateSettings(patch: DeepPartial<Settings>): Promise<Settings>;
  resetSettings(): Promise<Settings>;

  setManualEnabled(enabled: boolean): Promise<LumomamtoStatus>;
  setTimer(mode: TimerMode): Promise<LumomamtoStatus>;
  startPresentation(): Promise<LumomamtoStatus>;
  stopPresentation(): Promise<LumomamtoStatus>;
  toggle(): Promise<LumomamtoStatus>;

  openSettings(section?: SettingsSection): Promise<void>;
  closeSettings(): Promise<void>;
  openMain(): Promise<void>;
  minimizeWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  quit(): Promise<void>;
  getPlatformInfo(): Promise<PlatformInfo>;
  revealLogs(): Promise<void>;
  copyDiagnostics(): Promise<void>;

  onStatus(listener: (status: LumomamtoStatus) => void): () => void;
  onSettings(listener: (settings: Settings) => void): () => void;
  onToast(listener: (toast: Toast) => void): () => void;
  onNavigate(listener: (section: SettingsSection) => void): () => void;
}

declare global {
  interface Window {
    lumomamto: LumomamtoApi;
  }
}
