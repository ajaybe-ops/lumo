# Security policy

## Supported versions

Only the latest release receives security fixes.

| Version | Supported |
| --- | --- |
| 1.x | Yes |
| < 1.0 | No |

## Reporting a vulnerability

Please **do not** open a public issue for anything security-sensitive. Use
GitHub's private reporting flow:

<https://github.com/ajaybe-ops/lumomamto/security/advisories/new>

Include the affected version, OS, reproduction steps, and the impact you
believe it has. You can expect an acknowledgement within a few days. Once a fix
is ready, a patched release is published and the advisory is disclosed with
credit unless you prefer to stay anonymous.

## Scope

Lumomamto is a local desktop utility. The relevant attack surface is small but real:

- **Renderer isolation.** The renderer runs with `nodeIntegration: false` and
  `contextIsolation: true`, and only sees the typed `window.lumomamto` bridge. A
  renderer escape, or an IPC handler that trusts unvalidated input, is in scope.
- **IPC validation.** Every channel in `src/main/ipcHandlers.ts` must validate
  its arguments. A channel that allows arbitrary paths, commands or settings
  writes is in scope.
- **Command execution.** Detectors shell out to fixed binaries (`caffeinate`,
  `powershell.exe`, `systemd-inhibit`, `pmset`, `gsettings`, …). User-controlled
  data reaching an argument list without validation is in scope.
- **Settings and persistence.** `electron-store` data is untrusted input:
  corruption must degrade safely, never escalate.
- **Navigation.** Remote content must never load inside a Lumomamto window, and
  external links must be handed to the OS browser as `https:` only.

## Out of scope

- Lumomamto being unable to prevent sleep because of OS policy, group policy,
  missing logind, Wayland compositor behaviour, or locked-down PowerShell. This
  is documented in [PLATFORM_NOTES.md](../PLATFORM_NOTES.md).
- The optional **Team Awake** LAN broadcast. It is opt-in, sends presence
  packets only while the screen is pinned awake, and is not authenticated; use
  it only on networks you trust. Spoofed packets on a hostile LAN are not a
  vulnerability in Lumomamto.
- Builds you compiled or modified yourself, or installers obtained from
  anywhere other than this repository's Releases page.
- Missing code signing / notarization on community builds (see the release
  notes for the signing status of each artefact).

## Privacy

Lumomamto makes no network requests, contains no analytics, and stores nothing
outside the OS user-data directory. If you believe a build violates that
promise, treat it as a security report.
