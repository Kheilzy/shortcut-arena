# Shortcut Arena (Web Edition)

**Shortcut Brick Defense** — an arcade keyboard-shortcut trainer where you play as a programmer defending your desk from a descending wall of shortcut bricks across **VS Code**, **Figma**, and **Productivity** workflows (**Windows** & **macOS**).

## Core Gameplay

- **Descending Shortcut Brick Wall:** Starts with 10 stacked high-contrast shortcut bricks (`2 rows × 5 columns`) descending in sync with a steady rhythmic tempo (`tik · tik · tik · TAK`). Clearing more bricks escalates the level, accelerates the BPM, and drops fresh waves from the sky.
- **Programmer Blast & `DAR!` Shockwave Chains:** Type any active shortcut on screen to fire an energy bolt from the programmer's keyboard at the lowest matching brick — triggering an expanding neon **Shockwave Ring** that chain-detonates every identical shortcut brick within blast radius into particles and top-center Score multipliers.
- **3 Browser-Safe Packs (56 Shortcuts):**
  - **VS Code** (19 shortcuts) · **Figma** (20 shortcuts) · **Productivity** (17 shortcuts)
- **Win / Mac Keymaps + Smart `Ctrl → ⌘` Emulation:** Toggle Windows or macOS anytime. Windows keyboards can practice Mac shortcuts using `Ctrl` as `⌘` without triggering the Start Menu.
- **Zero-Copyright Procedural Web Audio:** Live Web Audio API synthesis for the steady tempo pulse, masonry wall drops, shockwave booms, and staggered shatter chimes.

## Tech Stack

- **React 19 + TypeScript + Vite + Tailwind CSS v4**
- **High-DPI HTML5 Canvas** (60fps animated programmer, bricks, shockwaves & particle bursts)
- **Web Audio API** (procedural rhythm & SFX synthesis)
- **Vitest** (unit tests for shortcut matching, shockwave radius resolution, and level escalation)

## Getting Started

```bash
npm install
npm run dev
```

- `npm test` — Run Vitest unit tests
- `npm run build` — Type-check with `tsc` and build production bundle

## Attribution & Copyright

All audio synthesis, graphics, and gameplay assets are original and generated in-repo. Product names (**VS Code**, **Figma**) and their standard keyboard shortcuts are referenced purely for educational training.
