import { homedir } from 'node:os';
import { isAbsolute, join, normalize } from 'node:path';

/** Expand `~` and normalise a user-entered folder path. */
export function expandFolder(input: string): string {
  const trimmed = input.trim();
  if (trimmed === '~') return homedir();
  if (trimmed.startsWith('~/') || trimmed.startsWith('~\\')) {
    return normalize(join(homedir(), trimmed.slice(2)));
  }
  if (isAbsolute(trimmed)) return normalize(trimmed);
  return normalize(join(homedir(), trimmed));
}

export function resolveFolders(folders: string[]): string[] {
  const unique = new Set<string>();
  for (const folder of folders) {
    const resolved = expandFolder(folder);
    if (resolved.length > 1) unique.add(resolved);
  }
  return [...unique];
}

export function shortPath(input: string): string {
  const home = homedir();
  if (input === home) return '~';
  if (input.startsWith(home)) return `~${input.slice(home.length)}`;
  return input;
}
