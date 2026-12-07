// The world of Langit Nusantara: the star map, the survey ship, fuel and
// time, planet scanning and the discovery log. Pure state and rules — no
// drawing and no input here, so the shot autopilot can step it directly.
import { mulberry32, range, shuffle } from './random.js';

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2600;
export const STEP = 1 / 60;
export const FUEL_MAX = 120;
export const TIME_LIMIT = 300;
export const SCAN_RANGE = 170;
export const SCAN_TIME = 1.6;
export const THRUST_ACCEL = 300;
export const TURN_RATE = 3.4;
export const MAX_SPEED = 340;
export const DRAG = 0.35;
export const THRUST_FUEL = 4.5;
export const SCAN_FUEL = 2;

export const EVENT_SCANNED = 1;
export const EVENT_OVER = 2;
export const EVENT_SCAN_START = 4;

// Resources a planet can hold. `value` is its score weight; `rare` marks the
// deep-space finds the map rewards going further for.
export const RESOURCES = {
  air: { label: 'Air', unit: 'kl', value: 10, color: '#5db8ff' },
  mineral: { label: 'Mineral', unit: 'ton', value: 12, color: '#ffb347' },
  helium: { label: 'Helium-3', unit: 'kg', value: 25, color: '#7ef0e0' },
  kristal: { label: 'Kristal', unit: 'kg', value: 30, color: '#e08cff' },
  biomassa: { label: 'Biomassa', unit: 'ton', value: 18, color: '#7fe07f' },
  gas: { label: 'Gas Awan', unit: 'kl', value: 14, color: '#e8e8f0' },
};

// The eight survey targets, placed by hand around the map so the route is a
// real choice: near planets are easy, far ones hold the rare finds.
const PLANET_DEFS = [
  { name: 'Samudra', kind: 'air', amount: 42, x: 950, y: 700, radius: 58, hue: 205, ring: false, craters: false, blurb: 'lautan cair seluas benua' },
  { name: 'Kencana', kind: 'mineral', amount: 36, x: 1450, y: 420, radius: 48, hue: 42, ring: false, craters: true, blurb: 'urat emas di kawah tua' },
  { name: 'Pelangi', kind: 'kristal', amount: 24, x: 2050, y: 900, radius: 52, hue: 280, ring: true, craters: false, blurb: 'kristal pembias cahaya' },
  { name: 'Gunung Api', kind: 'mineral', amount: 40, x: 700, y: 1650, radius: 62, hue: 14, ring: false, craters: true, blurb: 'gunung berapi masih aktif' },
  { name: 'Lautan Awan', kind: 'gas', amount: 55, x: 1850, y: 1750, radius: 66, hue: 220, ring: false, craters: false, blurb: 'badai gas raksasa' },
  { name: 'Rimba Hijau', kind: 'biomassa', amount: 30, x: 2650, y: 550, radius: 56, hue: 130, ring: false, craters: false, blurb: 'hutan lumut raksasa' },
  { name: 'Bintang Timur', kind: 'helium', amount: 22, x: 2950, y: 1500, radius: 50, hue: 175, ring: true, craters: false, blurb: 'Helium-3 di regolit dingin' },
  { name: 'Cakrawala', kind: 'kristal', amount: 18, x: 3150, y: 2150, radius: 44, hue: 315, ring: true, craters: true, blurb: 'kristal langka di tepi gugus' },
];

/** Build a fresh world from `seed`: starfield, planets and a rested ship. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
      layer: i % 3,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: range(rng, 300, WORLD_WIDTH - 300),
      y: range(rng, 300, WORLD_HEIGHT - 300),
      r: range(rng, 320, 620),
      hue: pickHue(rng),
      alpha: range(rng, 0.05, 0.1),
    });
  }
  // Shuffle which planet holds which amount band only in flavour text order;
  // positions stay hand-placed so the map reads the same every run.
  const defs = shuffle(rng, PLANET_DEFS);
  const planets = defs.map((d, i) => ({
    id: i,
    name: d.name,
    kind: d.kind,
    amount: d.amount,
    x: d.x,
    y: d.y,
    radius: d.radius,
    hue: d.hue,
    ring: d.ring,
    craters: d.craters,
    blurb: d.blurb,
    scanned: false,
    scanProgress: 0,
  }));
  return {
    seed,
    stars,
    nebulae,
    planets,
    ship: { x: 420, y: 1300, angle: -Math.PI / 2, vx: 0, vy: 0, thrusting: false },
    fuel: FUEL_MAX,
    timeLeft: TIME_LIMIT,
    elapsed: 0,
    inventory: { air: 0, mineral: 0, helium: 0, kristal: 0, biomassa: 0, gas: 0 },
    score: 0,
    log: [],
    waypoint: null,
    scanning: null,
    over: false,
    overReason: '',
    discoveries: 0,
  };
}

function pickHue(rng) {
  const hues = [210, 265, 320, 170, 35];
  return hues[Math.floor(rng() * hues.length)];
}

/** Distance from the ship to a planet's surface, in pixels. */
export function distanceToPlanet(state, planet) {
  const dx = planet.x - state.ship.x;
  const dy = planet.y - state.ship.y;
  return Math.hypot(dx, dy) - planet.radius;
}

/** The nearest planet whose surface is within scan range, or null. */
export function planetInScanRange(state) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = distanceToPlanet(state, p);
    if (d <= SCAN_RANGE && d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best;
}

/** The nearest unscanned planet, however far, for the autopilot and hints. */
export function nearestUnscanned(state) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  return best;
}

function addLog(state, text, kind) {
  state.log.push({ text, kind: kind || 'info', at: Math.max(0, TIME_LIMIT - state.timeLeft) });
  if (state.log.length > 6) state.log.shift();
}

function finishMission(state, reason) {
  state.over = true;
  state.overReason = reason;
  state.scanning = null;
}

/**
 * Begin scanning `planet` when the ship is close enough and has fuel.
 * Returns true when the scan actually started.
 */
export function startScan(state, planet) {
  if (state.over || planet.scanned || state.scanning) return false;
  if (distanceToPlanet(state, planet) > SCAN_RANGE) return false;
  if (state.fuel < SCAN_FUEL) return false;
  state.fuel -= SCAN_FUEL;
  state.scanning = { planetId: planet.id, progress: 0 };
  addLog(state, `Memindai ${planet.name}…`, 'scan');
  return true;
}

/**
 * Advance the world one fixed step. `controls` is { turn: -1|0|1, thrust: bool,
 * scan: bool }. Returns a bitmask of EVENT_* flags.
 */
export function stepWorld(state, dt, controls) {
  if (state.over) return 0;
  let events = 0;
  const ship = state.ship;

  // --- steering and thrust ---
  ship.angle += controls.turn * TURN_RATE * dt;
  ship.thrusting = false;
  if (controls.thrust && state.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    state.fuel = Math.max(0, state.fuel - THRUST_FUEL * dt);
    ship.thrusting = true;
  }
  const dragFactor = Math.max(0, 1 - DRAG * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The survey area is bounded: bounce softly off its edge.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 60) { ship.x = WORLD_WIDTH - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 60) { ship.y = WORLD_HEIGHT - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // --- clock and fuel ---
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  state.elapsed += dt;

  // --- scanning ---
  if (controls.scan && !state.scanning) {
    const target = planetInScanRange(state);
    if (target && startScan(state, target)) events |= EVENT_SCAN_START;
  }
  if (state.scanning) {
    const planet = state.planets[state.scanning.planetId];
    state.scanning.progress += dt / SCAN_TIME;
    planet.scanProgress = Math.min(1, state.scanning.progress);
    if (distanceToPlanet(state, planet) > SCAN_RANGE + 60) {
      addLog(state, `Pindaian ${planet.name} terputus — terlalu jauh.`, 'warn');
      planet.scanProgress = 0;
      state.scanning = null;
    } else if (state.scanning.progress >= 1) {
      planet.scanned = true;
      planet.scanProgress = 1;
      state.scanning = null;
      const res = RESOURCES[planet.kind];
      state.inventory[planet.kind] += planet.amount;
      state.score += planet.amount * res.value;
      state.discoveries += 1;
      addLog(state, `${planet.name}: ${planet.amount} ${res.unit} ${res.label} — ${planet.blurb}.`, 'find');
      events |= EVENT_SCANNED;
    }
  }

  // --- mission end ---
  if (state.discoveries === state.planets.length) {
    finishMission(state, 'Semua planet berhasil dipindai — ekspedisi lengkap!');
    events |= EVENT_OVER;
  } else if (state.fuel <= 0) {
    finishMission(state, 'Bahan bakar habis — kapal melayang menunggu penjemputan.');
    events |= EVENT_OVER;
  } else if (state.timeLeft <= 0) {
    finishMission(state, 'Waktu ekspedisi habis — kapal kembali ke pangkalan.');
    events |= EVENT_OVER;
  }
  return events;
}

/** One-line clock, mm:ss. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
