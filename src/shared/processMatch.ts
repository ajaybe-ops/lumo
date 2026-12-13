/**
 * Process allow-list matching.
 *
 * Matching rules are intentionally conservative: "make" should not match
 * "makefile-helper", and a running Docker Desktop daemon should never count as
 * a `docker build`.
 */
export interface ProcessLike {
  pid: number;
  name: string;
  command: string;
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Long-running docker/podman subcommands, as opposed to the desktop daemon. */
const CONTAINER_RUNNER =
  /(?:^|[\s/\\])(docker|podman)(?:\.exe)?\s+(run|build|compose|pull|push|exec|cp|save|load|import|export|commit|create|start|logs|up)\b/i;

const BOUNDARY = '[\\s/\\\\"\'=:().,-]';

export function commandMatchesPattern(haystack: string, pattern: string): boolean {
  const needle = pattern.trim().toLowerCase();
  if (!needle) return false;
  const hay = haystack.toLowerCase();

  if (hay.includes('com.docker.backend') || hay.includes('docker desktop')) return false;

  if (needle === 'docker' || needle === 'podman') {
    return CONTAINER_RUNNER.test(hay);
  }

  // Multi-word entries ("go build", "python -m build") match as substrings.
  if (needle.includes(' ')) return hay.includes(needle);

  const escaped = escapeRegExp(needle);
  return new RegExp(`(?:^|${BOUNDARY})${escaped}(?:$|${BOUNDARY})`, 'i').test(hay);
}

export interface MatchedProcess {
  process: ProcessLike;
  pattern: string;
}

export function findMatchingProcesses(
  processes: ProcessLike[],
  patterns: string[],
  ignorePids: number[] = [],
): MatchedProcess[] {
  const ignored = new Set(ignorePids);
  const matches: MatchedProcess[] = [];
  for (const proc of processes) {
    if (ignored.has(proc.pid)) continue;
    const haystack = `${proc.name} ${proc.command}`;
    for (const pattern of patterns) {
      if (!pattern.trim()) continue;
      if (commandMatchesPattern(haystack, pattern)) {
        matches.push({ process: proc, pattern });
        break;
      }
    }
  }
  return matches;
}
