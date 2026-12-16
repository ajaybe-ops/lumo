#!/usr/bin/env node
/**
 * Regenerates the README screenshots from the real app.
 *
 * Requirements: `npm run build` first, and Node 22+ (built-in WebSocket).
 * The app is launched with an isolated `--user-data-dir`, so your own Lumomamto
 * settings are never touched.
 *
 *   npm run screenshots
 *
 * The images are written to docs/ and committed, so the README renders on
 * GitHub without any build step.
 */
import { spawn } from 'node:child_process';
import { access, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const electronPath = require('electron');
const root = resolve(import.meta.dirname, '..');
const docs = join(root, 'docs');
const siteAssets = join(root, 'site', 'assets');
const siteNames = {
  'screenshot-main.png': 'app-main.png',
};
const port = 9333;

const delay = (ms) => new Promise((done) => setTimeout(done, ms));

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function pageTargets() {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`);
    const targets = await response.json();
    return targets.filter((target) => target.type === 'page' && target.webSocketDebuggerUrl);
  } catch {
    return [];
  }
}

async function waitForTarget(predicate, timeoutMs = 30_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const target = (await pageTargets()).find(predicate);
    if (target) return target;
    await delay(250);
  }
  throw new Error('Timed out waiting for a window to appear');
}

/** Minimal CDP client over the built-in WebSocket. */
function connect(url) {
  return new Promise((resolveClient, rejectClient) => {
    const socket = new WebSocket(url);
    const pending = new Map();
    let nextId = 0;

    socket.addEventListener('error', () => rejectClient(new Error('CDP socket failed')));
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });
    socket.addEventListener('open', () => {
      resolveClient({
        send(method, params = {}) {
          const id = ++nextId;
          return new Promise((done, fail) => {
            pending.set(id, { resolve: done, reject: fail });
            socket.send(JSON.stringify({ id, method, params }));
          });
        },
        close() {
          socket.close();
        },
      });
    });
  });
}

async function evaluate(client, expression) {
  const { result } = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  return result.value;
}

async function waitForUi(client, needle, timeoutMs = 15_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const ready = await evaluate(
        client,
        `document.readyState === 'complete' && document.body.innerText.includes(${JSON.stringify(needle)})`,
      );
      if (ready) return;
    } catch {
      /* page still navigating */
    }
    await delay(200);
  }
  throw new Error(`UI never rendered: ${needle}`);
}

/** Captures a rectangle of the page at 2× for crisp text on high-DPI screens. */
async function captureClip(client, file, clip) {
  const { data } = await client.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
    clip: { ...clip, scale: 2 },
  });
  await writeFile(join(docs, file), Buffer.from(data, 'base64'));
  const siteName = siteNames[file];
  if (siteName) {
    await mkdir(siteAssets, { recursive: true });
    await writeFile(join(siteAssets, siteName), Buffer.from(data, 'base64'));
  }
  console.log(
    `wrote docs/${file} (${Math.round(clip.width * 2)}×${Math.round(clip.height * 2)})` +
      (siteName ? ` and site/assets/${siteName}` : ''),
  );
}

async function hideScrollbars(client) {
  await evaluate(
    client,
    `(() => {
      const style = document.createElement('style');
      style.textContent = '::-webkit-scrollbar{display:none!important} :focus-visible{outline:none!important}';
      document.head.appendChild(style);
    })()`,
  );
}

/** Drop focus rings so the captured window looks idle rather than just-clicked. */
async function blurActive(client) {
  await evaluate(
    client,
    'document.activeElement instanceof HTMLElement && document.activeElement.blur()',
  );
}

async function main() {
  if (!(await exists(join(root, 'out', 'main', 'index.js')))) {
    throw new Error('Build the app first: npm run build');
  }
  if ((await pageTargets()).length > 0) {
    throw new Error(`Port ${port} is already in use. Close the other Lumomamto instance or the debugger.`);
  }

  await mkdir(docs, { recursive: true });
  const userData = await mkdtemp(join(tmpdir(), 'lumomamto-shots-'));
  const now = Date.now();

  // A clean demo state: a 30-minute timer, no smart modes, dark theme.
  await writeFile(
    join(userData, 'lumomamto.json'),
    JSON.stringify(
      {
        settings: {
          general: { theme: 'dark', showNotifications: false, confirmQuitWhileAwake: false },
          meeting: { enabled: false },
          download: { enabled: false },
          process: { enabled: false },
          schedule: { enabled: false },
          battery: { enabled: false },
          proofOfWork: { enabled: false },
        },
        manual: {
          enabled: true,
          mode: '30m',
          expiresAt: now + 29 * 60 * 1000,
          startedAt: now,
        },
        window: { width: 420, height: 560 },
      },
      null,
      2,
    ),
    'utf8',
  );

  const child = spawn(
    electronPath,
    ['.', `--remote-debugging-port=${port}`, `--user-data-dir=${userData}`],
    { cwd: root, stdio: 'ignore' },
  );

  try {
    const main = await waitForTarget((target) => target.title === 'Lumomamto');
    const client = await connect(main.webSocketDebuggerUrl);
    await client.send('Page.enable');
    await waitForUi(client, 'WHY YOU ARE AWAKE');
    await hideScrollbars(client);
    await delay(500);

    // The page is taller than the window; grow the viewport to the content so
    // the capture has no scrollbar and nothing is clipped.
    const mainViewport = JSON.parse(
      await evaluate(client, 'JSON.stringify({ w: window.innerWidth, h: window.innerHeight })'),
    );
    const contentHeight = await evaluate(client, 'document.documentElement.scrollHeight');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: mainViewport.w,
      height: Math.max(contentHeight, mainViewport.h),
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(400);
    await blurActive(client);
    const fitted = JSON.parse(
      await evaluate(client, 'JSON.stringify({ w: window.innerWidth, h: window.innerHeight })'),
    );
    await captureClip(client, 'screenshot-main.png', {
      x: 0,
      y: 0,
      width: fitted.w,
      height: fitted.h,
    });
    await client.send('Emulation.clearDeviceMetricsOverride');
    await blurActive(client);

    // 2. The settings window, General section. The content pane scrolls inside a
    //     fixed-height shell, so grow the viewport by exactly the pane's own
    //     overflow and capture once — no guesswork, no empty tail.
    await evaluate(client, "document.querySelector('[aria-label=\"Open settings\"]')?.click()");
    const settings = await waitForTarget((target) => target.title === 'Lumomamto Settings');
    const settingsClient = await connect(settings.webSocketDebuggerUrl);
    await settingsClient.send('Page.enable');
    await waitForUi(settingsClient, 'General');
    await delay(600);

    const settingsViewport = JSON.parse(
      await evaluate(
        settingsClient,
        'JSON.stringify({ w: window.innerWidth, h: window.innerHeight })',
      ),
    );
    const needed = await evaluate(
      settingsClient,
      `(() => {
        const scroller = document.querySelector('main .scrollbar-thin');
        if (!scroller) return window.innerHeight;
        return Math.ceil(window.innerHeight + scroller.scrollHeight - scroller.clientHeight);
      })()`,
    );
    const settingsHeight = Math.max(settingsViewport.h, needed);
    await settingsClient.send('Emulation.setDeviceMetricsOverride', {
      width: settingsViewport.w,
      height: settingsHeight,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(500);
    await blurActive(settingsClient);
    await captureClip(settingsClient, 'screenshot-settings.png', {
      x: 0,
      y: 0,
      width: settingsViewport.w,
      height: settingsHeight,
    });
    await settingsClient.send('Emulation.clearDeviceMetricsOverride');

    settingsClient.close();
    client.close();
  } finally {
    child.kill();
    // Electron keeps profile files locked for a moment after exit.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await delay(700);
      try {
        await rm(userData, { recursive: true, force: true });
        break;
      } catch {
        if (attempt === 5) console.warn(`Could not remove ${userData}`);
      }
    }
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
