#!/usr/bin/env node
/**
 * Writes SHA-256 checksums for the packaged artefacts in `dist/`.
 *
 * Usage: node scripts/checksums.mjs [dir] [platform]
 * Prints the file it wrote so CI logs show the result.
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist';
const platform = process.argv[3] ?? process.platform;
const EXTENSIONS = ['.exe', '.dmg', '.zip', '.AppImage', '.deb'];

const files = (await readdir(dir))
  .filter((name) => EXTENSIONS.some((extension) => name.endsWith(extension)))
  .sort();

if (files.length === 0) {
  console.error(`No packaged artefacts found in ${dir}/`);
  process.exit(1);
}

const lines = [];
for (const name of files) {
  const digest = createHash('sha256').update(await readFile(join(dir, name))).digest('hex');
  lines.push(`${digest}  ${name}`);
}

const out = join(dir, `SHA256SUMS-${platform}.txt`);
await writeFile(out, `${lines.join('\n')}\n`, 'utf8');
console.log(`${out}`);
for (const line of lines) console.log(line);
