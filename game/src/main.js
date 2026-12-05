// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the star system. ?shot=start|play|explore|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SCAN, EVENT_WIN, EVENT_DOCK } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
void createRandom;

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, { screen: scene.screen, best: scene.best, muted: false, waypoint: null });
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
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    input.clearWaypoint();
    screen = SCREEN_PLAY;
    announce('Playing. Chart all five worlds, then dock at Wayfarer Station.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    if (world.state.outcome === 'won') {
      audio.win();
      announce(`Mission complete. ${world.state.credits} credits. Best ${best}.`);
    } else if (world.state.outcome === 'stranded') {
      audio.lose();
      announce(`Stranded. ${world.state.credits} credits. Best ${best}.`);
    } else {
      audio.lose();
      announce(`Ship lost. ${world.state.credits} credits. Best ${best}.`);
    }
  }

  /** Thrust toward the clicked waypoint, easing off as the ship arrives. */
  function waypointThrust() {
    const waypoint = input.waypoint();
    if (!waypoint) return { x: 0, y: 0 };
    const ship = world.state.ship;
    const dx = waypoint.x - ship.x;
    const dy = waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 24) {
      input.clearWaypoint();
      return { x: 0, y: 0 };
    }
    const want = Math.max(40, Math.min(260, d * 1.1));
    const ax = (dx / d) * want - ship.vx;
    const ay = (dy / d) * want - ship.vy;
    const len = Math.hypot(ax, ay);
    if (len < 12) return { x: 0, y: 0 };
    return { x: ax / len, y: ay / len };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 });
      return;
    }
    const keys = input.direction();
    const thrust = keys.x !== 0 || keys.y !== 0 ? keys : waypointThrust();
    const events = world.step(STEP, thrust);
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_WIN) endGame();
    else if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(world.state.hull <= 25 ? `Hit. Hull critical, ${Math.round(world.state.hull)}%.` : `Hit. Hull ${Math.round(world.state.hull)}%.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, {
      screen,
      best,
      muted,
      waypoint: screen === SCREEN_PLAY ? input.waypoint() : null,
    });
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Stellar Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
