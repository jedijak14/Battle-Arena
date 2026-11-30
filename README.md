# Battle-Arena — Aether Brawl

A canvas platform fighter (Smash-style) with **fourteen original fighters**, ten
hazard stages, stock / time / training modes, **online 1-on-1 play**, a voiced
**SSBU-style announcer**, keyboard + gamepad + touch input, and a procedural
WebAudio soundtrack. The source lives in [`game/`](game/).

## Run it

```bash
cd game
npm install
npm run dev      # dev server on http://localhost:5173
npm run build    # single-file production build → game/dist/index.html
npm run smoke    # headless end-to-end smoke test (jsdom)
```

## Play online

From the title menu choose **Online**:

- **Create a room** — you get a 5-character code to share; your room also
  appears in everyone else's network search.
- **Join by code** — type a friend's code to connect directly.
- **Network search** — browse open rooms published to a public directory
  (MQTT over WebSocket). If the directory is unreachable, room codes still
  work — match traffic is peer-to-peer WebRTC (PeerJS) either way.

The host simulates the match and streams compact state snapshots (~30 Hz);
the guest relays inputs and renders with interpolation. Both players pick
fighters live on the select screen, the host chooses stage & rules, and the
host's pause freezes both sides. Rematch instantly from the results screen.

> Online play needs internet access to the public PeerJS signalling server
> (`0.peerjs.com`) and, for room discovery, a public MQTT broker
> (`broker.emqx.io` / `broker.hivemq.com`). No accounts or backend required.

## What's inside

- **Opening cinematic** — SSBU-style intro: light streak, fighter cut-ins,
  roster lineup, clash, logo slam. Any button skips; replay from the title
  menu ("Intro").
- **Title flow** — "Press Start" splash → main menu (Versus / Online /
  Time Battle / Training / Intro / Settings / How to Play).
- **SSBU-style character select** — portrait mosaic with live player cursors
  (P1–P4 or YOU/OPP online), big fighter art + dossier, player token plates.
- **Voiced announcer** — a real recorded narrator shouts each fighter's name on
  select, counts down "3, 2, 1, GO!", calls "Game!" / "Time!", and declares
  "The winner is… [fighter]!" (or "Draw!"). Toggle + volume in Settings → Audio.
  Clips live in `game/src/assets/announcer/`; `game/slice-announcer.mjs` cuts
  them from two studio takes (kept out of git) at MP3 frame boundaries.
- **Fourteen fighters** — Sol, Brannoc, Zephyra, Orin, Gorrum, Thistle, Jinx,
  Dynamo, Morrow, Cinder, plus **Frost** (ice zoner), **Vex** (hex witch),
  **Piper** (bard) and **Talon** (sky hunter), each with a unique rig, normals
  kit and four bespoke specials.
- **Ten stages** — Aurelian Ruins, Cinderforge Foundry, Aether Drift, Voltage
  Rooftop, Moonlit Grove, Omega Void, plus Skyrail Crossing (express train +
  gondola), Volcanic Core (rising lava tide), Frostspire Summit (blizzards +
  crumbling snow) and Clockwork Bastion (orbiting cogs + steam vents).
- **Victory** — end-of-match winner zoom + spotlight + confetti, then a full
  results screen: winner splash, rankings, count-up stats, rematch.
- **Touch controls** — floating analog stick with directional highlights and
  outlined SVG action glyphs (attack / special / jump / shield / grab / smash).

## Deploy (Vercel)

The production build is a single self-contained `index.html`. Any static host
works; on Vercel use framework **Vite**, root directory **`game`**, build
command `npm run build`, output directory `dist`.
