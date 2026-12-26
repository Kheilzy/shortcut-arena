# Shortcut Arena (Web Edition)

A **Tactile Cyber Studio** rhythm game inspired by Guitar Hero to build real keyboard shortcut muscle memory for **VS Code**, **Figma**, and **daily Productivity** workflows across **Windows** and **macOS**.

## Features (Day 1 MVP)

- **60fps High-DPI 3D Perspective Highway**: Smooth `requestAnimationFrame` canvas renderer with beat-synchronized grid lines, 4 color-coded semantic lanes (`NAV`, `EDIT`, `POWER`, `OPS`), sculpted 3D keycap notes, shockwaves, and hit sparks.
- **3 Curated Browser-Safe Shortcut Packs (56 total shortcuts)**:
  - **VS Code** (19 shortcuts): Quick Open, Command Palette, Multi-Cursor, Line Surgery, Terminal & Sidebar toggles.
  - **Figma** (20 shortcuts): Vector Tools, Auto Layout, Grouping, Components, Layer Z-Order, Zoom & Alignment.
  - **Productivity** (17 shortcuts): Clipboard, Formatting, Quick Jump/Link, Paste Plain Text, Quick Submit.
- **Win / Mac Keymap + Smart `Ctrl → ⌘` Emulation**: Switch between Windows and macOS keymaps anytime. Windows keyboard users practicing Mac shortcuts can use `Ctrl` as `⌘` without triggering the Start Menu.
- **3 Tempos & 2 Modes**:
  - **Chill (88 BPM)** · **Flow (112 BPM)** · **Turbo (136 BPM)**
  - **Arcade Mode** (Shield energy, 1x–4x combo multiplier & Overdrive, rank `S+` to `D`, `localStorage` personal bests) and **Practice Mode** (no-fail stress-free drilling).
- **Procedural Web Audio API Synthesizer**: 100% original zero-copyright rhythmic backing groove and tactile mechanical hit chimes generated live in the browser.
- **Post-Run Debrief & Weakest Shortcuts Analytics**: Tracks timing offset (`Early / On Beat / Late`), accuracy breakdown, and ranks the exact shortcuts you missed so you know what to drill next.

## Tech Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4**
- **HTML5 Canvas (High-DPI 2D perspective projection)**
- **Web Audio API** (procedural synthesis)
- **Vitest** (unit tests for shortcut matching, chart generation, and timing judgment)

## Getting Started

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — Start local Vite dev server
- `npm test` — Run Vitest unit tests
- `npm run build` — Type-check with `tsc` and build production bundle

## Attribution & Copyright

All sound effects, rhythm grooves, visuals, and shortcut charts are procedurally generated or authored directly in-repo. Product names (**VS Code**, **Figma**) and their standard keyboard shortcuts are referenced solely for educational training purposes.
