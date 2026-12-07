// Langit Nusantara — Ekspedisi Bintang: bootstrap and game loop.
// Owns the screen state machine (title -> play -> over), the frame loop and
// the deterministic ?shot= start|play|end scenes. The rules live in world.js,
// the drawing in render.js, input in input.js and sound in audio.js.
import { STEP, createWorld, stepWorld, planetInScanRange, startScan, EVENT_SCANNED, EVENT_SCAN_START, EVENT_OVER } from './world.js';
import { VIEW_WIDTH, VIEW_HEIGHT, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, drawFrame, cameraFor, stageToWorld } from './render.js';
import { createInput, readControls, clearEdgeTriggers } from './input.js';
import { unlockAudio, playScanPing, playDiscoveryChime, playScanLost, playMissionFanfare, setThruster } from './audio.js';
import { stageShot, worldForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// Debug handle for local play-testing (read-only state for automation).
window.__nusantara = {
  get state() { return state; },
  get screen() { return screen; },
};

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let state = createWorld(seed);
let screen = SCREEN_TITLE;
let shotMode = false;
let shotTime = 0;

// Fit the 1280x720 stage into the window, letterboxed.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
  canvas.width = Math.round(VIEW_WIDTH * scale);
  canvas.height = Math.round(VIEW_HEIGHT * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  canvas.style.left = `${Math.round((window.innerWidth - canvas.width) / 2)}px`;
  canvas.style.top = `${Math.round((window.innerHeight - canvas.height) / 2)}px`;
  return scale;
}
let viewScale = fitCanvas();
window.addEventListener('resize', () => {
  viewScale = fitCanvas();
});

const input = createInput(canvas);

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Click a planet: set a waypoint to it; click empty space: waypoint there. */
function handleClicks() {
  while (input.clicks.length > 0) {
    const click = input.clicks.shift();
    unlockAudio();
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      announce('Ekspedisi dimulai. Terbang ke planet terdekat dan tekan E untuk memindai.');
      continue;
    }
    if (screen !== SCREEN_PLAY) continue;
    const camera = cameraFor(state);
    const offsetX = (canvas.width - VIEW_WIDTH * viewScale) / 2;
    const offsetY = (canvas.height - VIEW_HEIGHT * viewScale) / 2;
    const world = stageToWorld(click.x, click.y, camera, viewScale, offsetX, offsetY);
    let clickedPlanet = null;
    for (const p of state.planets) {
      if (Math.hypot(p.x - world.x, p.y - world.y) <= p.radius + 14) {
        clickedPlanet = p;
        break;
      }
    }
    if (clickedPlanet) {
      state.waypoint = { x: clickedPlanet.x, y: clickedPlanet.y, planetId: clickedPlanet.id };
      if (!clickedPlanet.scanned) startScan(state, clickedPlanet);
    } else {
      state.waypoint = { x: world.x, y: world.y, planetId: null };
    }
  }
}

function update(dt) {
  handleClicks();
  if (input.pressedEnter) {
    unlockAudio();
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      announce('Ekspedisi dimulai. Terbang ke planet terdekat dan tekan E untuk memindai.');
    }
  }
  if (input.pressedRestart && screen === SCREEN_OVER) {
    state = createWorld(seed);
    screen = SCREEN_TITLE;
    announce('Ekspedisi baru disiapkan.');
  }
  if (screen === SCREEN_PLAY) {
    const controls = readControls(input);
    const events = stepWorld(state, dt, controls);
    if (events & EVENT_SCAN_START) playScanPing();
    if (events & EVENT_SCANNED) {
      playDiscoveryChime();
      const last = state.log[state.log.length - 1];
      if (last) announce(last.text);
    }
    if (events & EVENT_OVER) {
      screen = SCREEN_OVER;
      playMissionFanfare();
      setThruster(false);
      announce(`Misi selesai. ${state.overReason} Skor ${state.score}.`);
    }
    setThruster(state.ship.thrusting && !state.over);
  } else {
    setThruster(false);
  }
  clearEdgeTriggers(input);
}

// Deterministic shot mode: stage the named scene once, then draw it frozen
// (the frame clock is fixed, so the same seed always renders the same shot).
if (shotName) {
  shotMode = true;
  state = worldForShot(seed);
  const staged = stageShot(shotName, state);
  screen = staged.screen;
  shotTime = shotName === 'start' ? 2.4 : shotName === 'play' ? 8.0 : 5.0;
  drawFrame(ctx, state, screen, shotTime, viewScale, (canvas.width - VIEW_WIDTH * viewScale) / 2, (canvas.height - VIEW_HEIGHT * viewScale) / 2);
  announce(`Langit Nusantara, adegan ${shotName}.`);
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
    const t = now / 1000;
    drawFrame(ctx, state, screen, t, viewScale, (canvas.width - VIEW_WIDTH * viewScale) / 2, (canvas.height - VIEW_HEIGHT * viewScale) / 2);
  }
  requestAnimationFrame(frame);
}

// Keep the module's shot path visible for tooling: in shot mode nothing
// below runs a loop, so a headless screenshot always sees the staged frame.
export { shotMode };
