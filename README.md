# Battle-Arena — Skyforge Arena

A canvas platform fighter (Smash-style) with **twenty-four original fighters**,
thirteen hazard stages, the **Valley of Light** solo adventure, **Skyforge Surge
supers**, **sudden-death tie-breakers**, **alternate costumes**, **battlefield
items**, stock / time / training modes, **online 1-on-1 play**, a voiced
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
- **Title flow** — "Press Start" splash → main menu (Versus / Valley of Light /
  Online / Time Battle / Training / Intro / Settings / How to Play).
- **☀ Valley of Light** — a Kirby-flavoured solo adventure. A shadow has dimmed
  the valley's **13 beacons** (one per stage). Pick a hero, travel a winding
  world map, and win a battle at each beacon to relight it — the sky, sun and
  hills literally brighten as the light returns. Guardians ramp from Easy to
  Expert toward the final boss, the **Umbral Heart** (Morrow in the Omega Void).
  Story beats before every fight, encouraging "try again" messaging on losses,
  a celebration + New Journey on full clear, and progress + hero saved to
  localStorage. Dedicated adventure music track.
- **SSBU-style character select** — portrait mosaic with live player cursors
  (P1–P4 or YOU/OPP online), big fighter art + dossier, player token plates.
- **Voiced announcer** — a real recorded narrator shouts each fighter's name on
  select, counts down "3, 2, 1, GO!", calls "Game!" / "Time!", declares
  "The winner is… [fighter]!" (or "Draw!"), and shouts **"Surge!"** and
  **"Sudden death!"**. Toggle + volume in Settings → Audio. 35 clips live in
  `game/src/assets/announcer/`; `game/slice-announcer.mjs` cuts them from four
  studio takes (kept out of git) at MP3 frame boundaries.
- **⚡ Skyforge Surge** — a Final-Smash-style super. Dealing and taking damage
  fills a per-fighter surge meter (shown on the HUD plate); when full the fighter
  glows and shows "SURGE READY". Press **Shield + Special** to unleash an
  invulnerable, element-themed nova that launches everyone nearby. Every fighter
  has one, the CPU uses it, and the meter syncs online. Training starts charged.
- **Sudden Death** — a tied match (stock or time) no longer ends in a draw: it
  resets everyone to 300% with one stock for a first-KO-wins showdown.
- **Alternate costumes** — six palette-swapped colors per fighter, chosen on the
  select screen and synced online. Implemented as a draw-time hue/saturation
  shift, so the rig art (and its black outlines) is untouched.
- **Battlefield items** — pickups drop onto the stage during Stock & Time matches
  (toggle in Stage & Rules, synced online). Walk over one to grab it: **Heart**
  heals 30%, **Surge Cell** adds +50 surge meter, **Speed Boot** boosts movement
  for 6s, and **Star** grants 5s of invincibility with a gold aura. The CPU
  seeks useful items too. Items are host-simulated and snapshot-synced, and are
  disabled in Training and Sudden Death.
- **Twenty-four fighters** — Sol, Brannoc, Zephyra, Orin, Gorrum, Thistle, Jinx,
  Dynamo, Morrow, Cinder, Frost (ice zoner), Vex (hex witch), Piper (bard),
  Talon (sky hunter), Talos (bronze automaton tank), Seraph (triple-jumping light
  zoner), Skar (fastest rushdown, teleport slash + ambush counter) and Runa
  (rune-trap zoner), plus six new arrivals: **Nerida** (trident spacing duelist
  with a pulling undertow and geyser recovery), **Kairo** (iron-monk palm brawler
  with an armored step and still-water counter), **Boone** (dwarven bombardier
  lobbing arcing cannonballs, buckshot and powder kegs), **Vargr** (dread-wolf
  claw bruiser with a pounce and a blood-frenzy buff), **Pix** (featherweight
  glimmer sprite with a triple jump, homing sparkles and a twinkle teleport) and
  **Shiro** (pale-blade iai samurai with a quick-draw dash and empty-mind
  counter). Each has a unique rig, animation personality, normals kit and four
  bespoke specials.
- **Cel-shaded character art** — every fighter is rendered with a clipped
  top-light / core-shadow gradient and a catch-light glint in the eyes, giving
  the roster a consistent, polished toon-shaded look (auto-disabled on the
  lowest graphics setting to keep weak devices smooth).
- **Thirteen stages** — Aurelian Ruins, Cinderforge Foundry, Aether Drift,
  Voltage Rooftop, Moonlit Grove, Omega Void, Skyrail Crossing (express train +
  gondola), Volcanic Core (rising lava tide), Frostspire Summit (blizzards +
  crumbling snow), Clockwork Bastion (orbiting cogs + steam vents), plus
  **Tidal Keep** (sweeping tidal wave + bobbing buoys), **Stormcrown Peak**
  (gusts + lightning) and **Ashen Bazaar** (falling embers + crumbling awnings).
  A "Random stage" button picks one for you.
- **Accessibility & polish** — a *Reduce motion* option (auto-on when the device
  prefers reduced motion) disables confetti, screen shake, camera punch and
  spinning sunbursts; online play uses multiple public STUN servers for better
  cross-network connections.
- **Victory** — end-of-match winner zoom + spotlight + confetti, then a full
  results screen: winner splash, rankings, count-up stats, rematch.
- **Touch controls** — floating analog stick with directional highlights and
  outlined SVG action glyphs (attack / special / jump / shield / grab / smash).

## Deploy (Vercel)

The production build is a single self-contained `index.html`. Any static host
works; on Vercel use framework **Vite**, root directory **`game`**, build
command `npm run build`, output directory `dist`.
