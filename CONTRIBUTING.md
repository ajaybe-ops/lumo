# Contributing to Lumomamto

Thanks for taking the time to contribute. Lumomamto is a small, offline desktop
utility; the bar for new code is “does this make the screen behave more
correctly without adding a failure mode?”

## Ground rules

1. **Stay offline.** No HTTP clients, telemetry, update checkers, analytics or
   accounts. The only socket allowed is the opt-in Team Awake UDP broadcast.
2. **One OS lock.** Never call a platform power API outside
   `src/main/power/`. Everything else reasons about state; `PowerLockManager`
   owns the actual lock.
3. **Explain every decision.** If a detector can hold or release the lock, the
   **Why am I awake?** panel must be able to say why.
4. **Pure logic in `src/shared`.** Rule engines, timers, schedule maths and
   matchers must have no Electron or Node imports so they stay unit testable.
5. **No new dependencies without a good reason.** The runtime dependency list
   is deliberately tiny (`electron-store`, `react`, `react-dom`).

## Getting started

```bash
git clone https://github.com/ajaybe-ops/lumomamto.git
cd lumomamto
npm install
npm run dev
```

If npm blocks dependency install scripts and the Electron binary is missing:

```bash
npm approve-scripts electron   # or: npm rebuild electron
```

### Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server + Electron with HMR |
| `npm run typecheck` | Strict TypeScript for main, preload and renderer |
| `npm test` | Vitest unit suites |
| `npm run test:watch` | Watch mode |
| `npm run build` | Typecheck + production bundles in `out/` |
| `npm run icons` | Regenerate PNG icons from `scripts/gen-icons.mjs` |
| `npx electron-builder --dir` | Unpacked app in `dist/` without an installer |

## Project layout

```
src/shared/     pure logic + IPC contract + domain types
src/main/       lifecycle, controller, detectors, power backends, tray
src/preload/    the only contextBridge surface
src/renderer/   React UI for the main and settings windows
tests/          Vitest suites for everything in src/shared
```

Keep the layering intact: renderer → `window.lumomamto` → IPC → controller →
detectors/power. No renderer code may import from `src/main`.

## Coding style

- Strict TypeScript. No `any`, no unchecked casts; prefer narrow types and
  `unknown` at boundaries.
- Validate every IPC payload in `src/main/ipcHandlers.ts`.
- Keep files focused. A detector is a thin polling wrapper around a pure
  helper; the helper is what gets tested.
- Comments explain *why*, not *what*. The non-obvious platform details belong
  in `PLATFORM_NOTES.md`.
- Tailwind utility classes only; use the theme tokens in `tailwind.config.js`,
  not arbitrary colour values.
- Match the existing naming and formatting. There is no formatter step, so keep
  the diff clean.

## Tests

Any change to logic in `src/shared` needs a test. A bug fix should add the test
that would have caught it. Detector wrappers are excluded from coverage on
purpose; their pure parts are not.

```bash
npm test
```

## Commits and pull requests

- Small, focused commits with an imperative subject:
  `fix(windows): keep the power helper alive while the display is locked`.
- One behaviour change per PR where possible.
- Fill in the PR template, including the manual test you ran and on which OS.
- UI changes need a screenshot or a short recording.
- macOS and Linux behaviour cannot always be exercised locally. Say what you
  verified and what you reasoned about instead — honesty beats a green check.

## Releases

Maintainers tag `vX.Y.Z` on `main`. The **Release** workflow builds installers
on macOS, Windows and Linux and attaches them to the GitHub Release. Update
`CHANGELOG.md` before tagging.
