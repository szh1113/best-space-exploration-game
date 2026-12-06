// Deterministic screenshot presets for QELVARN. A `?shot=` query picks a
// staged moment of the game so the screenshots are real renders of the
// game's own code: start, mid-flight, surveying, and the win screen.
// Nothing here is shown to the player in normal play.

import { RELIC_TOTAL, STATION_NAME } from './config.js';
import { beaconTarget, logEntry } from './world.js';

function stageLog(state, entries) {
  for (const [time, text] of entries) logEntry(state, text, time);
}

export function applyShot(state, shot) {
  if (!shot) return false;
  if (shot === 'start') {
    state.phase = 'title';
    return true;
  }
  if (shot === 'play') {
    state.phase = 'flying';
    state.time = 252;
    state.clockText = 'T+04:12';
    state.ship.x = 330;
    state.ship.y = 250;
    state.ship.angle = -0.6;
    state.ship.vx = 40;
    state.ship.vy = -18;
    state.ship.thrusting = true;
    state.qorite = 42;
    state.fuel = 68;
    state.oxygen = 81;
    state.shards = 2;
    state.worlds[0].surveyed = true;
    state.worlds[0].shardTaken = true;
    state.worlds[1].surveyed = true;
    state.worlds[1].shardTaken = true;
    const target = beaconTarget(state, 480, 110);
    state.beacon = { x: 480, y: 110, tx: target.x, ty: target.y };
    stageLog(state, [
      ['T+04:12', 'Zelphine surveyed: +14 Qorite, Veyl shard recovered (2/6)'],
      ['T+02:47', 'Vornak surveyed: +18 Qorite, Veyl shard recovered (1/6)'],
      ['T+00:00', `Launched from ${STATION_NAME} into the Reach.`],
    ]);
    return true;
  }
  if (shot === 'scan') {
    state.phase = 'surveying';
    state.time = 318;
    state.clockText = 'T+05:18';
    state.ship.x = 285;
    state.ship.y = 465;
    state.ship.angle = Math.PI * 0.75;
    state.ship.thrusting = false;
    state.qorite = 64;
    state.fuel = 54;
    state.oxygen = 74;
    state.shards = 3;
    state.worlds[0].surveyed = true;
    state.worlds[0].shardTaken = true;
    state.worlds[1].surveyed = true;
    state.worlds[1].shardTaken = true;
    state.worlds[2].surveyed = true;
    state.worlds[2].shardTaken = true;
    state.survey = { world: state.worlds[3], done: 0.96, total: state.worlds[3].surveySeconds };
    stageLog(state, [
      ['T+05:18', 'Kryllix surveyed: +22 Qorite, Veyl shard recovered (3/6)'],
      ['T+04:12', 'Zelphine surveyed: +14 Qorite, Veyl shard recovered (2/6)'],
      ['T+02:47', 'Vornak surveyed: +18 Qorite, Veyl shard recovered (1/6)'],
    ]);
    return true;
  }
  if (shot === 'win') {
    state.phase = 'won';
    state.time = 742;
    state.clockText = 'T+12:22';
    state.ship.x = 480;
    state.ship.y = 430;
    state.ship.angle = -Math.PI / 2;
    state.qorite = 118;
    state.fuel = 41;
    state.oxygen = 58;
    state.shards = RELIC_TOTAL;
    for (const w of state.worlds) {
      w.surveyed = true;
      w.shardTaken = true;
    }
    state.dockedAt = 'station';
    state.endReason = 'All six Veyl shards recovered — the Reach is charted.';
    stageLog(state, [
      ['T+12:22', 'All six Veyl shards secured. Survey complete.'],
      ['T+11:03', 'Ravok surveyed: +26 Qorite, Veyl shard recovered (6/6)'],
      ['T+09:41', 'Pellux surveyed: +12 Qorite, Veyl shard recovered (5/6)'],
      ['T+07:26', 'Ondrell surveyed: +16 Qorite, Veyl shard recovered (4/6)'],
    ]);
    return true;
  }
  return false;
}
