// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and end (win or stranded).
//
// ?seed=N fixes the starfield and the belt. ?shot=cover|rover|scan|complete
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAMAGE, EVENT_DISCOVERY, EVENT_FLARE, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;
const BEST_KEY = 'starlight-frontier-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261204;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const input = createInput(canvas);
const audio = createAudio();

const titleScreen = document.getElementById('titleScreen');
const pauseScreen = document.getElementById('pauseScreen');
const endScreen = document.getElementById('endScreen');
const startBtn = document.getElementById('startBtn');
const resumeBtn = document.getElementById('resumeBtn');
const againBtn = document.getElementById('againBtn');
const scanBtn = document.getElementById('scanBtn');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function showOnly(screen) {
  titleScreen.classList.toggle('hidden', screen !== SCREEN_TITLE);
  pauseScreen.classList.toggle('hidden', screen !== SCREEN_PAUSED);
  endScreen.classList.toggle('hidden', screen !== SCREEN_OVER && screen !== SCREEN_WIN);
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world, input);
  let painted = 0;
  // Repaint on every frame (like the live game) instead of stopping after
  // two paints: a late window resize clears a canvas, and the next frame
  // must repaint it before the screenshot is taken.
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted === 2) window.__shotReady = true;
    requestAnimationFrame(paint);
  }
  showOnly(scene.screen === SCREEN_WIN ? SCREEN_WIN : SCREEN_PLAY);
  if (scene.screen === SCREEN_WIN) {
    document.getElementById('endTitle').textContent = '★ GRAND SURVEY COMPLETE ★';
    document.getElementById('endText').textContent =
      'All six sites charted, Xenocrystals delivered to Haven. The Wayfarer sails home a legend.';
    document.getElementById('endStats').innerHTML =
      `Score <b>${world.state.score}</b> · Science <b>${world.state.science}</b> · Credits <b>◈${world.state.credits}</b><br>` +
      `Time <b>${world.clockText()}</b> · Sites surveyed <b>6 / 6</b>`;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  showOnly(SCREEN_TITLE);
  announce('Starlight Frontier. Press Space or click Begin the Survey to start.');

  function startGame() {
    world.reset(seed);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survey all six sites and bring home 10 Xenocrystals.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    const state = world.state;
    if (won) {
      document.getElementById('endTitle').textContent = '★ GRAND SURVEY COMPLETE ★';
      document.getElementById('endText').textContent =
        'All six sites charted, Xenocrystals delivered to Haven. The Wayfarer sails home a legend — and the Vela-9 system finally has a map.';
      audio.discovery();
    } else {
      document.getElementById('endTitle').textContent = 'MISSION LOST';
      document.getElementById('endText').textContent =
        `The Wayfarer ${state.overReason}. The survey ends here — but the stars will still be there next time.`;
      audio.damage();
    }
    const surveyed = state.sites.filter((s) => s.surveyed).length;
    document.getElementById('endStats').innerHTML =
      `Score <b>${state.score}</b> · Best <b>${best}</b> · Science <b>${state.science}</b> · Credits <b>◈${state.credits}</b><br>` +
      `Sites surveyed <b>${surveyed} / 6</b> · Xenocrystals <b>${state.cargo.xeno} / 10</b> · Time <b>${world.clockText()}</b>`;
    announce(won ? `Mission complete. Score ${state.score}.` : `Mission lost. ${state.overReason}. Score ${state.score}.`);
    showOnly(screen);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      showOnly(SCREEN_PLAY);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      showOnly(SCREEN_PAUSED);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      showOnly(SCREEN_PLAY);
      announce('Playing.');
    }
    return actions;
  }

  function step(actions) {
    const before = world.state.log.length;
    const events = world.step(STEP, input, actions);
    if (world.state.log.length > before) {
      const entry = world.state.log[0];
      if (entry.kind === 'find') audio.discovery();
      else if (entry.kind === 'warn') audio.flare();
    }
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_DAMAGE) audio.damage();
    if (events & EVENT_FLARE) audio.flare();
    if (events & EVENT_OVER) endGame(world.state.won);
    audio.thrust(world.state.ship.thrusting && screen === SCREEN_PLAY && world.state.mode === 'space');
    return events;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE) {
      // The title screen holds a still of the system behind the card; the
      // world does not idle here, so no flare or fuel can end it unseen.
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      // One-shot actions (scan, land, refuel) go to the first sub-step only,
      // so a single key press can never fire twice in one frame.
      let first = true;
      while (accumulator >= STEP) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  startBtn.addEventListener('click', () => {
    audio.click();
    startGame();
    showOnly(SCREEN_PLAY);
  });
  resumeBtn.addEventListener('click', () => {
    screen = SCREEN_PLAY;
    showOnly(SCREEN_PLAY);
  });
  againBtn.addEventListener('click', () => {
    audio.click();
    startGame();
    showOnly(SCREEN_PLAY);
  });
  scanBtn.addEventListener('click', () => {
    if (screen === SCREEN_PLAY) {
      audio.scan();
      world.scan();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      showOnly(SCREEN_PAUSED);
      announce('Paused.');
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
