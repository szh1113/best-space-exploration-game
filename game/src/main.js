// QELVARN — game loop and rules: flying, autopilot, docking, surveying,
// winning and losing. The render module draws; this module decides.

import { MAP_H, MAP_W, RELIC_TOTAL, SHIP, STATION_NAME, VIEW_H, VIEW_W } from './config.js';
import { makeStarfield } from './world.js';
import {
  canDock,
  checkEnd,
  logEntry,
  makeState,
  nearestBody,
  refuel,
  surveyWorld,
} from './world.js';
import { missionClock } from './random.js';
import { attachInput, consumeClick, keyDown, makeInput } from './input.js';
import { drawFrame } from './render.js';
import {
  playClick,
  playDock,
  playLose,
  playShard,
  playSurvey,
  playWin,
  setMuted,
  setThrustSound,
  unlockAudio,
  makeAudio,
} from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const audio = makeAudio();
const input = makeInput();
let state = makeState();
const sky = makeStarfield(seed, 230);
const game = { state, sky, nearBody: null };
let frozen = false; // a ?shot= preset: render the staged moment, never advance
let wasWon = false;
let wasLost = false;

function launch() {
  state.phase = 'flying';
  state.dockedAt = null;
  logEntry(state, `Launched from ${STATION_NAME} into the Reach.`, missionClock(state.time));
  playClick(audio);
}

function restart() {
  const muted = state.muted;
  state = makeState();
  state.muted = muted;
  game.state = state;
  game.nearBody = null;
  frozen = false;
  wasWon = false;
  wasLost = false;
  launch();
}

function togglePause() {
  if (state.phase === 'flying' || state.phase === 'surveying' || state.phase === 'docked') {
    state.pausedFrom = state.phase;
    state.phase = 'paused';
    setThrustSound(audio, false);
  } else if (state.phase === 'paused') {
    state.phase = state.pausedFrom || 'flying';
  }
}

function tryDock() {
  const near = canDock(state);
  if (!near) return;
  unlockAudio(audio);
  if (near.kind === 'station') {
    state.phase = 'docked';
    state.dockedAt = 'station';
    playDock(audio);
    checkEnd(state, missionClock(state.time));
    if (state.phase === 'won') playWin(audio);
    return;
  }
  const world = near.body;
  if (world.surveyed) return;
  state.phase = 'surveying';
  state.survey = { world, done: 0, total: SHIP.surveySeconds };
  playSurvey(audio);
}

function onKey(code) {
  unlockAudio(audio);
  if (code === 'Enter') {
    if (state.phase === 'title') launch();
    return;
  }
  if (code === 'KeyM') {
    state.muted = !state.muted;
    setMuted(audio, state.muted);
    return;
  }
  if (code === 'KeyR') {
    if (state.phase !== 'title') restart();
    return;
  }
  if (code === 'KeyP') {
    if (state.phase === 'flying' || state.phase === 'surveying' || state.phase === 'docked' || state.phase === 'paused') {
      togglePause();
    }
    return;
  }
  if (code === 'KeyE') {
    if (state.phase === 'flying') {
      tryDock();
    } else if (state.phase === 'docked') {
      if (refuel(state, missionClock(state.time))) {
        playDock(audio);
      }
      state.phase = 'flying';
      state.dockedAt = null;
    }
  }
}

attachInput(input, canvas, onKey);

function handleClick() {
  const click = consumeClick(input);
  if (!click) return;
  unlockAudio(audio);
  if (state.phase === 'title') {
    launch();
    return;
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    restart();
    return;
  }
  if (state.phase !== 'flying') return;
  if (click.x > MAP_W) return; // clicks on the console do nothing
  playClick(audio);
  state.beacon = { x: click.x, y: click.y };
}

function update(dt) {
  state.time += dt;
  state.clockText = missionClock(state.time);
  handleClick();

  if (state.phase === 'surveying' && state.survey) {
    state.survey.done += dt;
    if (state.survey.done >= state.survey.total) {
      const world = state.survey.world;
      state.survey = null;
      state.phase = 'flying';
      surveyWorld(state, world, missionClock(state.time));
      playShard(audio);
    }
    return;
  }

  if (state.phase !== 'flying') {
    if (state.phase === 'won' && !wasWon) {
      wasWon = true;
      playWin(audio);
    }
    if (state.phase === 'lost' && !wasLost) {
      wasLost = true;
      playLose(audio);
    }
    return;
  }

  const ship = state.ship;
  const turnLeft = keyDown(input, 'ArrowLeft', 'KeyA');
  const turnRight = keyDown(input, 'ArrowRight', 'KeyD');
  const thrustKey = keyDown(input, 'ArrowUp', 'KeyW');
  const brakeKey = keyDown(input, 'ArrowDown', 'KeyS');
  const manual = turnLeft || turnRight || thrustKey || brakeKey;
  if (manual) state.beacon = null;

  // Autopilot: steer toward the beacon and thrust when lined up.
  let thrusting = false;
  if (state.beacon && !manual) {
    const dx = state.beacon.x - ship.x;
    const dy = state.beacon.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) {
      state.beacon = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-SHIP.turn, Math.min(SHIP.turn, diff * 4));
      ship.angle += turn * dt;
      thrusting = Math.abs(diff) < 0.6 && state.fuel > 0;
    }
  }

  if (turnLeft) ship.angle -= SHIP.turn * dt;
  if (turnRight) ship.angle += SHIP.turn * dt;
  if (thrustKey && state.fuel > 0) thrusting = true;

  if (thrusting && state.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelPerThrustSec * dt);
  }
  if (brakeKey) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }

  ship.thrusting = thrusting;
  setThrustSound(audio, thrusting && !state.muted);

  const damp = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 12) { ship.x = 12; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > MAP_W - 12) { ship.x = MAP_W - 12; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 12) { ship.y = 12; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > MAP_H - 12) { ship.y = MAP_H - 12; ship.vy = -Math.abs(ship.vy) * 0.4; }

  state.oxygen = Math.max(0, state.oxygen - SHIP.oxygenPerSec * dt);
  game.nearBody = nearestBody(state);
  const near = game.nearBody;
  game.nearBody = near && near.gap <= SHIP.dockRadius ? near : null;
  checkEnd(state, missionClock(state.time));
}

function drawDockedBox() {
  const w = 430;
  const x = MAP_W / 2 - w / 2;
  const y = MAP_H / 2 - 70;
  ctx.fillStyle = 'rgba(5,8,18,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 140, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 140, 10);
  ctx.stroke();
  ctx.fillStyle = '#dfe6ff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Docked at ${STATION_NAME}`, MAP_W / 2, y + 34);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#8b96c2';
  const afford = state.qorite >= SHIP.refuelCost;
  ctx.fillText(
    afford
      ? `Press E — refuel and re-oxygenate (−${SHIP.refuelCost} Qorite)`
      : `Refuel costs ${SHIP.refuelCost} Qorite — you hold ${Math.floor(state.qorite)}. Press E to launch.`,
    MAP_W / 2,
    y + 66,
  );
  ctx.fillStyle = '#8b96c2';
  ctx.fillText(
    state.shards >= RELIC_TOTAL
      ? 'All six shards are aboard. The survey is done.'
      : `${RELIC_TOTAL - state.shards} ${RELIC_TOTAL - state.shards === 1 ? 'shard' : 'shards'} still out there.`,
    MAP_W / 2,
    y + 96,
  );
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) update(dt);
  state.clockText = missionClock(state.time);
  drawFrame(ctx, game);
  if (state.phase === 'docked') drawDockedBox();
  requestAnimationFrame(frame);
}

// A staged screenshot moment renders exactly as staged and never advances.
if (shotName && applyShot(state, shotName)) {
  frozen = true;
  state.clockText = missionClock(state.time);
  if (shotName === 'win') wasWon = true;
}

requestAnimationFrame(frame);

// Surface load errors in the title so a headless check can see them.
window.addEventListener('error', (event) => {
  document.title = 'QELVARN ERROR: ' + event.message;
});
