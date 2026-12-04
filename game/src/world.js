// The world of QELVARN: the starfield, the six worlds, the station and
// the ship's state. Pure data and rules — no drawing here.

import { MAP_W, MAP_H, RELIC_TOTAL, SHIP, START, STATION, WORLDS } from './config.js';
import { mulberry32, range } from './random.js';

export function makeStarfield(seed, count) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * MAP_W,
      y: rng() * MAP_H,
      r: range(rng, 0.5, 1.8),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rng() * MAP_W,
      y: rng() * MAP_H,
      r: range(rng, 90, 220),
      hue: i % 3,
    });
  }
  return { stars, nebulae };
}

export function makeWorlds() {
  return WORLDS.map((w) => ({
    ...w,
    surveyed: false,
    shardTaken: false,
    pulse: Math.random() * Math.PI * 2,
  }));
}

export function makeShip() {
  return {
    x: STATION.x,
    y: STATION.y + 90,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
  };
}

// The whole game state. `phase` is one of: title, flying, surveying,
// docked, won, lost.
export function makeState() {
  return {
    phase: 'title',
    time: 0,
    ship: makeShip(),
    worlds: makeWorlds(),
    station: { ...STATION },
    fuel: START.fuel,
    oxygen: START.oxygen,
    qorite: START.qorite,
    shards: START.shards,
    log: [],
    beacon: null, // {x, y} set by a mouse click; the autopilot flies to it
    survey: null, // {world, done, total} while a survey runs
    dockedAt: null, // 'station' or a world name while docked
    endReason: '',
    muted: false,
  };
}

export function logEntry(state, text, clockText) {
  state.log.unshift({ time: clockText, text });
  if (state.log.length > 9) state.log.length = 9;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function nearestBody(state) {
  const s = state.ship;
  let best = null;
  let bestD = Infinity;
  for (const w of state.worlds) {
    const d = distance(s.x, s.y, w.x, w.y) - w.r;
    if (d < bestD) {
      bestD = d;
      best = { kind: 'world', body: w, gap: d };
    }
  }
  const sd = distance(s.x, s.y, state.station.x, state.station.y) - state.station.r;
  if (sd < bestD) {
    bestD = sd;
    best = { kind: 'station', body: state.station, gap: sd };
  }
  return best;
}

export function canDock(state) {
  if (state.phase !== 'flying') return null;
  const near = nearestBody(state);
  if (near && near.gap <= SHIP.dockRadius) return near;
  return null;
}

export function surveyWorld(state, world, clockText) {
  world.surveyed = true;
  world.shardTaken = true;
  state.qorite += world.qorite;
  state.shards += 1;
  logEntry(
    state,
    `${world.name} surveyed: +${world.qorite} ${'Qorite'}, ${'Veyl shard'} recovered (${state.shards}/${RELIC_TOTAL})`,
    clockText,
  );
}

export function refuel(state, clockText) {
  if (state.qorite < SHIP.refuelCost) return false;
  state.qorite -= SHIP.refuelCost;
  state.fuel = START.fuel;
  state.oxygen = START.oxygen;
  logEntry(state, `${'Halvek Station'}: refuelled and re-oxygenated (−${SHIP.refuelCost} Qorite)`, clockText);
  return true;
}

export function checkEnd(state, clockText) {
  if (state.shards >= RELIC_TOTAL && state.dockedAt === 'station') {
    state.phase = 'won';
    state.endReason = 'All six Veyl shards recovered — the Reach is charted.';
    logEntry(state, 'All six Veyl shards secured. Survey complete.', clockText);
    return;
  }
  if (state.fuel <= 0) {
    state.phase = 'lost';
    state.endReason = 'Fuel exhausted — the Vexlyn drifts, cold and quiet.';
    logEntry(state, 'Fuel exhausted. The skiff is adrift.', clockText);
    return;
  }
  if (state.oxygen <= 0) {
    state.phase = 'lost';
    state.endReason = 'Oxygen depleted — the crew sealed the cabin and waited.';
    logEntry(state, 'Oxygen depleted.', clockText);
  }
}
