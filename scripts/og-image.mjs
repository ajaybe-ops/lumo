/**
 * Builds site/assets/og.png (1200×630) for link previews.
 *
 *   node scripts/og-image.mjs
 *
 * Renders a frame-less Electron window, captures it at 1× device scale and
 * exits. Everything is local: the font and screenshot are embedded before load.
 */
import { app, BrowserWindow, nativeImage } from 'electron';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Windows runs at 125% by default; pin the capture to CSS pixels so the
// output stays exactly 1200×630 instead of 1500×788.
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const OUT = join(root, 'site', 'assets', 'og.png');

const WIDTH = 1200;
const HEIGHT = 630;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function render() {
  const template = await readFile(join(here, 'og.html'), 'utf8');
  const font = await readFile(join(root, 'site', 'fonts', 'inter-latin.woff2'));
  const captured = await readFile(join(root, 'docs', 'screenshot-main.png'));

  // The docs screenshot is captured at device scale 2. Halve it so the card in
  // the preview renders at ~0.85 scale and the UI stays legible at 1200px wide.
  const shot = nativeImage
    .createFromBuffer(captured)
    .resize({ width: 420, quality: 'best' })
    .toPNG();

  const html = template
    .replace('__FONT__', `data:font/woff2;base64,${font.toString('base64')}`)
    .replace('__SHOT__', `data:image/png;base64,${shot.toString('base64')}`);

  const dir = await mkdtemp(join(tmpdir(), 'lumomamto-og-'));
  const htmlPath = join(dir, 'og.html');
  await writeFile(htmlPath, html, 'utf8');

  const win = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    useContentSize: true,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    backgroundColor: '#06070a',
    webPreferences: { offscreen: false, backgroundThrottling: false },
  });

  win.setContentSize(WIDTH, HEIGHT);
  await win.loadFile(htmlPath);
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  await wait(400);

  const image = await win.webContents.capturePage({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
  const size = image.getSize();
  let png;
  if (size.width === WIDTH && size.height === HEIGHT) {
    png = image.toPNG();
  } else {
    // Safety net for hosts that ignore the scale switch.
    const scaled = image.resize({ width: WIDTH, height: HEIGHT, quality: 'best' });
    png = scaled.toPNG();
    console.warn(`resized ${size.width}×${size.height} → ${WIDTH}×${HEIGHT}`);
  }

  if (png.length < 10_000) throw new Error(`capture looks empty (${png.length} bytes)`);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (width !== WIDTH || height !== HEIGHT) {
    throw new Error(`preview is ${width}×${height}, expected ${WIDTH}×${HEIGHT}`);
  }

  await writeFile(OUT, png);
  console.log(`wrote site/assets/og.png (${width}×${height}, ${Math.round(png.length / 1024)} KB)`);

  win.destroy();
  await rm(dir, { recursive: true, force: true });
}

app.whenReady().then(async () => {
  try {
    await render();
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
