import type { Settings, TimerMode } from './types';

export const TIMER_MINUTES: Record<TimerMode, number | null> = {
  '15m': 15,
  '30m': 30,
  '1h': 60,
  '2h': 120,
  infinite: null,
};

export const TIMER_MODE_LABELS: Record<TimerMode, string> = {
  '15m': '15 min',
  '30m': '30 min',
  '1h': '1 hour',
  '2h': '2 hours',
  infinite: 'Until I turn it off',
};

export const DEFAULT_MEETING_PROCESSES = [
  'zoom.us',
  'zoom',
  'msteams',
  'ms-teams',
  'teams',
  'webex',
  'webexmta',
  'gotomeeting',
  'goto meeting',
  'bluejeans',
  'whereby',
  'around',
  'discord',
];

export const DEFAULT_COMPILE_PROCESSES = [
  'npm',
  'npx',
  'pnpm',
  'yarn',
  'cargo',
  'rustc',
  'make',
  'cmake',
  'ninja',
  'gradle',
  'gradlew',
  'mvn',
  'docker',
  'podman',
  'ffmpeg',
  'yt-dlp',
  'rsync',
  'scp',
  'pip',
  'pip3',
  'python -m build',
  'poetry',
  'go build',
  'go test',
  'tsc',
  'vite build',
  'webpack',
  'lumomamto-hold',
];

export const DEFAULT_SETTINGS: Settings = {
  general: {
    launchAtLogin: false,
    theme: 'system',
    highContrast: false,
    reduceMotion: false,
    startMinimized: false,
    showNotifications: true,
    confirmQuitWhileAwake: true,
  },
  timer: {
    defaultMode: '30m',
  },
  meeting: {
    enabled: true,
    processNames: DEFAULT_MEETING_PROCESSES,
    audioSignals: true,
  },
  download: {
    enabled: true,
    folders: ['~/Downloads', '~/Desktop'],
    minSizeMB: 50,
    growthWindowSec: 8,
    settleSec: 20,
  },
  process: {
    enabled: true,
    allowList: DEFAULT_COMPILE_PROCESSES,
  },
  presentation: {
    disableScreensaver: true,
    doNotDisturb: false,
  },
  battery: {
    enabled: true,
    thresholdPercent: 20,
  },
  proofOfWork: {
    enabled: false,
    idleMinutes: 5,
    allowDetectorOverride: true,
  },
  schedule: {
    enabled: true,
    rules: [
      {
        id: 'weekday-work',
        label: 'Weekday work hours',
        enabled: false,
        days: [1, 2, 3, 4, 5],
        start: '09:00',
        end: '18:00',
      },
      {
        id: 'nightly-backup',
        label: 'Nightly backup',
        enabled: false,
        days: [0, 1, 2, 3, 4, 5, 6],
        start: '02:00',
        end: '03:30',
      },
    ],
  },
  team: {
    enabled: false,
    shareName: false,
    displayName: '',
    port: 41234,
  },
  hotkeys: {
    toggle: 'CommandOrControl+Shift+K',
    presentation: 'CommandOrControl+Shift+P',
  },
};

export const DEFAULT_MANUAL: {
  enabled: boolean;
  mode: TimerMode;
  expiresAt: number | null;
  startedAt: number | null;
} = {
  enabled: false,
  mode: '30m',
  expiresAt: null,
  startedAt: null,
};

export const MIN_DOWNLOAD_MB = 1;
export const MAX_DOWNLOAD_MB = 102400;
export const MIN_IDLE_MINUTES = 1;
export const MAX_IDLE_MINUTES = 120;
export const TEAM_BROADCAST_MS = 5000;
export const TEAM_PEER_TTL_MS = 20000;
