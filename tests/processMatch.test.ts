import { describe, expect, it } from 'vitest';
import {
  commandMatchesPattern,
  findMatchingProcesses,
  type ProcessLike,
} from '@shared/processMatch';

function proc(pid: number, name: string, command = name): ProcessLike {
  return { pid, name, command };
}

describe('commandMatchesPattern', () => {
  it('matches a token at path and argument boundaries', () => {
    expect(commandMatchesPattern('/usr/bin/make -j8', 'make')).toBe(true);
    expect(commandMatchesPattern('npm.cmd run build', 'npm')).toBe(true);
    expect(commandMatchesPattern('C:\\tools\\cargo.exe build', 'cargo')).toBe(true);
  });

  it('does not match a longer identifier that merely starts with the pattern', () => {
    expect(commandMatchesPattern('makefile-helper --watch', 'make')).toBe(false);
    expect(commandMatchesPattern('/usr/bin/npmlogd', 'npm')).toBe(false);
  });

  it('matches multi-word commands as substrings', () => {
    expect(commandMatchesPattern('go build ./...', 'go build')).toBe(true);
    expect(commandMatchesPattern('go test ./...', 'go build')).toBe(false);
  });

  it('ignores an empty pattern', () => {
    expect(commandMatchesPattern('anything', '   ')).toBe(false);
  });

  it('ignores the Docker Desktop background services', () => {
    expect(
      commandMatchesPattern('com.docker.backend --run-service', 'docker'),
    ).toBe(false);
    expect(commandMatchesPattern('Docker Desktop.exe', 'docker')).toBe(false);
  });

  it('only treats long-running docker subcommands as activity', () => {
    expect(commandMatchesPattern('docker build -t app .', 'docker')).toBe(true);
    expect(commandMatchesPattern('docker compose up', 'docker')).toBe(true);
    expect(commandMatchesPattern('docker ps', 'docker')).toBe(false);
    expect(commandMatchesPattern('/usr/bin/podman run alpine', 'podman')).toBe(true);
  });

  it('is case insensitive', () => {
    expect(commandMatchesPattern('FFMPEG -i input.mkv', 'ffmpeg')).toBe(true);
  });
});

describe('findMatchingProcesses', () => {
  it('returns each matching process once with the first matching pattern', () => {
    const matches = findMatchingProcesses(
      [
        proc(1, 'node', 'node /app/node_modules/.bin/vite build'),
        proc(2, 'node', 'node server.js'),
        proc(3, 'cargo', 'cargo build --release'),
      ],
      ['vite build', 'cargo', 'npm'],
    );
    expect(matches).toHaveLength(2);
    expect(matches.map((match) => match.process.pid)).toEqual([1, 3]);
    expect(matches[0]?.pattern).toBe('vite build');
    expect(matches[1]?.pattern).toBe('cargo');
  });

  it('respects ignored pids (Lumomamto itself, its helpers)', () => {
    const matches = findMatchingProcesses(
      [proc(42, 'lumomamto', 'lumomamto-hold'), proc(43, 'make', 'make all')],
      ['lumomamto-hold', 'make'],
      [42],
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]?.process.pid).toBe(43);
  });

  it('returns nothing for an empty allow-list', () => {
    expect(findMatchingProcesses([proc(1, 'make')], [])).toHaveLength(0);
  });
});
