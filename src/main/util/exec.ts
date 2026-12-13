import { execFile } from 'node:child_process';

export interface RunOptions {
  timeoutMs?: number;
  maxBuffer?: number;
  env?: NodeJS.ProcessEnv;
}

export interface RunResult {
  stdout: string;
  stderr: string;
  code: number;
}

/**
 * Run a command without a shell. Using execFile (no `shell: true`) avoids
 * quoting/injection problems when paths contain spaces or user data.
 */
export function run(file: string, args: string[], options: RunOptions = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    execFile(
      file,
      args,
      {
        timeout: options.timeoutMs ?? 6000,
        maxBuffer: options.maxBuffer ?? 8 * 1024 * 1024,
        windowsHide: true,
        encoding: 'utf8',
        env: options.env,
      },
      (error, stdout, stderr) => {
        if (error && typeof (error as NodeJS.ErrnoException).code === 'number') {
          // Non-zero exit is not necessarily fatal; callers decide.
          resolve({
            stdout: stdout ?? '',
            stderr: stderr ?? '',
            code: (error as NodeJS.ErrnoException).code as unknown as number,
          });
          return;
        }
        if (error) {
          reject(error);
          return;
        }
        resolve({ stdout: stdout ?? '', stderr: stderr ?? '', code: 0 });
      },
    );
  });
}

export async function commandExists(command: string): Promise<boolean> {
  try {
    const result = await run(process.platform === 'win32' ? 'where' : 'sh', [
      ...(process.platform === 'win32' ? [command] : ['-c', `command -v ${JSON.stringify(command)}`]),
    ]);
    return result.code === 0 && result.stdout.trim().length > 0;
  } catch {
    return false;
  }
}
