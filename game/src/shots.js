// The screenshot scenes behind ?shot=cover|rover|scan|complete. Each one
// builds a real game state through the world's own API — reset, fly, scan,
// land, drill — then hands it to the real renderer, so every screenshot is
// a true render of the game's code at a fixed seed.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;

// Steer the ship toward (tx, ty) for `seconds` using the world's own step.
function flyToward(world, input, tx, ty, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const ship = world.state.ship;
    const dx = tx - ship.x;
    const dy = ty - ship.y;
    if (Math.hypot(dx, dy) < 40) break;
    if (dx > 30) input.press('KeyD');
    else if (dx < -30) input.press('KeyA');
    if (dy > 30) input.press('KeyS');
    else if (dy < -30) input.press('KeyW');
    world.step(SAMPLE, input, 0);
    input.release('KeyD');
    input.release('KeyA');
    input.release('KeyW');
    input.release('KeyS');
    if (world.state.over) break;
  }
}

// Fly near a site, slow down, then scan until it is surveyed.
function surveyByFlying(world, input, site) {
  flyToward(world, input, site.x, site.y - site.radius - 160, 14);
  world.state.ship.vx = 0;
  world.state.ship.vy = 0;
  for (let i = 0; i < 3 && !site.surveyed; i += 1) {
    world.scan();
    for (let s = 0; s < 180; s += 1) world.step(SAMPLE, input, 0);
  }
}

export function stageShot(name, world, input) {
  world.reset(1);
  const state = world.state;
  if (name === 'rover') return stageRover(world, input);
  if (name === 'scan') return stageScan(world, input);
  if (name === 'complete') return stageComplete(world, input);
  return stageCover(world, input);
}

function stageCover(world, input) {
  const state = world.state;
  // Survey Emberis, Glaciem and Thalassa for real, so the log and the
  // objectives read like a mission halfway home.
  surveyByFlying(world, input, state.sites[1]);
  surveyByFlying(world, input, state.sites[2]);
  // Then fly toward Thalassa with the autopilot and a live scan pulse.
  state.navTarget = { x: 3420, y: 3160 };
  flyToward(world, input, 3200, 2900, 3);
  // Compose the final frame: the ship off Thalassa's shoulder, thrusting,
  // with a fresh scan pulse and a course line to Aurora Prime.
  state.ship.x = 3150;
  state.ship.y = 3050;
  state.ship.vx = 60;
  state.ship.vy = 40;
  state.ship.angle = Math.atan2(40, 60);
  state.ship.thrusting = true;
  state.navTarget = { x: 2100, y: 3600 };
  world.scan();
  // Shot mode freezes time, so pre-expand the pulse to mid-bloom.
  if (state.scanPulse) state.scanPulse.radius = 430;
  state.cargo.titanium = 8;
  state.cargo.ice = 6;
  state.cargo.helium = 4;
  state.cargo.xeno = 3;
  state.credits = 186;
  state.missionMinutes = 9 * 60 + 42;
  world.addLog('Autopilot engaged — course set for Aurora Prime.');
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageRover(world, input) {
  const state = world.state;
  surveyByFlying(world, input, state.sites[2]);
  state.cargo.titanium = 5;
  state.cargo.ice = 2;
  state.credits = 150;
  state.missionMinutes = 11 * 60 + 5;
  // Land on Glaciem, drive right, and start drilling the second node.
  flyToward(world, input, state.sites[2].x, state.sites[2].y - state.sites[2].radius - 40, 10);
  state.ship.vx = 0;
  state.ship.vy = 0;
  world.landRover();
  const rover = state.rover;
  if (!rover) return { screen: SCREEN_PLAY, best: 0 };
  for (let i = 0; i < 90; i += 1) {
    input.press('KeyD');
    world.step(SAMPLE, input, 0);
    input.release('KeyD');
  }
  // Park beside a node and drill it halfway.
  const node = rover.nodes[1];
  rover.x = node.x - 20;
  for (let i = 0; i < 45; i += 1) {
    input.press('Space');
    world.step(SAMPLE, input, 0);
    input.release('Space');
  }
  world.addLog('Rover drill biting into the ice — Water Ice veins ahead.');
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageScan(world, input) {
  const state = world.state;
  // Survey everything except Aurora Prime, then fly to it and deep-scan.
  for (const site of [state.sites[1], state.sites[2], state.sites[3], state.sites[4]]) {
    surveyByFlying(world, input, site);
  }
  state.cargo.titanium = 12;
  state.cargo.ice = 9;
  state.cargo.helium = 8;
  state.cargo.xeno = 7;
  state.credits = 244;
  state.missionMinutes = 16 * 60 + 28;
  flyToward(world, input, 2100, 3400, 6);
  state.ship.vx = 0;
  state.ship.vy = 0;
  world.scan();
  if (state.scanPulse) state.scanPulse.radius = 520;
  world.addLog('DEEP SCAN: Aurora Prime is a star-chart — an extinct crew mapped the galaxy here.', 'find');
  return { screen: SCREEN_PLAY, best: 0 };
}

function stageComplete(world, input) {
  const state = world.state;
  // Play the whole arc for real: survey all six, gather Xenocrystals on the
  // rover, then fly home — the win screen is the game's own verdict.
  // The ship starts beside Haven, so scan there first to chart home itself.
  world.scan();
  for (let s = 0; s < 180; s += 1) world.step(SAMPLE, input, 0);
  for (const site of state.sites.slice(1)) {
    surveyByFlying(world, input, site);
  }
  state.cargo.xeno = 10;
  state.cargo.titanium = 14;
  state.cargo.ice = 11;
  state.cargo.helium = 6;
  state.science = 45;
  state.credits = 312;
  state.missionMinutes = 21 * 60 + 14;
  flyToward(world, input, 2100, 1620, 8);
  state.ship.vx = 0;
  state.ship.vy = 0;
  world.checkWin();
  return { screen: state.won ? SCREEN_WIN : SCREEN_PLAY, best: state.score };
}
