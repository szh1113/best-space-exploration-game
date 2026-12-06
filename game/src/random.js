// Seeded randomness for QELVARN: the starfield, nebula blobs, planet
// detail and every effect burst are drawn from fixed seeds, so every
// load (and every screenshot) shows the same sky and the same bursts.
// There is no Math.random anywhere in the game.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// A clock string for the discovery log, e.g. "T+04:12".
export function missionClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return 'T+' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
