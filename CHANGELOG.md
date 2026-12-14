# Changelog

All notable changes to Lumomamto are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] — 2026-12-14

Lumo is now **Lumomamto**. Same app, same privacy, a new name, a new home and
a proper landing page.

### Changed

- Renamed the product, window titles, tray tooltip, notifications, diagnostics
  and every settings label to Lumomamto.
- New bundle identifier (`app.lumomamto.keepawake`) and artifact names, so
  builds are now `Lumomamto-Setup-*.exe`, `Lumomamto-*.dmg` and so on.
- The configuration folder moves to `%APPDATA%\Lumomamto` (macOS:
  `~/Library/Application Support/Lumomamto`, Linux:
  `~/.config/Lumomamto`). Existing 1.0.0 settings are not migrated.
- The repository, badges, issue templates and release links moved to
  `github.com/ajaybe-ops/lumomamto` (GitHub redirects the old URLs).

### Added

- A landing site in `site/` with the product tour, live download detection and
  the privacy story, live at [lumomamto.vercel.app](https://lumomamto.vercel.app).

## [1.0.0] — 2026-12-12

First release. Lumomamto keeps the screen awake only while something actually needs
it, and explains every decision.

### Added

- **Manual timer** — 15 min, 30 min, 1 h, 2 h and until turned off, restored
  across restarts (finite timers expire while the app is closed).
- **Meeting Guardian** — conferencing processes plus best-effort camera and
  browser-microphone signals.
- **Download Buddy** — folder scanning with growth and settle windows, size
  threshold, and graceful handling of partial downloads.
- **Compile Keeper** — token-aware allow-list for builds, renders, syncs and
  long-running containers, with Docker/Podman subcommand filtering.
- **Awake Schedule** — local weekday windows, including rules that span
  midnight, evaluated against the wall clock.
- **Battery guard** — forced release below a configurable threshold; AC power
  always wins.
- **Proof-of-Work** — releases on OS idle time, with overrides for real work
  and an exemption for Presentation Mode.
- **Presentation Mode** — screensaver suppression and optional Do Not Disturb
  where a safe public OS mechanism exists, restored on exit.
- **Team Awake** — opt-in, LAN-only UDP presence, off by default.
- **Why am I awake?** — plain-English explanation of every active reason,
  every detector and every forced release.
- Reference-counted `PowerLockManager` with `caffeinate` (macOS),
  `SetThreadExecutionState` via a watchdog PowerShell helper (Windows), and
  `systemd-inhibit` with an `xset` fallback (Linux).
- Tray with colour states and countdown tooltip, editable global hotkeys, quit
  guard, crash/signal cleanup, suspend/resume handling.
- Settings window with eight sections, light/dark/system themes, reduced
  motion, keyboard-accessible controls, and a redacted diagnostics dump.
- 84 unit tests covering the rule engine, schedules, timers, downloads,
  batteries, process matching, debouncing and the lock manager.
- Electron-builder packaging for DMG/zip, NSIS (x64 + arm64), AppImage and deb.

### Security

- `contextIsolation: true`, `nodeIntegration: false`, typed preload bridge, and
  argument validation on every IPC channel.
- Strict Content-Security-Policy; remote navigation is denied, external links
  are restricted to `https:` and opened in the OS browser.
- No network access of any kind except the optional Team Awake UDP broadcast.

[1.0.0]: https://github.com/ajaybe-ops/lumomamto/releases/tag/v1.0.0
