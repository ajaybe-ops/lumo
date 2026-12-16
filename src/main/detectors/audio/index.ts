import { run } from '../../util/exec';
import { logger } from '../../logger';

export interface AudioProbeResult {
  available: boolean;
  micInUse: boolean;
  cameraInUse: boolean;
  apps: string[];
  note: string | null;
}

const UNAVAILABLE: AudioProbeResult = {
  available: false,
  micInUse: false,
  cameraInUse: false,
  apps: [],
  note: null,
};

let cache: { at: number; value: AudioProbeResult } | null = null;
let inflight: Promise<AudioProbeResult> | null = null;
const TTL = 4000;

/**
 * Best-effort microphone / camera usage probe.
 *
 * Every platform fails *closed* (available=false, no events) and clearly
 * explains why in the UI. Meeting detection still works through process names,
 * so a missing audio API only degrades the extra signal.
 */
export async function probeAudio(): Promise<AudioProbeResult> {
  const now = Date.now();
  if (cache && now - cache.at < TTL) return cache.value;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      let result: AudioProbeResult;
      switch (process.platform) {
        case 'darwin':
          result = await probeDarwin();
          break;
        case 'win32':
          result = await probeWindows();
          break;
        case 'linux':
          result = await probeLinux();
          break;
        default:
          result = { ...UNAVAILABLE, note: 'Audio probing is not supported on this platform.' };
      }
      cache = { at: Date.now(), value: result };
      return result;
    } catch (error) {
      logger.warn('audio', 'audio probe failed', error);
      const result: AudioProbeResult = {
        ...UNAVAILABLE,
        note: `Audio probe failed: ${error instanceof Error ? error.message : String(error)}`,
      };
      cache = { at: Date.now(), value: result };
      return result;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/**
 * macOS: CoreAudio state is exposed through ioreg. `IOAudioEngineState = 1`
 * on an input engine means at least one process is capturing audio.
 */
async function probeDarwin(): Promise<AudioProbeResult> {
  try {
    const result = await run(
      'ioreg',
      ['-r', '-c', 'AppleHDAEngineInput', '-l', '-w', '0'],
      { timeoutMs: 4000, maxBuffer: 4 * 1024 * 1024 },
    );
    if (result.code !== 0) {
      return { ...UNAVAILABLE, note: 'ioreg audio query unavailable.' };
    }
    const inUse = /"IOAudioEngineState"\s*=\s*1/.test(result.stdout);
    return {
      available: true,
      micInUse: inUse,
      cameraInUse: false,
      apps: [],
      note: 'macOS microphone state via CoreAudio ioreg. Camera state is not exposed without extra permissions.',
    };
  } catch {
    return { ...UNAVAILABLE, note: 'macOS microphone state unavailable (ioreg blocked).' };
  }
}

/**
 * Windows: the CapabilityAccessManager consent store records LastUsedTimeStart/
 * Stop for microphone and webcam. A Stop value of 0 means "currently in use".
 * This covers Win32 and UWP apps that honour the Windows privacy API.
 */
async function probeWindows(): Promise<AudioProbeResult> {
  const root = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore';
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
function ActiveApps($sub) {
  $path = Join-Path '${root}' $sub
  $apps = @()
  Get-ChildItem -Path $path -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    $p = Get-ItemProperty -Path $_.PSPath -ErrorAction SilentlyContinue
    if ($null -ne $p.LastUsedTimeStop -and [int64]$p.LastUsedTimeStop -eq 0 -and [int64]$p.LastUsedTimeStart -gt 0) {
      $apps += $_.PSChildName
    }
  }
  return $apps
}
$mic = ActiveApps 'microphone'
$cam = ActiveApps 'webcam'
@{ microphone = @($mic); camera = @($cam) } | ConvertTo-Json -Compress
`;
  try {
    const result = await run(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeoutMs: 6000, maxBuffer: 2 * 1024 * 1024 },
    );
    if (result.code !== 0) {
      return { ...UNAVAILABLE, note: 'Windows privacy consent store unavailable.' };
    }
    const parsed: unknown = JSON.parse(result.stdout.trim() || '{}');
    const record = parsed as { microphone?: unknown; camera?: unknown };
    const mic = toStringArray(record.microphone);
    const cam = toStringArray(record.camera);
    return {
      available: true,
      micInUse: mic.length > 0,
      cameraInUse: cam.length > 0,
      apps: [...new Set([...mic, ...cam])].map(prettyWindowsApp),
      note: null,
    };
  } catch (error) {
    logger.warn('audio', 'windows audio probe failed', error);
    return {
      ...UNAVAILABLE,
      note: 'Windows audio signals are unavailable - falling back to process detection.',
    };
  }
}

/**
 * Linux: PulseAudio/PipeWire capture streams via pactl. Any source-output is an
 * app currently recording, which is exactly a meeting signal.
 */
async function probeLinux(): Promise<AudioProbeResult> {
  try {
    const result = await run('pactl', ['list', 'source-outputs'], {
      timeoutMs: 3000,
      maxBuffer: 2 * 1024 * 1024,
    });
    if (result.code !== 0) {
      return {
        ...UNAVAILABLE,
        note: 'pactl unavailable — install pulseaudio-utils or pipewire-pulse for mic detection.',
      };
    }
    const apps = new Set<string>();
    for (const line of result.stdout.split('\n')) {
      const match = /application\.name\s*=\s*"([^"]+)"/.exec(line.trim());
      if (match && match[1]) apps.add(match[1]);
    }
    return {
      available: true,
      micInUse: apps.size > 0,
      cameraInUse: false,
      apps: [...apps],
      note: null,
    };
  } catch {
    return { ...UNAVAILABLE, note: 'pactl not found — microphone detection is unavailable.' };
  }
}

function toStringArray(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return [];
}

function prettyWindowsApp(raw: string): string {
  const normalized = raw.replace(/\\/g, '/');
  const parts = normalized.split('/');
  const last = parts[parts.length - 1] ?? raw;
  return last.replace(/\.exe$/i, '');
}
