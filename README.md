[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/chillboy67/mf-space-exploration-game/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/chillboy67/mf-space-exploration-game/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

# Starlight Frontier — a space exploration game

An original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). You are Captain Mira Solen of the survey ship **SS Wayfarer**, first crew into the uncharted **Vela-9** system. Six worlds wait below — a lava world, an ice world, an ocean world, a shattered asteroid belt, a home station, and a silent alien ring. Chart them all, bring home 10 Xenocrystals, and the Grand Survey is yours.

![Cover — flying the Wayfarer past Emberis with a scan pulse out](screenshots/1-cover.jpg)

## How to play

Serve `game/` with any static server and open it in a desktop browser — it plays fully offline, no network needed:

```sh
node serve.ts
# open http://localhost:8080
```

| Control | What it does |
| --- | --- |
| **WASD / arrow keys** | Thrust (with real drift and inertia) |
| **Mouse click** | Set an autopilot course, or click a planet to fly to it |
| **Q** (or the SCAN button) | Scan nearby space — chart worlds, reveal resources |
| **E** | Land the rover on a planet / launch back to orbit |
| **Space** | Mine asteroids in space; hold to drill nodes on the surface |
| **R / B** | Refuel / sell cargo at Haven Station |
| **P** | Pause |

## What makes a route a decision

- **Fuel is life.** Every burn costs fuel. Haven Station sells it for credits, and the star Vela-9 recharges you for free — if you dare fly close enough to scorch your hull. Running dry far from home ends the mission, so every detour is a gamble.
- **Time matters.** A mission clock runs in sols; solar flares arrive on a cycle and burn any ship caught near the star.
- **Discoveries change the next move.** Surveying 3 sites upgrades the scanner to DEEP SCAN, which is the only way to chart Aurora Prime — the alien ring that holds the system's biggest secret.
- **Two vehicles, one mission.** The ship flies between worlds; the rover drills Titanium, Water Ice and Xenocrystals out of four distinct surfaces (lava, ice, ocean, alien ruin). Asteroids in the Shattered Belt are mined from the ship — at the cost of hull damage if you fly careless.
- **Win / lose.** Win by surveying all 6 sites, collecting 10 Xenocrystals, and returning to Haven. Lose by running out of fuel adrift, burning up in the corona, or taking one asteroid hit too many.

## What you see

- A living star system: parallax starfield, nebulae, a glowing star, six visually distinct worlds (lava cracks, ice ridges, ocean ring, alien spires), drifting asteroids and a minimap.
- A readable HUD: resource figures (Titanium / Ice / Helium-3 / Xenocrystal / Science / Credits), fuel and hull bars, mission clock, Grand Survey objectives, and a timestamped **Discovery Log** of everything found.
- Synthesised sound (WebAudio, no files): scan chirps, discovery chimes, drill ticks, thrust hum.

## Files

- `game/index.html` — page + HUD panels
- `game/src/config.js` — the Vela-9 system: sites, resources, balance
- `game/src/world.js` — ship physics, scanning, rover, cargo, win/lose
- `game/src/render.js` — canvas art, surfaces, minimap, HUD sync
- `game/src/input.js` — keyboard + mouse (+ click-to-fly autopilot)
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, game loop, screens
- `game/src/random.js` — seeded random (one seed, same system every time)
- `main.ts` — the make.fun entry program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game's own code (see `shots.json`)
- `DOSSIER.md` — gameplay + highlights for the judge

## Screenshots

The four screenshots are real renders of this game's own code, staged through `?shot=` scenes in `game/src/shots.js` (deterministic seed `20261204`):

1. `1-cover.jpg` — mid-mission flight past Emberis, scan pulse out, log filling up
2. `2-rover.jpg` — the rover drilling Water Ice on Glaciem
3. `3-scan.jpg` — DEEP SCAN revealing Aurora Prime
4. `4-complete.jpg` — the Grand Survey complete at Haven Station

## License

MIT — see [LICENSE](LICENSE).
