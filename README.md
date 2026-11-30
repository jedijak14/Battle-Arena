# Battle-Arena — Aether Brawl

A canvas platform fighter (Smash-style) with ten original fighters, five hazard
stages, stock / time / training modes, keyboard + gamepad + touch input, and a
procedural WebAudio soundtrack. The source lives in [`game/`](game/) (extracted
from `platform-fighter-game-development.zip`).

## Run it

```bash
cd game
npm install
npm run dev      # dev server on http://localhost:5173
npm run build    # single-file production build → game/dist/index.html
npm run smoke    # headless end-to-end smoke test (jsdom)
```

## What's inside

- **Opening cinematic** — SSBU-style intro: light streak, fighter cut-ins,
  roster lineup, clash cross-flash, logo slam. Any button skips; replay from
  the title menu ("Intro").
- **Title flow** — "Press Start" splash → main menu (Versus / Time Battle /
  Training / Intro / Settings / How to Play).
- **Victory** — end-of-match winner zoom + spotlight + confetti, then a full
  results screen: winner splash, rankings, count-up stats, rematch.
- **Touch controls** — floating analog stick with directional highlights and
  outlined SVG action glyphs (attack / special / jump / shield / grab / smash).
