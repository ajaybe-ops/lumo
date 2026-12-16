#!/usr/bin/env node
/**
 * Generates Lumomamto's PNG artwork with zero dependencies.
 *
 * Outputs:
 *   build/icon.png           1024×1024 app icon (electron-builder converts it
 *                            to .icns / .ico at packaging time)
 *   resources/icon.png       512×512 window icon
 *   resources/tray/{active,auto,paused,off}.png   44×44 status icons
 *
 * The plate is the "Deep Aurora" gradient (mint → azure → violet) with an ink
 * crescent: the screen at rest, held inside something alive.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const COLORS = {
  aurora: [
    [0, 200, 134], // mint
    [0, 182, 243], // azure
    [144, 123, 255], // violet
  ],
  ink: [9, 13, 22],
  active: [0, 200, 134],
  auto: [0, 182, 243],
  paused: [249, 183, 63],
  off: [128, 134, 147],
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const insideCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

function roundedRectCoverage(x, y, size, radius) {
  if (x < 0 || y < 0 || x > size || y > size) return 0;
  const dx = Math.max(radius - x, x - (size - radius), 0);
  const dy = Math.max(radius - y, y - (size - radius), 0);
  return insideCircle(dx, dy, 0, 0, radius) || (dx === 0 && dy === 0) ? 1 : 0;
}

/** Mint → azure → violet along the diagonal. */
function auroraColor(t) {
  const stops = COLORS.aurora;
  const p = Math.min(0.999, Math.max(0, t)) * (stops.length - 1);
  const index = Math.floor(p);
  const fraction = p - index;
  const from = stops[index];
  const to = stops[index + 1];
  return from.map((value, channel) =>
    Math.round(value + (to[channel] - value) * fraction),
  );
}

/**
 * Draws a pixel with 4×4 supersampling. `shade(px, py)` returns
 * `[r, g, b, a]` in 0..255 for a sample point, blended over the destination.
 */
function render(size, shade, background = [0, 0, 0, 0]) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const sample = shade(px, py);
          const alpha = sample[3] / 255;
          r += sample[0] * alpha;
          g += sample[1] * alpha;
          b += sample[2] * alpha;
          a += alpha;
        }
      }
      const total = samples * samples;
      const offset = (y * size + x) * 4;
      if (a === 0) {
        rgba[offset] = background[0];
        rgba[offset + 1] = background[1];
        rgba[offset + 2] = background[2];
        rgba[offset + 3] = background[3];
      } else {
        rgba[offset] = Math.round(r / a);
        rgba[offset + 1] = Math.round(g / a);
        rgba[offset + 2] = Math.round(b / a);
        rgba[offset + 3] = Math.round((a / total) * 255);
      }
    }
  }
  return rgba;
}

function crescentShade(size, color, background) {
  const outer = { cx: size * 0.48, cy: size * 0.52, r: size * 0.3 };
  const cut = { cx: size * 0.565, cy: size * 0.44, r: size * 0.268 };
  return (x, y) => {
    if (!insideCircle(x, y, outer.cx, outer.cy, outer.r)) return background;
    if (insideCircle(x, y, cut.cx, cut.cy, cut.r)) return background;
    return [...color, 255];
  };
}

function makeAppIcon(size) {
  const clear = [0, 0, 0, 0];
  const plateRadius = size * 0.225;
  const crescent = crescentShade(size, COLORS.ink, clear);
  const rim = size * 0.014;

  const shade = (x, y) => {
    if (roundedRectCoverage(x, y, size, plateRadius) === 0) return clear;
    const mark = crescent(x, y);
    if (mark[3] !== 0) return mark;

    const t = (x * 0.34 + y * 0.66) / size;
    const base = auroraColor(t);
    // A soft top-left sheen keeps the plate from looking flat.
    const sheen = Math.max(0, 1 - (x + y) / (size * 1.15)) * 0.16;
    const lit = base.map((value) => Math.round(value + (255 - value) * sheen));

    const edge = Math.min(x, y, size - x, size - y);
    if (edge < rim) {
      return [255, 255, 255, Math.round(30 * (1 - edge / rim))];
    }
    return [...lit, 255];
  };
  return encodePng(size, size, render(size, shade));
}

function makeTrayIcon(size, color) {
  const clear = [0, 0, 0, 0];
  const crescent = crescentShade(size, color, clear);
  return encodePng(size, size, render(size, crescent));
}

function write(relative, buffer) {
  const target = join(root, relative);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, buffer);
  console.log(`  ${relative}  ${(buffer.length / 1024).toFixed(1)} KB`);
}

console.log('Generating Lumomamto artwork…');
write('build/icon.png', makeAppIcon(1024));
write('resources/icon.png', makeAppIcon(512));
for (const [name, color] of [
  ['active', COLORS.active],
  ['auto', COLORS.auto],
  ['paused', COLORS.paused],
  ['off', COLORS.off],
]) {
  write(`resources/tray/${name}.png`, makeTrayIcon(44, color));
}
console.log('Done.');
