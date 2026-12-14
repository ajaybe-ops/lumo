<div align="center">

<img src="resources/icon.png" width="96" height="96" alt="Lumomamto icon" />

# Lumomamto

**Smart keep-awake for macOS, Windows and Linux — only while it matters.**

[![CI](https://github.com/ajaybe-ops/lumomamto/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ajaybe-ops/lumomamto/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ajaybe-ops/lumomamto?color=2ea043)](https://github.com/ajaybe-ops/lumomamto/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey.svg)](#platform-notes)
[![No telemetry](https://img.shields.io/badge/telemetry-none-success.svg)](#privacy)

**[Website](https://lumomamto.vercel.app)** · **[Download](https://github.com/ajaybe-ops/lumomamto/releases/latest)**

<img src="docs/screenshot-main.png" width="380" alt="Lumomamto main window: awake on a 30 minute timer, with timer chips, Presentation Mode and the Why am I awake? panel" />

</div>

Lumomamto keeps your screen awake only when it actually needs to. Instead of a
single “never sleep” switch you have to remember to turn off, Lumomamto watches for
real work — a call, a large download, a compile, a scheduled window — and
releases the display the moment the work is done.

- **Offline by design.** No telemetry, no accounts, no update pings, no HTTP.
- **One OS lock.** A reference-counted manager engages the platform power API
  exactly once, no matter how many reasons are active.
- **Explains itself.** The “Why am I awake?” panel lists every active reason,
  every detector, and every forced release.

## Download

Grab the latest build from **[Releases](https://github.com/ajaybe-ops/lumomamto/releases/latest)**:

| Platform | Artefacts |
| --- | --- |
| **macOS** | `.dmg` and `.zip` (Apple silicon and Intel) |
| **Windows** | `.exe` installer (x64 and arm64) |
| **Linux** | `.AppImage` and `.deb` |

Each release ships a `SHA256SUMS-*.txt` file so you can verify your download.

Community builds are **not code-signed or notarized**. On macOS, right-click the
app → **Open** the first time (or allow it in System Settings → Privacy &
Security). On Windows, SmartScreen may ask you to confirm: **More info → Run
anyway**. Building from source is always an option — see below.

## Features

| Feature | What it does |
| --- | --- |
| **Manual timer** | 15 min / 30 min / 1 h / 2 h / until turned off. Survives restarts (finite timers expire while closed). |
| **Meeting Guardian** | Detects conferencing apps, the camera, or a browser holding the microphone. |
| **Download Buddy** | Watches folders for large files that are still growing and holds the lock through a settle window. |
| **Compile Keeper** | Detects builds, renders, syncs and long-running containers from an editable allow-list. |
| **Awake Schedule** | Local weekday/overnight windows, including rules that cross midnight. |
| **Battery guard** | Releases the lock on battery at a configurable threshold; AC always wins. |
| **Proof-of-Work** | Releases the lock when the OS idle clock says you walked away. Real work can override it. |
| **Presentation Mode** | Blocks display sleep and the screensaver, with optional Do Not Disturb where a safe OS API exists. |
| **Team Awake** | Opt-in, LAN-only UDP presence so teammates can see who is pinned awake. Off by default. |
| **Why am I awake?** | A plain-English explanation of every reason and every release. |

Also included: a tray menu with colour states, editable global hotkeys, native
notifications, light/dark/high-contrast themes, reduced motion, accessible
labels, and a diagnostics dump you can paste into a bug report.

## Install and run

Requirements: Node.js 22+ and npm.

```bash
npm install
npm run dev
```

> **If `npm run dev` says the Electron binary is missing**, your npm is blocking
> dependency install scripts (newer npm releases gate them behind
> `allow-scripts`). Approve it once with `npm approve-scripts electron`, or run
> `npm rebuild electron`. No other dependency needs a postinstall step.

Icons are generated with a dependency-free script and are committed, but you can
regenerate them at any time:

```bash
npm run icons
```

### Build and package

```bash
npm run build        # typecheck + bundle main, preload and renderer
npm test             # unit tests (Vitest)
npm run dist:win     # NSIS installer
npm run dist:mac     # DMG + zip
npm run dist:linux   # AppImage + deb
npx electron-builder --dir   # unpacked build in dist/, no installer
```

Packaging uses electron-builder (`electron-builder.yml`). The app icon lives at
`build/icon.png`; electron-builder converts it to `.icns`/`.ico`.

## Using Lumomamto

- **Big toggle** turns keep-awake on with your default duration, or releases
  everything if it is already on.
- **Timer chips** replace the current timer. Pressing `∞` while Proof-of-Work
  is enabled is refused, because an infinite timer defeats the point.
- **Quick mode buttons** toggle Meeting Guardian, Download Buddy and Compile
  Keeper without opening Settings.
- **Why panel** shows the decision the rule engine made, including a paused
  state and the reason for it.
- **Tray icon**: green = manual or presentation, amber = smart detectors,
  grey = released. The tooltip and menu show the remaining time.
- **Global hotkeys**: `Ctrl/Cmd+Shift+K` toggles keep-awake,
  `Ctrl/Cmd+Shift+P` toggles Presentation Mode. Both are editable in Settings.
- **Quit** is in the tray menu, the main window footer, or the app menu. Closing
  the window only hides it. If the screen is awake and “confirm before quitting”
  is on, Lumomamto asks first.

<div align="center">

<img src="docs/screenshot-settings.png" width="720" alt="Lumomamto settings: General section with theme, launch at login, and notification options" />

</div>

Every detector has its own section in Settings, with live status next to the
switch so you can see what Lumomamto is looking at before you turn it on.

## How the decision works

Every second, and on every detector transition, the controller evaluates a pure
rule engine:

```
keep awake = manual OR presentation OR meeting OR download OR process OR schedule
force release = battery guard OR proof-of-work
awake = keep awake AND NOT force release
```

Both overrides win. The battery guard has priority in the explanation, and
Proof-of-Work is deliberately exempt during Presentation Mode (you are standing
in front of a projector, not touching the keyboard — that is still work).

The engine lives in `src/shared/ruleEngine.ts` and has no Electron or Node
imports, so the exact production logic is unit tested.

The power lock is separate from the decision: `PowerLockManager` keeps one
reference-counted OS lock keyed by owner (`engine`), engages on the 0 → 1
transition and releases on 1 → 0. Overlapping calls are serialised.

## Architecture

```
src/
├── shared/                  # Dependency-free logic shared by all processes
│   ├── types.ts             # Domain types + window.lumomamto contract
│   ├── ipc.ts               # Channel names (single source of truth)
│   ├── ruleEngine.ts        # The decision
│   ├── timer.ts             # Manual timer state machine
│   ├── schedule.ts          # Wall-clock rule evaluation
│   ├── batteryRules.ts      # Battery threshold rules
│   ├── downloads.ts         # Growth / settle tracker
│   ├── processMatch.ts      # Token-aware allow-list matcher
│   ├── stability.ts         # Debounce filter
│   └── format.ts            # Duration / byte formatting
├── main/
│   ├── index.ts             # App lifecycle, quit guard, crash handlers
│   ├── controller.ts        # Orchestration, polling, transitions
│   ├── windows.ts           # Main + settings BrowserWindows
│   ├── tray.ts              # Tray icon, tooltip, menu
│   ├── ipcHandlers.ts       # Validated IPC surface
│   ├── hotkeys.ts           # globalShortcut registration
│   ├── autostart.ts         # Login item / XDG autostart
│   ├── store.ts             # electron-store persistence
│   ├── team.ts              # LAN presence (UDP)
│   ├── presentation.ts      # Screensaver / DND extras
│   ├── core/PowerLockManager.ts
│   ├── power/               # Per-OS backends
│   └── detectors/           # Thin polling wrappers
├── preload/index.ts         # contextBridge → window.lumomamto
└── renderer/
    ├── index.html           # Main window
    ├── settings.html        # Settings window
    └── src/                 # React UI, components, hooks, styles
```

### Security posture

- `nodeIntegration: false`, `contextIsolation: true`.
- The renderer only sees the typed `window.lumomamto` API; no `ipcRenderer`, no
  Node globals, no filesystem access.
- Every IPC handler validates its arguments and errors are re-thrown as friendly
  messages.
- A strict Content-Security-Policy allows only same-origin assets (Vite’s dev
  websocket is the only dev exception).
- External navigation and `window.open` are denied; only `https://` links are
  handed to the OS browser.
- Nothing is fetched from the network. The only socket is the optional Team
  Awake UDP broadcast.

## What happens on quit, crash or suspend

Lumomamto takes crash safety seriously — a keep-awake utility that strands a display
awake is worse than no utility.

| Situation | Behaviour |
| --- | --- |
| Normal quit | Quit guard → detectors stopped → presentation restored → lock released with a 1.5 s timeout → synchronous kill |
| `SIGINT` / `SIGTERM` | Synchronous lock kill, immediate exit |
| Uncaught exception | Synchronous lock kill, exit code 1 |
| Renderer crash | Main process continues; the lock is unaffected and the window can be reopened |
| OS suspend | Lock released; on resume, schedule and battery are refreshed and the decision is recomputed |
| Hard kill (SIGKILL) | Backend watchdog notices Lumomamto’s PID is gone: `caffeinate -w`, the Windows PowerShell loop, and the Linux `systemd-inhibit` watcher all exit on their own |

If the native backend cannot start (locked-down PowerShell, missing logind,
no X11), Lumomamto falls back to Electron’s `powerSaveBlocker` and marks the mode as
degraded in diagnostics.

## Tests

```bash
npm test
```

The suite covers the rule engine (including override precedence), schedule
windows and midnight spanning, timer restore/expiry, download growth and settle
behaviour, battery thresholds, process matching false positives, the stability
filter and the reference-counted lock manager.

## Configuration

Settings are stored with `electron-store` in the OS user-data directory:

- macOS: `~/Library/Application Support/Lumomamto/lumomamto.json`
- Windows: `%APPDATA%\Lumomamto\lumomamto.json`
- Linux: `~/.config/Lumomamto/lumomamto.json`

Logs rotate at 1 MB next to the settings file (`lumomamto.log`). “Copy diagnostics”
in About produces a redacted snapshot of status, detector states, lock backend
and settings.

## Privacy

Lumomamto is built to be boring about data:

- **No telemetry, no analytics, no crash reporting.** Nothing is transmitted.
- **No update checker.** Lumomamto never contacts a server, including this one.
- **No accounts.** There is nothing to sign in to.
- **Local files only.** Settings and a rotating local log live in the OS
  user-data folder. “Copy diagnostics” is a manual, redacted clipboard action.
- **Team Awake is opt-in and LAN-only.** It broadcasts a small UDP presence
  packet while the screen is pinned awake, includes a display name only if you
  enable sharing, stores no peer history, and never touches the internet.

The complete list of outbound operations in the codebase is the optional Team
Awake socket in `src/main/team.ts`.

## Platform notes

See [PLATFORM_NOTES.md](./PLATFORM_NOTES.md) for the per-OS power APIs,
screensaver and Do Not Disturb limitations, Linux desktop differences, and
optional shell integration for the Compile Keeper.

## Contributing

Contributions are welcome. Start with [CONTRIBUTING.md](./CONTRIBUTING.md), and
note the [code of conduct](./CODE_OF_CONDUCT.md). Security-sensitive reports
should use [private advisories](./SECURITY.md); release history lives in
[CHANGELOG.md](./CHANGELOG.md).

## License

MIT © 2026 Ajay Krishna. See [LICENSE](./LICENSE).
