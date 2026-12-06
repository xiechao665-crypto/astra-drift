// The game's rules and state, with no drawing and no browser in it: the ship, the
// six survey sites, drifting mineable asteroids, the star storm, fuel, hull,
// credits and the discovery log. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns (log lines
// are pre-built strings pushed into a fixed array).
import { ASTEROID, ASTEROIDS, FIELD, ORE_PRICE, SHIP, SITES, STAR, STORM, WIN_CREDITS } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_MINE = 2;
export const EVENT_SURVEY = 4;
export const EVENT_SELL = 8;
export const EVENT_WIN = 16;
export const EVENT_OVER = 32;
export const EVENT_REFUEL = 64;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const ship = { x: 640, y: 520, vx: 0, vy: 0, angle: -Math.PI / 2, hull: SHIP.hull, fuel: SHIP.fuel, invulnerable: 0, thrusting: false };
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS; i += 1) {
    const verts = [];
    const n = 7;
    for (let v = 0; v < n; v += 1) verts.push(0.75 + random() * 0.45);
    asteroids.push({ active: true, x: 0, y: 0, vx: 0, vy: 0, r: 0, ore: ASTEROID.ore, verts, rot: random() * TAU, spin: (random() - 0.5) * 0.6 });
  }
  const stars = [];
  for (let i = 0; i < 130; i += 1) stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.6 + random() * 1.6, tw: random() * TAU });
  const state = {
    ship, asteroids, stars,
    credits: 0, ore: 0,
    surveyed: SITES.map(() => false),
    surveyProgress: 0, surveyTarget: -1,
    log: [], elapsed: 0, stranded: 0,
    won: false, over: false, reason: '',
    mineTimer: 0, stormWarned: false, fuelWarned: false,
  };

  function addLog(line) {
    state.log.push(line);
    if (state.log.length > 5) state.log.shift();
  }

  function placeAsteroids() {
    for (const a of asteroids) {
      let ok = false;
      let tries = 0;
      while (!ok && tries < 40) {
        tries += 1;
        a.x = 60 + random() * (FIELD.width - 120);
        a.y = 60 + random() * (FIELD.height - 120);
        ok = dist(a.x, a.y, STAR.x, STAR.y) > 170 && dist(a.x, a.y, 640, 520) > 110;
        for (const s of SITES) if (dist(a.x, a.y, s.x, s.y) < s.radius + 70) ok = false;
      }
      a.r = ASTEROID.minRadius + random() * (ASTEROID.maxRadius - ASTEROID.minRadius);
      const ang = random() * TAU;
      const sp = 4 + random() * ASTEROID.maxSpeed;
      a.vx = Math.cos(ang) * sp;
      a.vy = Math.sin(ang) * sp;
      a.ore = ASTEROID.ore;
      a.active = true;
    }
  }

  function reset() {
    ship.x = 640; ship.y = 520; ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2;
    ship.hull = SHIP.hull; ship.fuel = SHIP.fuel; ship.invulnerable = 0; ship.thrusting = false;
    placeAsteroids();
    state.credits = 0; state.ore = 0;
    for (let i = 0; i < SITES.length; i += 1) state.surveyed[i] = false;
    state.surveyProgress = 0; state.surveyTarget = -1;
    state.log.length = 0;
    state.elapsed = 0; state.stranded = 0;
    state.won = false; state.over = false; state.reason = '';
    state.mineTimer = 0; state.stormWarned = false; state.fuelWarned = false;
    addLog('Launch from Kestrel Outpost. Survey all 6 sites.');
    addLog('Mine asteroids (hold E), sell ore at Kestrel (E).');
  }

  function nearestUnsurveyed() {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < SITES.length; i += 1) {
      if (state.surveyed[i]) continue;
      const d = dist(ship.x, ship.y, SITES[i].x, SITES[i].y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  /**
   * One fixed step. `input` is {x, y, brake, interact} with x/y in -1..1.
   * With `harmless` set (the title screen's backdrop) the ship drifts and
   * asteroids move, but nothing scores, breaks or ends.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over || state.won) return events;
    state.elapsed += dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // --- thrust ---
    const thrusting = (input.x !== 0 || input.y !== 0) && ship.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const len = Math.hypot(input.x, input.y) || 1;
      ship.vx += (input.x / len) * SHIP.thrust * dt;
      ship.vy += (input.y / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(input.y, input.x);
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
      if (ship.fuel < 25 && !state.fuelWarned) {
        state.fuelWarned = true;
        if (!harmless) addLog('LOW FUEL — scoop at Halcyon or dock at Kestrel.');
      }
    } else if (input.brake) {
      const f = Math.max(0, 1 - SHIP.brake * dt);
      ship.vx *= f; ship.vy *= f;
    } else {
      const f = Math.pow(SHIP.drag, dt);
      ship.vx *= f; ship.vy *= f;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Bounce softly off the edge of the charted system.
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 20) { ship.x = FIELD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 20) { ship.y = FIELD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // --- asteroids drift ---
    for (const a of asteroids) {
      if (!a.active) continue;
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.spin * dt;
      if (a.x < 10) { a.x = 10; a.vx = Math.abs(a.vx); }
      if (a.x > FIELD.width - 10) { a.x = FIELD.width - 10; a.vx = -Math.abs(a.vx); }
      if (a.y < 10) { a.y = 10; a.vy = Math.abs(a.vy); }
      if (a.y > FIELD.height - 10) { a.y = FIELD.height - 10; a.vy = -Math.abs(a.vy); }
    }

    if (harmless) return events;

    // --- star storm ---
    const dStar = dist(ship.x, ship.y, STORM.x, STORM.y);
    if (dStar < STORM.radius + SHIP.radius) {
      if (!state.stormWarned) { state.stormWarned = true; addLog('WARNING: solar storm — hull burning!'); }
      ship.hull -= STORM.damagePerSecond * dt;
      if (ship.hull <= 0) {
        ship.hull = 0; state.over = true; state.reason = 'Lost in the solar storm.';
        addLog('Ship lost in the solar storm.');
        return events | EVENT_OVER;
      }
    }

    // --- asteroid collisions and mining ---
    state.mineTimer -= dt;
    for (const a of asteroids) {
      if (!a.active) continue;
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.r + SHIP.radius) {
        if (ship.invulnerable === 0) {
          ship.hull -= ASTEROID.hitDamage;
          ship.invulnerable = ASTEROID.hitCooldown;
          // Bounce off the rock.
          const nx = (ship.x - a.x) / (d || 1);
          const ny = (ship.y - a.y) / (d || 1);
          ship.vx = nx * 140; ship.vy = ny * 140;
          addLog('Hull hit by an asteroid! -' + ASTEROID.hitDamage + ' hull.');
          events |= EVENT_HIT;
          if (ship.hull <= 0) {
            ship.hull = 0; state.over = true; state.reason = 'Hull shattered on an asteroid.';
            addLog('Hull shattered on an asteroid.');
            return events | EVENT_OVER;
          }
        }
      } else if (input.interact && a.ore > 0 && d < a.r + 52 && state.mineTimer <= 0) {
        a.ore -= 1;
        state.ore += 1;
        state.mineTimer = 0.5;
        events |= EVENT_MINE;
        if (a.ore === 0) { a.active = false; addLog('Asteroid mined out. Ore +' + ASTEROID.ore + ' total in hold.'); }
      }
    }

    // --- sites: survey, refuel, trade ---
    let inRange = -1;
    for (let i = 0; i < SITES.length; i += 1) {
      const s = SITES[i];
      const d = dist(ship.x, ship.y, s.x, s.y);
      if (d < s.radius + 60) {
        inRange = i;
        if (s.id === 'halcyon' && ship.fuel < 100) {
          ship.fuel = Math.min(100, ship.fuel + 22 * dt);
          if (ship.fuel >= 99.5) events |= EVENT_REFUEL;
        }
        if (!state.surveyed[i]) {
          if (state.surveyTarget !== i) { state.surveyTarget = i; state.surveyProgress = 0; }
          state.surveyProgress += dt;
          if (state.surveyProgress >= s.surveySeconds) {
            state.surveyed[i] = true;
            state.surveyProgress = 0;
            state.surveyTarget = -1;
            state.credits += s.bonus;
            addLog('Surveyed ' + s.name + '! +' + s.bonus + ' cr. ' + s.blurb);
            events |= EVENT_SURVEY;
            if (state.surveyed.every(Boolean) && state.credits >= WIN_CREDITS) {
              state.won = true;
              addLog('All 6 sites charted — the Belt is yours!');
              return events | EVENT_WIN;
            }
          }
        }
        if (s.id === 'kestrel' && input.interact) {
          if (state.ore > 0) {
            const gain = state.ore * ORE_PRICE;
            state.credits += gain;
            addLog('Sold ' + state.ore + ' ore at Kestrel. +' + gain + ' cr.');
            state.ore = 0;
            events |= EVENT_SELL;
          }
          if (ship.fuel < 100) { ship.fuel = 100; events |= EVENT_REFUEL; }
          if (ship.hull < SHIP.hull) ship.hull = Math.min(SHIP.hull, ship.hull + 30 * dt);
        }
        break;
      }
    }
    if (inRange === -1 && state.surveyTarget !== -1) { state.surveyTarget = -1; state.surveyProgress = 0; }

    // --- out of fuel: stranded ---
    if (ship.fuel <= 0 && speed < 8) {
      const nearRefuel = SITES.some((s) => (s.id === 'halcyon' || s.id === 'kestrel') && dist(ship.x, ship.y, s.x, s.y) < s.radius + 60);
      if (!nearRefuel) {
        state.stranded += dt;
        if (state.stranded > 3) {
          state.over = true; state.reason = 'Out of fuel, adrift in the dark.';
          addLog('Out of fuel, adrift in the dark.');
          return events | EVENT_OVER;
        }
      } else state.stranded = 0;
    } else state.stranded = 0;

    return events;
  }

  reset();
  return { state, reset, step, nearestUnsurveyed };
}
