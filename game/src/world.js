// The world of QELVARN: the starfield, the six worlds, the station and
// the ship's state. Pure data and rules — no drawing here.

import { MAP_W, MAP_H, FLARE, RELIC_TOTAL, SHIP, START, STATION, WORLDS } from './config.js';
import { mulberry32, range } from './random.js';

export function makeStarfield(seed, count) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    // Three depths: far dust, mid stars, and a few bright sparkle stars.
    const layer = rng() < 0.12 ? 2 : rng() < 0.45 ? 1 : 0;
    stars.push({
      x: rng() * MAP_W,
      y: rng() * MAP_H,
      r: layer === 2 ? range(rng, 1.6, 2.2) : layer === 1 ? range(rng, 1.0, 1.6) : range(rng, 0.5, 1.0),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
      layer,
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
  return WORLDS.map((w, i) => ({
    ...w,
    surveyed: false,
    shardTaken: false,
    // Deterministic pulse phase from the world's index, so the same
    // world always pulses the same way (no Math.random in world setup).
    pulse: (i * 1.7) % (Math.PI * 2),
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
    particles: [], // {x, y, vx, vy, life, maxLife, color, size}
    rings: [], // {x, y, r, life, maxLife, color}
    toast: null, // {text, until} transient hint shown above the dock prompt
    flare: false, // the solar flare: set when the fourth shard is aboard
    hits: 0, // asteroid strikes taken this run
    hurtUntil: 0, // mission time until which rock hits cannot hurt again
    burstSeed: 0, // counter seeding every burst, so effects stay deterministic
    cometSeen: false, // the comet's first crossing of this run, logged once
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

// Where the autopilot actually flies when the player clicks a point: if
// the click lands on or near a body, the target is a parking point at the
// body's edge (radius + 22), not the body's centre — the ship cannot
// reach the centre through collision, so aiming at it would burn fuel
// forever against the body's edge.
export function beaconTarget(state, x, y) {
  const bodies = [...state.worlds, state.station];
  for (const b of bodies) {
    const dx = x - b.x;
    const dy = y - b.y;
    const d = Math.hypot(dx, dy);
    if (d < b.r + 70) {
      let nx = dx / (d || 1);
      let ny = dy / (d || 1);
      if (d < 1) {
        // Clicked dead centre: approach from the ship's side.
        const sx = state.ship.x - b.x;
        const sy = state.ship.y - b.y;
        const sd = Math.hypot(sx, sy) || 1;
        nx = sx / sd;
        ny = sy / sd;
      }
      return { x: b.x + nx * (b.r + 22), y: b.y + ny * (b.r + 22) };
    }
  }
  return { x, y };
}
export function collideBodies(state) {
  const s = state.ship;
  const bodies = [...state.worlds, state.station];
  for (const b of bodies) {
    const dx = s.x - b.x;
    const dy = s.y - b.y;
    const d = Math.hypot(dx, dy);
    const min = b.r + SHIP.radius + 2;
    if (d < min && d > 0.001) {
      const nx = dx / d;
      const ny = dy / d;
      s.x = b.x + nx * min;
      s.y = b.y + ny * min;
      const inward = s.vx * nx + s.vy * ny;
      if (inward < 0) {
        s.vx -= inward * nx * 1.4;
        s.vy -= inward * ny * 1.4;
      }
    }
  }
}

// Visual-only feedback: a burst of sparks and an expanding ring. These
// never affect rules or scoring, only how a survey feels. The burst is
// seeded from a counter on the state, so the same survey always bursts
// the same way — no Math.random anywhere in the game.
export function spawnBurst(state, x, y, color) {
  state.burstSeed = (state.burstSeed || 0) + 1;
  const rng = mulberry32(0x9e3779b9 ^ Math.imul(state.burstSeed, 2654435761));
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const sp = 40 + rng() * 130;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.7 + rng() * 0.5,
      maxLife: 1.2,
      color: i % 3 === 0 ? '#ffffff' : color,
      size: 1.5 + rng() * 2.5,
    });
  }
  if (state.particles.length > 160) state.particles.splice(0, state.particles.length - 160);
  state.rings.push({ x, y, r: 8, life: 0.8, maxLife: 0.8, color });
}

export function updateEffects(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.max(0, 1 - 1.6 * dt);
    p.vy *= Math.max(0, 1 - 1.6 * dt);
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const r of state.rings) {
    r.r += 190 * dt;
    r.life -= dt;
  }
  state.rings = state.rings.filter((r) => r.life > 0);
}

export function showToast(state, text) {
  state.toast = { text, until: state.time + 2.4 };
}

export function surveyWorld(state, world, clockText) {
  world.surveyed = true;
  world.shardTaken = true;
  let gained = world.qorite;
  // Ondrell's deep signal: a bonus cache rides home with the shard.
  if (world.trait === 'deep cache') gained += 4;
  state.qorite += gained;
  state.shards += 1;
  logEntry(
    state,
    `${world.name} surveyed: +${gained} ${'Qorite'}, ${'Veyl shard'} recovered (${state.shards}/${RELIC_TOTAL})`,
    clockText,
  );
  // The fourth shard wakes the Reach's star: the solar flare begins,
  // and the run home plays under pressure.
  if (state.shards >= FLARE.shardsToTrigger && !state.flare) {
    state.flare = true;
    logEntry(
      state,
      'SOLAR FLARE — the Reach’s star is flaring. Oxygen burns faster; the rocks drift quicker.',
      clockText,
    );
    showToast(state, 'Solar flare! Oxygen burns faster — finish the survey and get home.');
  }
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
