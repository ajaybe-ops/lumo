# Lumomamto design system

**Calm Power** — the interface should feel like a well-made instrument: quiet at rest,
obvious in motion, and never louder than the job it is doing. This document is the source
of truth for colour, type, spacing, motion, and component behaviour.

Reference points: Linear (density and focus), Raycast (command surface and keycaps),
Arc (soft geometry and light). Anti-goals: default Electron chrome, glassmorphism for its
own sake, neon "gamer" glow, decorative gradients behind text.

---

## 1. Principles

1. **One decision per screen.** The main window answers "is my screen awake, and why?" and
   nothing else. Everything secondary moves to the palette or settings.
2. **The hero is the state.** The toggle disc is not a button with a label; it *is* the
   status. Colour, ring motion, and the countdown all change together.
3. **Quiet defaults, sharp edges.** Surfaces are near-black, borders are hairlines, and
   type does the hierarchy work. Colour appears only where it carries meaning.
4. **Motion explains, never entertains.** Every animation is 120–600 ms, answers a state
   change, and disappears under `prefers-reduced-motion`.
5. **Offline is a feature.** No accounts, no telemetry, no cloud sync. The UI says so once,
   calmly, in the footer.

---

## 2. Colour

All colour is authored in **OKLCH** so lightness steps are perceptually even across hues.
Tokens store raw components (`L C H`) and Tailwind composes
`oklch(var(--token) / <alpha>)`, which keeps alpha handling consistent.

Dark is the canonical theme; light is a full peer, not an afterthought.

### Surfaces and text

| Token | Dark (OKLCH) | ≈ Hex | Light (OKLCH) | ≈ Hex |
| --- | --- | --- | --- | --- |
| `--bg-void` | `0.135 0.018 265` | `#050810` | `0.985 0.004 265` | `#f9fafd` |
| `--bg-surface` | `0.175 0.024 265` | `#0b101b` | `1 0 0` | `#ffffff` |
| `--bg-elevated` | `0.215 0.03 265` | `#131927` | `0.965 0.006 265` | `#f1f3f8` |
| `--bg-inset` | `0.155 0.02 265` | `#080c15` | `0.955 0.008 265` | `#edf0f6` |
| `--border-subtle` | `0.32 0.03 265` | `#2b3342` | `0.86 0.012 265` | `#cdd1d9` |
| `--text-primary` | `0.97 0.008 265` | `#f2f5fb` | `0.2 0.02 265` | `#12161f` |
| `--text-secondary` | `0.78 0.018 265` | `#b2b7c3` | `0.43 0.02 265` | `#4a505b` |
| `--text-tertiary` | `0.655 0.02 265` | `#8b919d` | `0.52 0.02 265` | `#636975` |

### Aurora accent

The signature is a three-stop aurora. It is used for the hero, the primary button, the
palette selection bar, and a single 1px gradient rule — never as a background behind body
copy.

| Token | Dark | ≈ Hex | Light | ≈ Hex |
| --- | --- | --- | --- | --- |
| `--aurora-1` (mint) | `0.72 0.19 165` | `#00c886` | `0.58 0.15 170` | `#00956c` |
| `--aurora-2` (azure) | `0.7 0.2 220` | `#00b6f3` | `0.56 0.16 225` | `#0084ba` |
| `--aurora-3` (violet) | `0.68 0.22 285` | `#907bff` | `0.595 0.19 288` | `#7d64e7` |

Rules:

- Text on the aurora uses `--text-on-accent` (near-black ink), never white. Verified at
  4.70:1 or better against every aurora stop.
- Aurora at less than 15% alpha may be used as a tint; above that it must be a shape.
- The hero gradient always keeps violet at the lower-right, so the disc reads as a sphere
  lit from the top-left rather than a flat swatch.

### Semantic states

| Token | Dark | Light | Used for |
| --- | --- | --- | --- |
| `--state-awake` | mint | deep mint | "Keeping awake", primary buttons |
| `--state-idle` | `0.62 0.02 265` | `0.5 0.02 265` | resting dot, disabled controls |
| `--state-warning` | `0.82 0.15 78` `#f9b73f` | `0.52 0.13 70` `#975800` | safety release, battery guard |
| `--state-danger` | `0.7 0.19 25` `#ff645f` | `0.5 0.18 25` `#b32228` | errors, destructive hover |
| `--state-info` | `0.75 0.14 235` | `0.48 0.14 240` | neutral hints |

### Detector accents

Each detector owns a hue so a reason chip is identifiable before it is read:
meeting (mint), download (azure), compile (violet), presentation (amber), battery (amber),
proof-of-work (blue), schedule (pink `320`), team (cyan `190`). Light-theme variants are
darkened to keep 4.4:1+ on `bg-surface`.

### Contrast

`scripts/check-contrast.ts` parses `tokens.css` and asserts WCAG AA (4.5:1 body, 3:1
non-text) for text and detector pairs across `dark`, `light`, `dark + .hc`, and
`light + .hc`. It is part of the release checklist; a failing pair exits non-zero.

```bash
node scripts/check-contrast.ts
```

---

## 3. Typography

- **UI:** Inter (variable), self-hosted in `src/renderer/src/assets/fonts/inter.woff2`.
  `font-feature-settings: 'cv02','cv03','cv04','cv11'` for the humanist lowercase `a`,
  open `6`/`9`, and single-storey alternates.
- **Numbers:** JetBrains Mono with tabular figures for the countdown, timer chips, version,
  and keycaps. Mono only where alignment or mechanical tone matters.

| Role | Size / line | Weight | Notes |
| --- | --- | --- | --- |
| Countdown | 30–34px / 1 | 500 mono | tabular, letter-spacing `-0.02em` |
| Hero status | 15px / 1.25 | 600 | sentence case |
| Section title | 17px / 1.3 | 600 | settings header |
| Row label | 12.5–13px / 1.4 | 500 | settings rows |
| Body | 12.5px / 1.55 | 400 | `--text-secondary` |
| Meta | 11.5px / 1.5 | 400 | supporting line |
| Eyebrow | 9.5–10px / 1.2 | 600 | uppercase, `0.14em` tracking |

Uppercase is reserved for eyebrows (`WHY YOU ARE AWAKE`, `SMART MODES`) and the command
palette group labels. Never uppercase a sentence.

---

## 4. Layout and spacing

- 4px base grid; the common steps used in the app are 2, 4, 6, 8, 10, 12, 16, 20, 24.
- **Main window:** 420×560 default, resizable 380–520 wide × 480–760 tall. Frameless on
  Windows/Linux with an in-app 40px title bar; macOS keeps the native traffic lights with
  `hiddenInset` and a 78px left inset.
- **Settings:** 720×640, minimum 620×520, two panes — a 204px sidebar and a scrolling
  content column capped at ~660px for a comfortable measure.
- Radii: `8px` controls, `12px` rows/cards, `16px` panels, `20px` palette, `24px` hero
  container, `999px` pills.
- Elevation is three steps (`--shadow-sm/md/lg`) plus `--shadow-glow-aurora`. On dark,
  elevation is a *lighter surface plus a 1px inner highlight*, not a black drop shadow.

---

## 5. Components

### Hero toggle (`KeepAwakeToggle`)

- 168px disc inside a 1px conic ring; inner body inset 8px.
- **Resting:** inset surface, hairline border, faint "Screen can sleep", static.
- **Awake:** aurora gradient (mint → azure → violet), glow, slowly rotating conic ring
  (18s), countdown in mono, `TAP TO RELEASE`.
- **Paused:** warning tint, static ring, "Paused by safety" reason.
- Activation uses `--ease-spring` at 420ms; release uses `--ease-out-expo` at 320ms.
- The disc is a `<button>` with `aria-pressed`; the countdown is mirrored in an `sr-only`
  live region that updates once per minute, not once per second.

### Awake reasons (`AwakeReasons`)

- Header row: `WHY YOU ARE AWAKE` + signal count.
- Chips list at most **two** reasons; overflow collapses to `+N more active signals` so the
  560px window never scrolls.
- Left 2.5px bar carries the detector hue; live reasons get a slow shimmer.
- Forced release renders a warning chip *above* the list and suppresses the empty state.

### Timer picker

Five pill chips (`15m`, `30m`, `1h`, `2h`, `∞`). Active chip = mint text/border on a soft
mint fill. `∞` is disabled while Proof-of-Work is on, with the reason in the supporting line.

### Mode chips

Four equal chips in one row — Meetings, Downloads, Builds, Present. Each toggles a detector
(or presentation mode) in place; a live detector shows a coloured dot, an enabled-but-quiet
one stays neutral. Labels shorten (`Present` / `Presenting`) rather than wrapping.

### Command palette (`⌘K` / `Ctrl K`)

- Top-anchored panel, 560px max, 20px radius, aurora hairline across the top edge.
- Grouped rows (Keep awake, Timers, Smart modes, App) with a 24px icon tile and a hint line.
- Fuzzy substring match over label + group + keywords; `↑/↓` wrap, `Enter` runs, `Esc`
  closes, clicking the scrim closes.
- Footer documents the keys and repeats "Local only" — the palette never implies network
  behaviour.
- List is masked at the bottom edge so clipped rows fade instead of being cut mid-glyph.

### Toasts

Bottom-anchored stack, 200ms `toast-in`, per-kind hairline and icon tint, manual dismiss.
Errors additionally shake by 2px (`shake-x`) once. Native OS notifications mirror the same
titles and bodies via Electron `Notification`.

### Settings shell

- Title bar shows `lumomamto. / settings`; Esc closes the window.
- Sidebar groups: General, Timers & hotkeys, Smart modes, Automation, About & privacy.
- Active item = soft mint fill + mint dot; hover = surface lift only.
- Header carries the section title, one-line description, a live screen-awake indicator, and
  a single **Done** action.

### Schedule painter

- 24×7 heat-grid: rows are hours `00–23`, columns are days `S–S`.
- Drag paints awake hours; clicking a painted cell clears it; a second pass marks
  "paused/exception" cells (dashed).
- The matrix is derived from schedule rules and merged back by time range, so painting
  never destroys rule labels or unrelated rules.
- Decorative cells are `aria-hidden`; the authoritative editor remains the rule list, so the
  painter never becomes the only way to edit a schedule.

### Switches and rows

- Track 36×20 (compact 28×16), knob inset 2px with a hairline ring; 200ms spring travel.
- Rows use a 1px separator only between siblings, never a border on every card.
- Numeric fields commit on blur/Enter and show inline validation under the field.

---

## 6. Motion

| Token | Value | Use |
| --- | --- | --- |
| `--dur-instant` | 120ms | hover colour, icon tint |
| `--dur-fast` | 200ms | toggles, toast in, chip press |
| `--dur-base` | 320ms | palette in, panel transitions |
| `--dur-slow` | 600ms | hero colour settle |

- Easings: `--ease-out-expo` for entrances/settles, `--ease-spring` for anything the user
  physically "pushed" (hero toggle, switch knob, palette entrance).
- Loops: ring rotation 18s linear, breathing glow 4s, live dot pulse 2.6s, shimmer 3.4s.
  No parallax, no scroll-linked animation, no bounce on text.
- `prefers-reduced-motion: reduce` and the in-app "Reduce motion" setting both disable
  loops and collapse durations to 1ms while keeping state changes instantaneous and visible.

---

## 7. Accessibility

- Focus: 2px aurora ring, 2px offset, 8px radius; visible on every interactive element and
  never removed by the palette or title bar.
- Targets: ≥40px for primary controls (icon buttons are 40×40; title bar controls 32×28 are
  treated as OS chrome and paired with 40px hit padding in the title bar).
- Keyboard: `Tab` order follows reading order; `⌘K`/`Ctrl K` opens the palette; `Esc` closes
  palette, settings, and the schedule editor; arrow keys move inside the palette and the
  painter's rule list.
- Live status: `aria-live="polite"` on the hero status and the reasons list; the countdown is
  announced at coarse granularity to avoid screen-reader chatter.
- Semantics: toggle = `aria-pressed`, mode chips = `aria-pressed`, palette =
  `role="combobox"` + `role="listbox"` with `aria-activedescendant`, toasts = `role="status"`.
- High contrast: the `.hc` class raises border/text levels; verified in both themes.
- Reduced motion and high contrast are independent toggles — a user may want either alone.

---

## 8. Iconography and app artwork

- Icon set is hand-drawn 24px stroke SVG (`Icon.tsx`), 1.6px stroke, round caps, no fills.
- App icon: rounded-square plate with the Deep Aurora gradient and an ink crescent — the
  screen at rest, held by something alive.
- Tray icons are the crescent alone, coloured by state: **mint** = manual/presentation lock,
  **azure** = smart auto lock, **amber** = paused by a safety release, **grey** = off.
- Generated with zero dependencies: `npm run icons` (4×4 supersampled, deterministic).

---

## 9. Voice

- Short, declarative, second person. "Awake for 28:54 more." "Nothing is holding the screen."
- Explain the *why*: a detector says what it noticed, not just "active".
- Never blame the user. Errors state what failed and what still works.
- No exclamation marks, no emoji in product copy, no "Oops".

---

## 10. Release checklist

```bash
npm run build                 # typecheck (node + web) + electron-vite build
node scripts/check-contrast.ts
npm test                      # 84 unit tests
npm run screenshots           # docs/screenshot-main.png, docs/screenshot-settings.png, site asset
npm run og                    # site/assets/og.png at 1200×630
npm run icons                 # build + resources artwork
```

Manual pass:

- [ ] Main window at 380×480, 420×560, and 520×760 — no clipped footer or chip row.
- [ ] Light, dark, and high-contrast themes at each size.
- [ ] Palette: keyboard only, filter to zero results, run a timer action.
- [ ] Hero: activate, release, forced pause (battery), reduced motion.
- [ ] Settings: every section reachable, schedule painter paint + clear + persist.
- [ ] Tray icon changes for awake / auto / paused / off.

---

## 11. File map

| Area | Path |
| --- | --- |
| Tokens (dark, light, HC, motion) | `src/renderer/src/styles/tokens.css` |
| Component CSS (hero, palette, title bar, reasons) | `src/renderer/src/styles.css` |
| Tailwind bridge | `tailwind.config.js` |
| Contrast audit | `scripts/check-contrast.ts` |
| Primitives | `src/renderer/src/components/ui.tsx` |
| Hero | `src/renderer/src/components/KeepAwakeToggle.tsx` |
| Reasons | `src/renderer/src/components/AwakeReasons.tsx` |
| Palette | `src/renderer/src/components/CommandPalette.tsx` |
| Title bar | `src/renderer/src/components/TitleBar.tsx` |
| Toasts | `src/renderer/src/components/Toasts.tsx` |
| Settings shell | `src/renderer/src/SettingsApp.tsx` |
| Schedule painter | `src/renderer/src/components/settings/SchedulePainter.tsx` |
| Window sizes | `src/main/windows.ts` |
| Artwork | `scripts/gen-icons.mjs` |
