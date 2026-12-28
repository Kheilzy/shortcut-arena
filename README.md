# Shortcut Arena (Web Edition)

**Shortcut Brick Defense** — an arcade keyboard-shortcut trainer where you play as a programmer studying in an open-roof bedroom, defending your desk from a descending masonry wall of shortcut bricks across **VS Code**, **Figma**, and **Productivity** workflows (**Windows** & **macOS**).

**Live Demo:** https://kheilzy.github.io/shortcut-arena/

## Core Gameplay & Features

- **Staggered 5–4 Running-Bond Black Brick Wall:** Solid matte-black masonry bricks arranged edge-to-edge in alternating `5` and `4` staggered rows with crisp high-contrast keycap badges and action labels.
- **Programmer Shockwave Dome (`DAR!`) & Connected Cluster Chains:** Typing any active shortcut emits a thick upward shockwave directly from the programmer's desk that shatters the lowest matching brick plus every stacked or touching identical shortcut brick via BFS flood-fill.
- **3 Progressive Timed Stages & Living Open-Sky Cutaway:**
  - **`EASY` (`120 BPM`, `0:00–0:50`)** — Warm sunset sky (*sore hari*) and relaxed descent so you can lock into the beat while memorizing shortcuts.
  - **`NORMAL` (`136 BPM`, `0:50–1:45`)** — Starry night sky (*malam hari*) with a crescent moon and faster brick pressure.
  - **`HARDCORE` (`172 BPM`, `1:45+`)** — Deep midnight sky with a bright full moon, silver moonbeams, and endless overtime survival.
- **3 Browser-Safe Shortcut Packs (56 Shortcuts):**
  - **VS Code** (19 shortcuts) · **Figma** (20 shortcuts) · **Productivity** (17 shortcuts)
  - Uses physical `KeyboardEvent.code` capture with zero browser-tab hijacks (`Ctrl+W`, `Ctrl+T`, `Ctrl+N`, etc. are excluded).
- **Win / Mac Keymaps + Smart `Ctrl → ⌘` Emulation:** Practice either Windows or macOS keymaps on any machine—Windows keyboards can trigger `⌘` shortcuts with `Ctrl` without opening the Start Menu.
- **100% Copyright-Free Procedural Drum Beat:** Pure studio drum beat (*Kick, Rim-Snare, Closed Tick*) with 8-bar rhythmic variations & turnaround fills synthesized live in Web Audio API (no external audio files).

## Tech Stack

- **React 19 + TypeScript + Vite + Tailwind CSS v4**
- **High-DPI HTML5 Canvas** (60fps open-sky bedroom cutaway, solid masonry bricks, thick upward shockwaves & brick shards)
- **Web Audio API** (100% procedural drum sequencer & SFX)
- **Vitest** (unit tests for shortcut matching, staggered 5–4 masonry geometry, connected cluster BFS shatter, and timed stage progression)
- **GitHub Pages + GitHub Actions** (automated test, build & deploy on `main`)

## Getting Started

```bash
npm install
npm run dev
```

- `npm test` — Run Vitest unit tests
- `npm run build` — Type-check with `tsc` and build production bundle (`dist/`)
- `npm run preview` — Preview the production build locally

## Attribution & Copyright

All Web Audio synthesis, procedural graphics, textures, and gameplay code are 100% original and authored inside this repository—no copyrighted music or audio recordings are bundled. Product names (**VS Code**, **Figma**) and their standard keyboard shortcuts are referenced strictly for educational training.
