export interface PowerBackend {
  /** Identifier for logs/diagnostics, e.g. "caffeinate". */
  readonly id: string;
  engage(): Promise<void>;
  disengage(): Promise<void>;
  /** Last-resort synchronous cleanup used from process exit handlers. */
  killNow(): void;
  readonly engaged: boolean;
}
