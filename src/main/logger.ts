import { app } from 'electron';
import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

type Level = 'debug' | 'info' | 'warn' | 'error';

const MAX_LOG_BYTES = 1_000_000;

/**
 * Tiny dependency-free file logger.
 *
 * Lumomamto is fully offline and has no telemetry; the log file is the only record
 * of detector degradation and errors, and it never leaves the machine.
 */
class Logger {
  private filePath: string;
  private ready = false;

  constructor() {
    this.filePath = join(app.getPath('userData'), 'lumomamto.log');
  }

  get path(): string {
    return this.filePath;
  }

  private init(): void {
    if (this.ready) return;
    try {
      mkdirSync(dirname(this.filePath), { recursive: true });
      if (existsSync(this.filePath) && statSync(this.filePath).size > MAX_LOG_BYTES) {
        renameSync(this.filePath, `${this.filePath}.1`);
      }
      this.ready = true;
    } catch (error) {
      // Logging must never take the app down.
      console.error('[lumomamto] could not initialise log file', error);
    }
  }

  private write(level: Level, scope: string, message: string, meta?: unknown): void {
    this.init();
    const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} [${scope}] ${message}${
      meta === undefined ? '' : ` ${safeStringify(meta)}`
    }\n`;
    if (level === 'error') console.error(line.trimEnd());
    else if (level === 'warn') console.warn(line.trimEnd());
    else console.log(line.trimEnd());
    try {
      if (this.ready) appendFileSync(this.filePath, line, 'utf8');
    } catch {
      /* ignore disk errors */
    }
  }

  debug(scope: string, message: string, meta?: unknown): void {
    if (!app.isPackaged) this.write('debug', scope, message, meta);
  }
  info(scope: string, message: string, meta?: unknown): void {
    this.write('info', scope, message, meta);
  }
  warn(scope: string, message: string, meta?: unknown): void {
    this.write('warn', scope, message, meta);
  }
  error(scope: string, message: string, meta?: unknown): void {
    this.write('error', scope, message, meta);
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export const logger = new Logger();
