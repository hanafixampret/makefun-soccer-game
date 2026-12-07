// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused and full-time screens.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?autoplay=1 lets the AI play both
// sides, and ?speed=N runs the clock that many times faster (a test aid).
import { BEST_KEY, STEP } from './config.js';
import { createRandom, pick } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_OVER, PHASE_GOAL, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#f8fafc', '#a78bfa'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoplay = params.get('autoplay') === '1';
const speedParam = Number.parseFloat(params.get('speed') ?? '1');
const speed = Number.isFinite(speedParam) && speedParam > 0 ? speedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);

// A seeded crowd ring around the pitch: fans sit in the stands outside it.
const crowd = [];
for (let i = 0; i < 900; i++) {
  const side = i % 4;
  const t = rng();
  let x;
  let y;
  if (side === 0) {
    x = 24 + t * (1280 - 48);
    y = 22 + rng() * 66;
  } else if (side === 1) {
    x = 24 + t * (1280 - 48);
    y = 700 - rng() * 66;
  } else if (side === 2) {
    x = 22 + rng() * 56;
    y = 100 + t * 520;
  } else {
    x = 1258 - rng() * 56;
    y = 100 + t * 520;
  }
  crowd.push({ x, y, color: pick(rng, CROWD_COLORS), phase: rng() * Math.PI * 2 });
}

const world = createWorld(createRandom(seed + 7));
const renderer = createRenderer(canvas, crowd);
// Debug handle for automated playtests: the live match state.
window.__senja = world;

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function scoreLine() {
  const s = world.state;
  return `Senja ${s.score[0]}, Biru ${s.score[1]}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.controlledPlayer());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  world.toTitle();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Senja FC versus Biru FC, two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const diff = world.state.score[0] - world.state.score[1];
    if (diff > best) {
      best = diff;
      saveBest(best);
    }
    announce(`Full time. ${scoreLine()}.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) return;
    const events = world.step(STEP * speed, input, autoplay, actions);
    if (events & EVENT_GOAL) announce(`Goal! ${scoreLine()}.`);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step(actions);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.controlledPlayer());
  }

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A click on the title screen kicks off, too.
  canvas.addEventListener('mousedown', () => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });

  if (autoplay && screen === SCREEN_TITLE) startGame();
  announce('Senja Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
