/**
 * WCAG contrast audit for the Deep Aurora token set.
 *
 *   node scripts/check-contrast.ts
 *
 * Parses the OKLCH triplets straight out of tokens.css, converts them to
 * sRGB, and fails the build when a text/background pair drops below AA.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Theme = 'dark' | 'light';
type Tokens = Map<string, [number, number, number]>;

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, '..', 'src', 'renderer', 'src', 'styles', 'tokens.css'), 'utf8');

function blockAfter(start: string): string {
  const index = css.indexOf(start);
  if (index === -1) throw new Error(`tokens.css is missing ${start}`);
  const open = css.indexOf('{', index);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unterminated block ${start}`);
}

function parseBlock(source: string, base?: Tokens): Tokens {
  const tokens: Tokens = new Map(base);
  for (const match of source.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*;/g)) {
    tokens.set(match[1], [Number(match[2]), Number(match[3]), Number(match[4])]);
  }
  return tokens;
}

const dark = parseBlock(blockAfter(':root,\n[data-theme=\'dark\']'));
const light = parseBlock(blockAfter("[data-theme='light']"), dark);
const hcDark = parseBlock(blockAfter('\n.hc {'), dark);
const hcLight = parseBlock(blockAfter("[data-theme='light'].hc"), light);

/** OKLCH → linear sRGB → gamma sRGB (0..1). */
function oklchToRgb([L, C, H]: [number, number, number]): [number, number, number] {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  const linear: [number, number, number] = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];

  const encode = (v: number): number => {
    const c = Math.min(1, Math.max(0, v));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  };
  return [encode(linear[0]), encode(linear[1]), encode(linear[2])];
}

function luminance(color: [number, number, number]): number {
  const [r, g, b] = oklchToRgb(color);
  const lin = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function ratio(a: [number, number, number], b: [number, number, number]): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

interface Pair {
  name: string;
  fg: string;
  bg: string;
  min: number;
}

const surfaces = ['bg-void', 'bg-surface', 'bg-elevated'];
const textPairs: Pair[] = [];
for (const surface of surfaces) {
  textPairs.push(
    { name: `text-primary / ${surface}`, fg: 'text-primary', bg: surface, min: 4.5 },
    { name: `text-secondary / ${surface}`, fg: 'text-secondary', bg: surface, min: 4.5 },
    { name: `text-tertiary / ${surface}`, fg: 'text-tertiary', bg: surface, min: 4.5 },
    { name: `state-awake / ${surface}`, fg: 'state-awake', bg: surface, min: 4.5 },
    { name: `state-warning / ${surface}`, fg: 'state-warning', bg: surface, min: 4.5 },
    { name: `state-danger / ${surface}`, fg: 'state-danger', bg: surface, min: 4.5 },
    { name: `state-info / ${surface}`, fg: 'state-info', bg: surface, min: 4.5 },
    { name: `text-primary / accent-soft`, fg: 'text-primary', bg: 'accent-soft', min: 4.5 },
    { name: `state-awake / accent-soft`, fg: 'state-awake', bg: 'accent-soft', min: 4.5 },
  );
}

const onAccent: Pair[] = ['aurora-1', 'aurora-2', 'aurora-3'].map((stop) => ({
  name: `text-on-accent / ${stop}`,
  fg: 'text-on-accent',
  bg: stop,
  min: 4.5,
}));

const detectors = [
  'detector-meeting',
  'detector-download',
  'detector-compile',
  'detector-presentation',
  'detector-battery',
  'detector-pow',
  'detector-schedule',
  'detector-team',
].map<Pair>((token) => ({
  name: `${token} / bg-surface`,
  fg: token,
  bg: 'bg-surface',
  min: 3,
}));

const sets: Array<{ label: string; tokens: Tokens; pairs: Pair[] }> = [
  { label: 'dark', tokens: dark, pairs: [...textPairs, ...onAccent, ...detectors] },
  { label: 'light', tokens: light, pairs: [...textPairs, ...onAccent, ...detectors] },
  {
    label: 'dark · high contrast',
    tokens: hcDark,
    pairs: [...textPairs, ...onAccent, ...detectors],
  },
  {
    label: 'light · high contrast',
    tokens: hcLight,
    pairs: [...textPairs, ...onAccent, ...detectors],
  },
];

let failures = 0;
for (const set of sets) {
  console.log(`\n${set.label}`);
  for (const pair of set.pairs) {
    const fg = set.tokens.get(pair.fg);
    const bg = set.tokens.get(pair.bg);
    if (!fg || !bg) throw new Error(`${set.label}: missing token ${pair.fg} or ${pair.bg}`);
    const value = ratio(fg, bg);
    const ok = value >= pair.min;
    if (!ok) failures += 1;
    console.log(
      `  ${ok ? '✓' : '✗'} ${value.toFixed(2).padStart(5)}  ${pair.name}` +
        (ok ? '' : `  (needs ${pair.min}:1)`),
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} contrast pair${failures === 1 ? '' : 's'} below AA.`);
  process.exit(1);
}
console.log('\nAll text and detector pairs meet WCAG AA.');
