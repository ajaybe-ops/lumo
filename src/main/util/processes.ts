import { readFile, readdir } from 'node:fs/promises';
import { run } from './exec';
import { logger } from '../logger';

export interface ProcessInfo {
  pid: number;
  /** Executable / process name, e.g. "zoom.us". */
  name: string;
  /** Full command line when readable. */
  command: string;
}

interface CacheEntry {
  at: number;
  value: ProcessInfo[];
}

let cache: CacheEntry | null = null;
let inflight: Promise<ProcessInfo[]> | null = null;
const CACHE_TTL_MS = 2500;

/**
 * Cross-platform process listing, cached and de-duplicated.
 *
 * Detectors poll this; the cache means Zoom + Compile checking in the same
 * second costs one OS call, not two.
 */
export async function listProcesses(force = false): Promise<ProcessInfo[]> {
  const now = Date.now();
  if (!force && cache && now - cache.at < CACHE_TTL_MS) return cache.value;
  if (inflight) return inflight;

  inflight = (async () => {
    let value: ProcessInfo[] = [];
    try {
      if (process.platform === 'win32') value = await listWindows();
      else if (process.platform === 'linux') value = await listLinux();
      else value = await listUnix();
    } catch (error) {
      logger.warn('processes', 'process listing failed', error);
      value = cache?.value ?? [];
    } finally {
      inflight = null;
    }
    cache = { at: Date.now(), value };
    return value;
  })();

  return inflight;
}

async function listUnix(): Promise<ProcessInfo[]> {
  const result = await run('ps', ['-axo', 'pid=,comm=,args=', '-ww'], { timeoutMs: 7000 });
  if (result.code !== 0) throw new Error(result.stderr || 'ps failed');
  const processes: ProcessInfo[] = [];
  for (const line of result.stdout.split('\n')) {
    const match = /^\s*(\d+)\s+(\S+)\s*(.*)$/.exec(line);
    if (!match) continue;
    const pid = Number(match[1]);
    const name = basenameOfPath(match[2] ?? '');
    const command = match[3] ?? '';
    if (Number.isFinite(pid)) processes.push({ pid, name, command });
  }
  return processes;
}

/** Read /proc directly — faster and resilient when `ps` is unavailable. */
async function listLinux(): Promise<ProcessInfo[]> {
  try {
    const entries = await readdir('/proc');
    const pids = entries.filter((entry) => /^\d+$/.test(entry));
    const processes: ProcessInfo[] = [];
    await Promise.all(
      pids.slice(0, 1500).map(async (pid) => {
        try {
          const [cmdline, comm] = await Promise.all([
            readFile(`/proc/${pid}/cmdline`, 'utf8'),
            readFile(`/proc/${pid}/comm`, 'utf8'),
          ]);
          const command = cmdline.replace(/\0/g, ' ').trim();
          const name = comm.trim() || basenameOfPath(command.split(' ')[0] ?? '');
          processes.push({ pid: Number(pid), name, command });
        } catch {
          /* process may have exited */
        }
      }),
    );
    if (processes.length > 0) return processes;
  } catch {
    /* fall through to ps */
  }
  return listUnix();
}

interface WindowsProcessJson {
  ProcessId?: number;
  Name?: string;
  CommandLine?: string | null;
}

async function listWindows(): Promise<ProcessInfo[]> {
  const script =
    'Get-CimInstance Win32_Process | Select-Object ProcessId,Name,CommandLine | ConvertTo-Json -Compress';
  try {
    const result = await run(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeoutMs: 9000, maxBuffer: 16 * 1024 * 1024 },
    );
    if (result.code !== 0) throw new Error(result.stderr || 'powershell failed');
    const parsed: unknown = JSON.parse(result.stdout || '[]');
    const rows: WindowsProcessJson[] = Array.isArray(parsed)
      ? (parsed as WindowsProcessJson[])
      : [parsed as WindowsProcessJson];
    return rows
      .filter((row) => typeof row.ProcessId === 'number' && typeof row.Name === 'string')
      .map((row) => ({
        pid: row.ProcessId as number,
        name: basenameOfPath(row.Name ?? ''),
        command: typeof row.CommandLine === 'string' ? row.CommandLine : '',
      }));
  } catch (error) {
    logger.warn('processes', 'CIM process listing failed, attempting tasklist', error);
    const result = await run('tasklist', ['/fo', 'csv', '/nh'], { timeoutMs: 6000 });
    const processes: ProcessInfo[] = [];
    for (const line of result.stdout.split(/\r?\n/)) {
      const match = /^"([^"]+)","(\d+)"/.exec(line.trim());
      if (!match) continue;
      processes.push({ pid: Number(match[2]), name: match[1] ?? '', command: '' });
    }
    return processes;
  }
}

function basenameOfPath(value: string): string {
  const normalized = value.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

/** Names from a process command line, lowercased, for allow-list matching. */
export function processHaystack(proc: ProcessInfo): string {
  return `${proc.name} ${proc.command}`.toLowerCase();
}
