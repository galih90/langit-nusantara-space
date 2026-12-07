// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot — turn toward the nearest unscanned planet, thrust while
// lined up, scan when in range — so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP, createWorld, stepWorld, nearestUnscanned, distanceToPlanet, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 60;
const END_LIMIT_SECONDS = 320;
const SAMPLE = STEP;

/** Angle difference wrapped to [-PI, PI]. */
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Steer the ship toward `target`: turn the short way, thrust only while the
 * nose is close to the bearing, and ask for a scan when in range.
 */
export function autopilotControls(state, target) {
  const ship = state.ship;
  if (!target) return { turn: 0, thrust: false, scan: false };
  const bearing = Math.atan2(target.y - ship.y, target.x - ship.x);
  const diff = angleDiff(bearing, ship.angle);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const inRange = dist - target.radius <= 170;
  return {
    turn,
    // Coast once close or already fast: save fuel for the next leg, drift
    // into scan range.
    thrust: Math.abs(diff) < 0.35 && dist - target.radius > 220 && speed < 260,
    scan: inRange,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    // Title scene: a few seconds of gentle drift behind the title art.
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) {
      stepWorld(world, SAMPLE, { turn: 0, thrust: false, scan: false });
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    const target = nearestUnscanned(world);
    const events = stepWorld(world, SAMPLE, autopilotControls(world, target));
    if (events & EVENT_OVER) break;
    // Play scene: freeze mid-scan of the third planet, so the frame shows
    // the scan ring, the log and a cargo already filling up.
    if (name === 'play' && world.discoveries >= 2 && world.scanning) break;
  }
  if (world.over) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}

/** A fresh world for a shot, built from the seed in the query string. */
export function worldForShot(seed) {
  return createWorld(seed);
}
