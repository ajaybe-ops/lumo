# Platform notes

Lumomamto uses the smallest OS surface that reliably prevents display sleep, then
adds features only where a safe public API exists. This file records exactly
what each platform does, what it cannot do, and how to verify it.

## macOS

### Power lock

`/usr/bin/caffeinate -d -i -w <lumomamto-pid>`

| Flag | Meaning |
| --- | --- |
| `-d` | Prevent the display from sleeping |
| `-i` | Prevent the system from idle-sleeping |
| `-w <pid>` | Exit when the given PID disappears |

`-w` is the crash-safety net. If Lumomamto is killed with `SIGKILL`, caffeinate sees
the parent disappear and exits, so the Mac cannot be left permanently awake by a
zombie helper.

Verify while engaged:

```bash
pmset -g assertions | grep -i caffeinate
```

### Screensaver (Presentation Mode)

Writes `idleTime` in `com.apple.screensaver`:

```bash
defaults -currentHost read  com.apple.screensaver idleTime   # saved
defaults -currentHost write com.apple.screensaver idleTime -int 0
```

The previous value is restored when Presentation Mode ends. If the read fails,
Lumomamto restores the common default of 600 seconds. If macOS denies the write, the
UI reports a limitation instead of silently pretending.

### Do Not Disturb

macOS has no scriptable Focus API. Lumomamto uses two Shortcuts:

1. Open **Shortcuts** → create **Lumomamto Presentation On** with a *Set Focus* action
   that turns on Do Not Disturb (or a custom Focus).
2. Create **Lumomamto Presentation Off** with a *Set Focus* action that turns it off.
3. Enable “Do Not Disturb” in Lumomamto → Presentation Mode.

Lumomamto runs `shortcuts run "Lumomamto Presentation On"` on start and the matching
`…Off` on stop. If the shortcuts do not exist, Lumomamto reports it once and keeps
working; it never edits Focus databases directly.

### Launch at login

Uses Electron’s `app.setLoginItemSettings`, which requires a packaged build.
In development the preference is stored but no login item is created.

### Entitlements

`build/entitlements.mac.plist` enables the hardened runtime exceptions needed by
Electron. If you notarize, signing and notarization happen in your CI with your
Apple credentials; no credentials belong in this repository.

---

## Windows

### Power lock

A hidden PowerShell process calls:

```csharp
SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED)
```

`SetThreadExecutionState` is per-thread: the flag disappears when the calling
thread exits. A one-shot call from Lumomamto would therefore do nothing. Lumomamto keeps a
long-lived, windowless PowerShell process that asserts the flag every 5 seconds
and polls Lumomamto’s PID; if Lumomamto dies, the script exits and Windows clears the
request automatically.

The PowerShell script is passed as base64 (`-EncodedCommand`), is not written to
disk, and does not execute user input. Lumomamto only treats the native lock as
engaged after the helper confirms the request on stdout; if `Add-Type` is blocked
or the process exits during startup, Lumomamto immediately falls back instead of
reporting a lock it does not hold.

Verify while engaged:

```powershell
powercfg /requests
```

You should see a `SYSTEM` / `DISPLAY` request owned by PowerShell. Some
third-party “power plan” tools also show requests; the important thing is that
the request disappears when Lumomamto releases.

**Locked-down environments:** if AppLocker or PowerShell execution policy blocks
`Add-Type`, Lumomamto detects the early exit, falls back to Electron’s
`powerSaveBlocker`, and reports a degraded mode. The same happens on Windows
Server Core without PowerShell.

### Screensaver (Presentation Mode)

Calls `SystemParametersInfo(SPI_SETSCREENSAVEACTIVE, …)` through PowerShell to
turn the screensaver off, then back on at the end. This is the documented Win32
API; Lumomamto does not modify the registry.

### Do Not Disturb

Windows has **no public API** for Focus Assist / Do Not Disturb. Lumomamto tells you
so in Settings rather than changing notification state behind your back. Use the
Action Center toggle manually if you need silence during a demo.

### Launch at login

Electron login item, applied only in packaged builds. The NSIS installer is
per-user by default (`perMachine: false`) and allows choosing the install
directory.

---

## Linux

Lumomamto targets modern desktops on both X11 and Wayland. There is no single
portable “keep awake” API, so the backend tries options in order.

### Power lock

1. **systemd-logind** (preferred):

   ```bash
   systemd-inhibit \
     --what=idle:sleep \
     --who=Lumomamto \
     --why="Smart keep-awake" \
     --mode=block \
     sh -c 'while kill -0 <lumomamto-pid> 2>/dev/null; do sleep 5; done'
   ```

   The inhibitor lock is held for the lifetime of the `sh` watcher. Because the
   watcher polls Lumomamto’s PID, the lock disappears even after a hard crash.

2. **X11 fallback**:

   ```bash
   xset s off -dpms
   ```

   This disables blanking and DPMS. It **replaces your current X11 settings**;
   on release Lumomamto restores the common default (`xset s on +dpms`). If you rely
   on custom `xset` values, prefer a logind-equipped desktop or restore them
   manually.

Verify while engaged:

```bash
systemd-inhibit --list | grep -i lumomamto
```

Notes:

- `--what=idle:sleep` covers idle and suspend. Lumomamto deliberately does not block
  `handle-lid-switch`: closing the lid should still suspend.
- Wayland compositors vary; most honor logind inhibitors. If your compositor
  does not, the UI shows the lock as degraded (Electron `powerSaveBlocker`).
- On machines without logind (some minimal window managers, containers), the
  `xset` fallback needs `DISPLAY` to be set. Without either, Lumomamto reports that
  no usable power API exists.

### Screensaver

No separate action: the `idle` inhibitor covers the screensaver on compliant
desktops. Presentation Mode relies on the same lock.

### Do Not Disturb

Uses GNOME’s documented setting:

```bash
gsettings set org.gnome.desktop.notifications show-banners false
gsettings set org.gnome.desktop.notifications show-banners true   # on stop
```

KDE, XFCE and others do not share this key. Lumomamto reports the limitation instead
of guessing. Nothing is changed if `gsettings` fails.

### Launch at login

Writes a standard XDG autostart entry:

```
~/.config/autostart/lumomamto.desktop
```

It is removed when the setting is turned off. Unlike macOS/Windows, this also
works from an unpackaged build because it can point at the local executable.

---

## Detector specifics and limits

### Meeting Guardian

Signals are OR’ed:

1. A configured process is running (`zoom`, `msteams`, `webex`, …).
2. The camera is in use (best effort).
3. The microphone is in use **and** a browser is running (covers Google Meet
   and Teams web).

| Platform | Camera / microphone probe |
| --- | --- |
| macOS | `lsof` on CoreAudio / AppleCamera devices; may need Full Disk Access for some apps |
| Windows | Registry `CapabilityAccessManager` consent store (privacy indicator) |
| Linux | `/proc` file descriptors for `/dev/snd` / `/dev/video*`; PipeWire may hide some clients |

Probes are best effort. If one is unavailable, the detector falls back to
process matching and shows a note in Settings. Lumomamto never records audio or
video and never asks for microphone permission itself. Browsers that release the
device between calls can cause a 1–2 poll delay (≈5–10 s) before release,
because samples are debounced.

### Download Buddy

- Polls every 4 seconds (no `fs.watch`: unreliable on network shares, not
  recursive on Linux).
- Only files at least `minSizeMB` count.
- A file is “growing” when its mtime is inside the growth window (default 8 s).
- After growth stops, the lock is held for `settleSec` (default 20 s) to avoid a
  jumpy release.
- Scans up to 2 directory levels and 600 files per root; skips dotfiles,
  `node_modules` and `.git`.
- Partial files (`.crdownload`, `.part`, `.tmp`) are handled like any other file.
- Only `stat` metadata is read. Files are never opened.

### Compile Keeper

Matches the allow-list against process **names and command lines**, with
boundaries, so `make` does not match `makefile-helper`. Multi-word entries
(`go build`, `python -m build`) match as substrings.

Docker and Podman need special handling: the desktop daemon
(`com.docker.backend`, `Docker Desktop`) runs all day and must not count as a
build. Lumomamto only matches long-running subcommands:
`run build compose pull push exec cp save load import export commit create start
logs up`.

Detected tools include npm/npx/pnpm/yarn, cargo/rustc, make/cmake/ninja,
gradle/mvn, docker/podman, ffmpeg/yt-dlp, rsync/scp, pip/poetry, go build/test,
tsc, Vite/webpack and `lumomamto-hold`.

**Optional wrapper for arbitrary jobs.** If you have a long job whose process
name is not in the list, add it in Settings. If you would rather not expose a
generic name, use a tiny wrapper named `lumomamto-hold` (already in the default
allow-list) and launch jobs through it:

```js
#!/usr/bin/env node
// lumomamto-hold — keeps Lumomamto awake for any command.
const { spawn } = require('node:child_process');
const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('usage: lumomamto-hold <command> [args...]');
  process.exit(2);
}
const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
```

Make it executable and put it on `PATH` (`chmod +x lumomamto-hold`). Lumomamto sees the
wrapper process for as long as the job runs. This is a convenience, not a
requirement.

### Awake Schedule

Evaluated every 10 seconds against the **local wall clock** — no cron, no
daemon, no network time. Rules are persisted with settings.

- `start === end` means the whole selected day.
- A window with `end < start` spans midnight and belongs to its **start** day:
  `Mon 22:00–02:00` covers Tuesday 01:00, but not Monday 01:00.
- Windows that cross a DST boundary use wall-clock minutes, so the real duration
  can be one hour longer or shorter. That is intentional: “09:00” should mean
  09:00 on the wall, not “09:00 plus an offset”.

### Battery guard

Reads the battery with native tools:

| Platform | Source |
| --- | --- |
| macOS | `pmset -g batt` |
| Windows | `Get-CimInstance Win32_Battery` |
| Linux | `/sys/class/power_supply/BAT*` |

AC power always wins: no forced release while charging, even below the
threshold. A warning toast appears a few percent above the threshold. When the
guard releases the lock, Lumomamto remembers that something was active; plugging back
in lets the normal decision resume without re-toggling anything.

Desktops without a battery report `unavailable`; the guard never blocks
keep-awake in that case.

### Proof-of-Work

Uses `powerMonitor.getSystemIdleTime()`, the OS’s own keyboard/mouse idle clock,
not an internal timer. Default threshold: 5 minutes (configurable 1–120).

- A running build or download can override the idle rule (on by default) because
  compiling is still work even when you are not typing.
- Presentation Mode is exempt: standing at a projector without input is normal.
- Infinite timers are disabled while Proof-of-Work is on, so a “forever” toggle
  cannot defeat the feature.
- If the platform cannot report idle time, the rule stays disarmed rather than
  guessing.

### Team Awake

- UDP broadcast to `255.255.255.255` on port `41234` (configurable).
- Packets are only sent **while the screen is pinned awake**; a final “inactive”
  packet is sent on release and on shutdown.
- A display name is included only when you enable sharing; otherwise peers see
  an anonymous id.
- Peers expire after 20 seconds without a packet.
- No persistence, no server, no internet, no peer history.
- Networks that block broadcast, or machines with no NIC, report an error state;
  nothing else in Lumomamto is affected.

---

## Verifying release behaviour

Quick manual checks:

1. Turn Lumomamto on.
2. Confirm the OS reports a power request (commands above).
3. Quit from the tray.
4. Re-run the OS check — the request must be gone.

Repeat with `kill -9 <pid>` (macOS/Linux) or Task Manager “End task” (Windows).
The backend watchdog should clear the request within a few seconds even though
Lumomamto had no chance to clean up.

## Known limitations

- **Windows** requires PowerShell for the power API and screensaver control.
  Locked-down machines fall back to a degraded Electron blocker.
- **Linux** X11 fallback overwrites the user’s `xset` settings on release.
- **Linux** Do Not Disturb is GNOME-only.
- **macOS** Do Not Disturb requires the two user-created Shortcuts.
- **Camera/microphone** detection is best effort and differs per app; process
  matching is the reliable fallback.
- **Downloads** written by a process that preserves the original mtime (some
  archive tools) will not look like they are growing.
- **Schedule** rules use wall-clock time, so DST transitions do not preserve
  elapsed duration.
