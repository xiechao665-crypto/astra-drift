// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot, so the frame
// is what a short game really looks like and the same seed always gives the same frame.
//
// Play pilot: fly to the nearest unsurveyed site (refuelling at Halcyon when low), brake
// inside its survey ring, mine asteroids on the way when holding still is safe. End pilot:
// fly straight into the star storm and stay there, as a hurried player is.
import { FIELD, SHIP, SITES, STAR, STEP, STORM } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 300;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Thrust vector toward (tx, ty), scaled down as the ship closes in, with braking. */
function steer(state, tx, ty, avoid = true) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 18) return { x: 0, y: 0, brake: true, interact: false };
  const speed = Math.hypot(ship.vx, ship.vy);
  const want = Math.min(1, d / 140) * (speed > 200 ? 0.4 : 1);
  // Do not cut across the storm: go around it.
  let ax = dx / d;
  let ay = dy / d;
  // Give nearby rocks a wide berth unless we are deliberately mining them.
  if (avoid) {
    for (const a of state.asteroids) {
      if (!a.active) continue;
      const ad = dist(ship.x, ship.y, a.x, a.y);
      if (ad < a.r + 80) {
        ax += ((ship.x - a.x) / (ad || 1)) * 1.4;
        ay += ((ship.y - a.y) / (ad || 1)) * 1.4;
      }
    }
  }
  const toStar = dist(ship.x, ship.y, STAR.x, STAR.y);
  const pathCrosses = avoid && toStar < STORM.radius + 90;
  if (pathCrosses) {
    const awayX = (ship.x - STAR.x) / (toStar || 1);
    const awayY = (ship.y - STAR.y) / (toStar || 1);
    ax = ax * 0.4 + awayX * 0.8;
    ay = ay * 0.4 + awayY * 0.8;
    const len = Math.hypot(ax, ay) || 1;
    ax /= len; ay /= len;
  }
  return { x: ax * want, y: ay * want, brake: false, interact: false };
}

function playPilot(state) {
  const ship = state.ship;
  // Refuel first when low.
  if (ship.fuel < 35) {
    const h = SITES[1]; // Halcyon
    if (dist(ship.x, ship.y, h.x, h.y) < h.radius + 40) return { x: 0, y: 0, brake: true, interact: false };
    return steer(state, h.x, h.y);
  }
  // Mine a nearby asteroid when the hold is light and one is close.
  if (state.ore < 4) {
    for (const a of state.asteroids) {
      if (!a.active || a.ore === 0) continue;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.r + 46) return { x: 0, y: 0, brake: true, interact: true };
      if (d < 90) return steer(state, a.x, a.y, false);
    }
  }
  // Survey the nearest unsurveyed site.
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < SITES.length; i += 1) {
    if (state.surveyed[i]) continue;
    const d = dist(ship.x, ship.y, SITES[i].x, SITES[i].y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best === -1) return { x: 0, y: 0, brake: true, interact: false };
  const s = SITES[best];
  if (bestD < s.radius + 30) return { x: 0, y: 0, brake: true, interact: false };
  return steer(state, s.x, s.y);
}

function endPilot(state) {
  // Straight into the storm, no avoidance.
  return steer(state, STAR.x, STAR.y, false);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0, brake: false, interact: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const pilot = name === 'end' ? endPilot : playPilot;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, pilot(world.state), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  const over = world.state.over || world.state.won;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
}
