/**
 * Builds site/assets/og.png (1200×630) for link previews.
 *
 *   node scripts/og-image.mjs
 *
 * Renders an offscreen-but-visible Electron window, captures it, and exits.
 * Everything is local: the font and screenshot are embedded before load.
 */
import { app, BrowserWindow } from 'electron';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const OUT = join(root, 'site', 'assets', 'og.png');

const WIDTH = 1200;
const HEIGHT = 630;

async function render() {
  const template = await readFile(join(here, 'og.html'), 'utf8');
  const font = await readFile(join(root, 'site', 'fonts', 'inter-latin.woff2'));
  const shot = await readFile(join(root, 'docs', 'screenshot-main.png'));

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
    show: true,
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    backgroundColor: '#06070a',
    webPreferences: { offscreen: false },
  });

  win.setContentSize(WIDTH, HEIGHT);
  await win.loadFile(htmlPath);
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  await new Promise((r) => setTimeout(r, 350));

  const image = await win.webContents.capturePage({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
  const png = image.toPNG();
  if (png.length < 10_000) throw new Error(`capture looks empty (${png.length} bytes)`);

  await writeFile(OUT, png);
  console.log(`wrote site/assets/og.png (${WIDTH}×${HEIGHT}, ${Math.round(png.length / 1024)} KB)`);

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
