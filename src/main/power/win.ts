import { spawn, type ChildProcess } from 'node:child_process';
import type { PowerBackend } from './types';

const ES_CONTINUOUS = 0x80000000;
const ES_SYSTEM_REQUIRED = 0x00000001;
const ES_DISPLAY_REQUIRED = 0x00000002;

/**
 * Plain addition, not bitwise OR: JavaScript's `|` coerces to a *signed* 32-bit
 * integer, so `0x80000000 | 1 | 2` becomes -2147483645 and PowerShell rejects
 * it for a `uint` parameter. The sum is exactly 2147483651.
 */
const FLAGS = ES_CONTINUOUS + ES_SYSTEM_REQUIRED + ES_DISPLAY_REQUIRED;

const READY_MARKER = 'LUMOMAMTO_READY';
const READY_TIMEOUT_MS = 8000;

/**
 * Windows: SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED |
 * ES_DISPLAY_REQUIRED).
 *
 * The flag belongs to the calling thread and is cleared when that thread exits,
 * so a one-shot call is useless. We keep a hidden PowerShell process alive that
 * holds the request and re-asserts it. The script polls Lumomamto's PID and exits if
 * Lumomamto dies, which clears the request even on a hard crash.
 *
 * PowerShell startup and `Add-Type` compilation take a variable amount of time,
 * so engagement is confirmed with a stdout marker rather than a fixed delay.
 * If the marker never arrives, the caller falls back to Electron's blocker.
 */
export class WindowsPowerBackend implements PowerBackend {
  readonly id = 'SetThreadExecutionState';
  private child: ChildProcess | null = null;

  get engaged(): boolean {
    return this.child !== null;
  }

  async engage(): Promise<void> {
    if (this.child) return;

    const script = `
$ErrorActionPreference = 'Stop'
try {
  $parentPid = ${Math.floor(process.pid)}
  Add-Type -Namespace LumomamtoPower -Name Native -MemberDefinition '[DllImport("kernel32.dll", SetLastError = true)] public static extern uint SetThreadExecutionState(uint esFlags);'
  $flags = [uint32]${FLAGS}
  [void][LumomamtoPower.Native]::SetThreadExecutionState($flags)
  Write-Output '${READY_MARKER}'
  while ($true) {
    if (-not (Get-Process -Id $parentPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Seconds 5
    [void][LumomamtoPower.Native]::SetThreadExecutionState($flags)
  }
  [void][LumomamtoPower.Native]::SetThreadExecutionState([uint32]${ES_CONTINUOUS})
} catch {
  Write-Output ('LUMOMAMTO_FAIL: ' + $_.Exception.Message)
  exit 1
}
`;
    const encoded = Buffer.from(script, 'utf16le').toString('base64');

    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
      );
      this.child = child;

      let settled = false;
      let stdout = '';
      let stderr = '';

      const finish = (error: Error | null): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (error) {
          if (this.child === child) this.child = null;
          try {
            child.kill();
          } catch {
            /* already gone */
          }
          reject(error);
        } else {
          resolve();
        }
      };

      const timeout = setTimeout(() => {
        const detail = (stdout + stderr).trim().slice(-400);
        finish(
          new Error(
            `PowerShell did not confirm the power request within ${READY_TIMEOUT_MS / 1000}s${
              detail ? `: ${detail}` : ''
            }`,
          ),
        );
      }, READY_TIMEOUT_MS);
      timeout.unref();

      child.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
        if (stdout.includes(READY_MARKER)) finish(null);
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
        if (stderr.length > 2000) stderr = stderr.slice(-2000);
      });

      child.once('error', (error) => {
        finish(new Error(`Could not start PowerShell: ${error.message}`));
      });

      child.once('exit', (code) => {
        if (this.child === child) this.child = null;
        if (settled) return;
        const detail = (stdout + stderr).replace(/\s+/g, ' ').trim().slice(-400);
        finish(
          new Error(
            `PowerShell exited early with code ${code ?? 'unknown'}${detail ? `: ${detail}` : ''}`,
          ),
        );
      });
    });
  }

  async disengage(): Promise<void> {
    const child = this.child;
    if (!child) return;
    this.child = null;
    child.kill();
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {
          /* gone */
        }
        resolve();
      }, 600);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  killNow(): void {
    const child = this.child;
    this.child = null;
    if (!child) return;
    try {
      child.kill();
    } catch {
      /* gone */
    }
  }
}
