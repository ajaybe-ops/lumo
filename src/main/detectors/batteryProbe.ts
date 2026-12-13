import { readFile, readdir } from 'node:fs/promises';
import { run } from '../util/exec';
import type { BatteryState, PowerSource } from '@shared/types';

/** Parse `pmset -g batt` (macOS). */
export function parsePmset(output: string): {
  percent: number | null;
  charging: boolean | null;
  source: PowerSource;
} {
  const percentMatch = /(\d{1,3})%/.exec(output);
  const percent = percentMatch && percentMatch[1] ? Number(percentMatch[1]) : null;
  const charging = /charging|charged|finishing charge/i.test(output)
    ? true
    : /discharging/i.test(output)
      ? false
      : null;
  const source: PowerSource = /Battery Power/i.test(output)
    ? 'battery'
    : /AC Power/i.test(output)
      ? 'ac'
      : 'unknown';
  return {
    percent: percent !== null && Number.isFinite(percent) ? percent : null,
    charging,
    source,
  };
}

/** Parse a Win32_Battery row (Windows). */
export function parseWindowsBattery(value: unknown): {
  percent: number | null;
  charging: boolean | null;
  source: PowerSource;
} {
  const record = (Array.isArray(value) ? value[0] : value) as
    | { EstimatedChargeRemaining?: unknown; BatteryStatus?: unknown }
    | undefined;
  if (!record) return { percent: null, charging: null, source: 'unknown' };
  const rawPercent = record.EstimatedChargeRemaining;
  const percent =
    typeof rawPercent === 'number' && Number.isFinite(rawPercent)
      ? Math.max(0, Math.min(100, Math.round(rawPercent)))
      : null;
  const status = typeof record.BatteryStatus === 'number' ? record.BatteryStatus : null;
  // 2 = AC, 1 = discharging; 6/7/8/9 are charging states.
  const charging = status === null ? null : [6, 7, 8, 9].includes(status) || status === 2;
  const source: PowerSource =
    status === null ? 'unknown' : status === 1 ? 'battery' : status === 2 || charging ? 'ac' : 'unknown';
  return { percent, charging, source };
}

/** Parse /sys/class/power_supply (Linux). */
export function parseSysfsBattery(input: {
  capacity: string | null;
  status: string | null;
  acOnline: string | null;
}): { percent: number | null; charging: boolean | null; source: PowerSource } {
  const rawPercent = input.capacity === null ? NaN : Number(input.capacity.trim());
  const percent = Number.isFinite(rawPercent)
    ? Math.max(0, Math.min(100, Math.round(rawPercent)))
    : null;
  const status = (input.status ?? '').toLowerCase();
  const charging =
    status.includes('charging') && !status.includes('discharging')
      ? true
      : status.includes('discharging')
        ? false
        : null;
  const acOnline = (input.acOnline ?? '').trim() === '1';
  const source: PowerSource = acOnline || charging === true ? 'ac' : percent !== null ? 'battery' : 'unknown';
  return { percent, charging, source };
}

/** Probe the current battery state. Never throws. */
export async function probeBattery(): Promise<BatteryState> {
  const now = Date.now();
  try {
    if (process.platform === 'darwin') {
      const result = await run('pmset', ['-g', 'batt'], { timeoutMs: 3000 });
      if (result.code !== 0) {
        return unavailable(now, 'pmset battery query failed.');
      }
      const parsed = parsePmset(result.stdout);
      return {
        available: parsed.percent !== null,
        ...parsed,
        updatedAt: now,
        note: parsed.percent === null ? 'No battery reported by pmset.' : null,
      };
    }

    if (process.platform === 'win32') {
      const script =
        'Get-CimInstance Win32_Battery | Select-Object EstimatedChargeRemaining,BatteryStatus | ConvertTo-Json -Compress';
      const result = await run(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', script],
        { timeoutMs: 4000 },
      );
      if (result.code !== 0) return unavailable(now, 'Windows battery query failed.');
      const text = result.stdout.trim();
      if (!text) return unavailable(now, 'No battery detected (desktop or VM).');
      const parsed = parseWindowsBattery(JSON.parse(text));
      return {
        available: parsed.percent !== null,
        ...parsed,
        updatedAt: now,
        note: parsed.percent === null ? 'No battery detected.' : null,
      };
    }

    if (process.platform === 'linux') {
      const base = '/sys/class/power_supply';
      const entries = await readdir(base);
      const batteryDir = entries.find((entry) => /^BAT/i.test(entry));
      if (!batteryDir) return unavailable(now, 'No battery detected.');
      const acDir = entries.find((entry) => /^(AC|ADP|ACAD)/i.test(entry));
      const [capacity, status, acOnline] = await Promise.all([
        readText(`${base}/${batteryDir}/capacity`),
        readText(`${base}/${batteryDir}/status`),
        acDir ? readText(`${base}/${acDir}/online`) : Promise.resolve(null),
      ]);
      const parsed = parseSysfsBattery({ capacity, status, acOnline });
      return {
        available: parsed.percent !== null,
        ...parsed,
        updatedAt: now,
        note: parsed.percent === null ? 'Battery level not readable from sysfs.' : null,
      };
    }

    return unavailable(now, 'Battery reporting is not supported on this platform.');
  } catch (error) {
    return unavailable(now, `Battery probe failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function unavailable(now: number, note: string): BatteryState {
  return {
    available: false,
    percent: null,
    charging: null,
    source: 'unknown',
    updatedAt: now,
    note,
  };
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return null;
  }
}
