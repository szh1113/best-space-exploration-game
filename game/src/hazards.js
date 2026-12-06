// Hazards for QELVARN: the drifting asteroid fields and the solar
// flare. Everything here is deterministic: every rock orbits its field
// on a fixed seeded path, so the fields are identical on every load
// and every screenshot. Nothing is left to Math.random.

import { ASTEROID_FIELDS, FLARE, SHIP } from './config.js';
import { mulberry32, range } from './random.js';

// Build the fields once per load. Each rock keeps a fixed orbit radius,
// starting angle and angular speed around its field's centre; its
// position at any moment is a pure function of the mission clock.
export function makeAsteroidFields() {
  return ASTEROID_FIELDS.map((f) => {
    const rng = mulberry32(f.seed);
    const rocks = [];
    for (let i = 0; i < f.count; i++) {
      const orbitR = range(rng, f.r * 0.18, f.r * 0.95);
      rocks.push({
        orbitR,
        angle0: rng() * Math.PI * 2,
        // Rocks further out drift slower, like real orbits.
        speed: range(rng, 0.05, 0.16) * (1 - orbitR / f.r / 2.5),
        size: range(rng, 6, 16),
        // A fixed jagged outline, drawn from the same seed every time.
        verts: Array.from({ length: 7 }, () => range(rng, 0.72, 1.25)),
        spin: range(rng, -0.5, 0.5),
      });
    }
    return { ...f, rocks };
  });
}

// Where one rock is at mission time t. The flare quickens the drift.
export function rockPosition(field, rock, t, flare) {
  const w = rock.speed * (flare ? FLARE.rockSpeedMult : 1);
  const a = rock.angle0 + w * t;
  return {
    x: field.x + Math.cos(a) * rock.orbitR,
    y: field.y + Math.sin(a) * rock.orbitR,
    rot: rock.angle0 + rock.spin * t,
  };
}

export function flareActive(state) {
  return !!state.flare;
}

// A rock clips the hull: lose fuel, bounce off, and log it. Returns the
// rock hit, or null. A short grace period after a hit keeps one rock
// from draining the tank in a single pass.
export function checkAsteroidHit(state, fields, clockText) {
  if (state.phase !== 'flying') return null;
  if (state.time < (state.hurtUntil || 0)) return null;
  const s = state.ship;
  for (const field of fields) {
    for (const rock of field.rocks) {
      const p = rockPosition(field, rock, state.time, state.flare);
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < rock.size + SHIP.radius) {
        // Bounce away from the rock and bleed speed.
        const nx = (s.x - p.x) / (d || 1);
        const ny = (s.y - p.y) / (d || 1);
        s.x = p.x + nx * (rock.size + SHIP.radius + 2);
        s.y = p.y + ny * (rock.size + SHIP.radius + 2);
        const inward = s.vx * nx + s.vy * ny;
        if (inward < 0) {
          s.vx -= inward * nx * 1.6;
          s.vy -= inward * ny * 1.6;
        }
        s.vx *= 0.6;
        s.vy *= 0.6;
        state.fuel = Math.max(0, state.fuel - SHIP.hitFuelCost);
        state.hurtUntil = state.time + SHIP.hitInvulnSec;
        state.hits = (state.hits || 0) + 1;
        return { field: field.name, rock: p, size: rock.size };
      }
    }
  }
  return null;
}
