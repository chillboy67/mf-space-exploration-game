# Starlight Frontier — dossier

An original space exploration game for the make.fun bounty
`best-space-exploration-game-20261204-1200`. One player, keyboard + mouse,
desktop browser, fully offline static files.

## The game in one paragraph

You are Captain Mira Solen of the survey ship SS Wayfarer, first crew into
the uncharted Vela-9 system. Six places are worth reaching: Haven Station
(home), the lava world Emberis, the ice world Glaciem, the ocean world
Thalassa, the Shattered Belt, and the alien ring Aurora Prime. Fly the ship
with thrust and drift, scan to chart each world, land the rover to drill
what the ship cannot reach, mine Helium-3 from asteroids, sell cargo at
Haven, and mind fuel, hull and solar flares. Win by surveying all six
sites, collecting 10 Xenocrystals, and returning home.

## Why it is complete

- **Ship + rover:** two vehicles with different handling — inertial space
  flight with an engine flame and a click-to-fly autopilot, and a surface
  rover with its own terrain, nodes and drill beam.
- **Places worth reaching:** six named sites, each visually distinct (lava
  cracks, ice ridges, ocean ring, alien spires, station, belt) and each
  holding a different resource.
- **Resource figures:** Titanium, Water Ice, Helium-3, Xenocrystal,
  Science and Credits are always visible in the top bar, with exact
  numbers, plus fuel and hull bars and a mission clock.
- **Discovery log:** a timestamped panel records every survey, find,
  warning and sale — the story of the run so far.
- **Win and lose:** a real end state both ways (Grand Survey complete at
  Haven; stranded, burned up, or shattered) with a score, best score and
  run stats.
- **Depth:** fuel as the route decision (burn vs. coast vs. risk the star
  for a free recharge), a scan upgrade gated behind 3 surveys that unlocks
  Aurora Prime, solar flare cycles, asteroid collisions, gravity near
  planets, and a sell/refuel economy at Haven.

## Highlights for the judge

1. The cover shot shows the whole game at once: ship with thrust flame,
   a planet worth reaching, a scan pulse, resource numbers, objectives and
   a discovery log mid-entry.
2. The rover shot is a second game inside the game: a different view,
   different terrain, a drill in progress.
3. The scan shot is the payoff — DEEP SCAN cracking Aurora Prime open.
4. The complete shot is the win screen the game itself awards.
5. Everything is original: our own names (Vela-9, SS Wayfarer, Mira Solen),
   our own art drawn in canvas code, and synthesised sound — no copied
   game, art, music or levels.

## How the screenshots were made

All four are real renders of this game's own code in headless Chrome at
1280×800, staged through `?shot=` scenes in `game/src/shots.js` (seed
20261204). Each scene drives the real world — flying, scanning, landing,
drilling — then paints it with the real renderer. Nothing is generated,
edited or borrowed. See `shots.json` for the exact URLs.
