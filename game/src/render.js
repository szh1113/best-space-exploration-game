// All drawing for QELVARN: one canvas, no images. The left side is the
// star map with the ship and the worlds; the right strip is the ship's
// console — resources, meters and the discovery log.

import {
  GAME_SUBTITLE,
  GAME_TITLE,
  MAP_H,
  MAP_W,
  PALETTE,
  PANEL_W,
  PANEL_X,
  RELIC_NAME,
  RELIC_TOTAL,
  RESOURCE_NAME,
  SHIP,
  SHIP_NAME,
  STATION_NAME,
  VIEW_H,
  VIEW_W,
} from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = '#131a33';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const f = Math.max(0, Math.min(1, frac));
  ctx.fillStyle = color;
  if (f > 0) {
    roundRect(ctx, x + 1, y + 1, Math.max(6, (w - 2) * f), h - 2, 3);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + h + 11);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y + h + 11);
}

export function drawSpace(ctx, sky, time) {
  const g = ctx.createLinearGradient(0, 0, 0, MAP_H);
  g.addColorStop(0, PALETTE.space1);
  g.addColorStop(1, PALETTE.space0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  const nebColors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (const n of sky.nebulae) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, nebColors[n.hue] + '55');
    rg.addColorStop(1, nebColors[n.hue] + '00');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const s of sky.stars) {
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.4 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffe9c4' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWorld(ctx, world, time) {
  const pulse = 1 + 0.05 * Math.sin(time * 2 + world.pulse);
  const glow = ctx.createRadialGradient(world.x, world.y, world.r * 0.4, world.x, world.y, world.r * 2.1);
  glow.addColorStop(0, world.glow + '44');
  glow.addColorStop(1, world.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = world.color;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r * pulse, 0, Math.PI * 2);
  ctx.fill();
  // terminator shading: the dark side of the world
  ctx.fillStyle = 'rgba(4,6,16,0.42)';
  ctx.beginPath();
  ctx.arc(world.x + world.r * 0.28, world.y - world.r * 0.12, world.r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  // a bright rim on the lit side
  ctx.strokeStyle = world.glow;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r * pulse, Math.PI * 0.7, Math.PI * 1.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (!world.surveyed) {
    ctx.strokeStyle = '#ffd166';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = '#7ce38b';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', world.x + world.r + 4, world.y - world.r - 2);
  }

  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(world.name, world.x, world.y + world.r + 8);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(world.kind, world.x, world.y + world.r + 24);
}

function drawStation(ctx, station, time) {
  const spin = time * 0.25;
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(spin);
  ctx.strokeStyle = '#9fb4ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, station.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#31406e';
  ctx.beginPath();
  ctx.arc(0, 0, station.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dfe6ff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * station.r * 0.55, Math.sin(a) * station.r * 0.55);
    ctx.lineTo(Math.cos(a) * station.r, Math.sin(a) * station.r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(STATION_NAME, station.x, station.y + station.r + 8);
}

function drawShip(ctx, ship) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const fg = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    fg.addColorStop(0, '#ffd166');
    fg.addColorStop(1, '#ff6b35');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 8);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#5a6cae';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(10, 10);
  ctx.lineTo(4, 7);
  ctx.lineTo(-4, 7);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, beacon, time) {
  const r = 8 + 3 * Math.sin(time * 5);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(beacon.x - 14, beacon.y);
  ctx.lineTo(beacon.x - 6, beacon.y);
  ctx.moveTo(beacon.x + 6, beacon.y);
  ctx.lineTo(beacon.x + 14, beacon.y);
  ctx.moveTo(beacon.x, beacon.y - 14);
  ctx.lineTo(beacon.x, beacon.y - 6);
  ctx.moveTo(beacon.x, beacon.y + 6);
  ctx.lineTo(beacon.x, beacon.y + 14);
  ctx.stroke();
}

function drawDockPrompt(ctx, state, near) {
  const label =
    near.kind === 'station'
      ? `Press E — dock at ${STATION_NAME}`
      : near.body.surveyed
        ? `${near.body.name} already surveyed`
        : `Press E — survey ${near.body.name}`;
  ctx.fillStyle = 'rgba(5,8,18,0.82)';
  const w = ctx.measureText(label).width + 90;
  roundRect(ctx, MAP_W / 2 - w / 2, MAP_H - 56, w, 34, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.5;
  roundRect(ctx, MAP_W / 2 - w / 2, MAP_H - 56, w, 34, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, MAP_W / 2, MAP_H - 38);
}

function drawPanel(ctx, state) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL_X, 0, PANEL_W, VIEW_H);
  ctx.fillStyle = PALETTE.panelLine;
  ctx.fillRect(PANEL_X, 0, 1, VIEW_H);

  let y = 22;
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SHIP CONSOLE', PANEL_X + 18, y);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`skiff ${SHIP_NAME}`, PANEL_X + 18, y + 17);

  y += 52;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(`${Math.floor(state.qorite)}`, PANEL_X + 18, y);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${RESOURCE_NAME} units`, PANEL_X + 88, y);

  y += 18;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 20px system-ui, sans-serif';
  const shardText = `${state.shards} / ${RELIC_TOTAL}`;
  ctx.fillText(shardText, PANEL_X + 18, y);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${RELIC_NAME}s recovered`, PANEL_X + 82, y);

  y += 34;
  const fuelColor = state.fuel > 30 ? PALETTE.good : state.fuel > 12 ? PALETTE.warn : PALETTE.bad;
  bar(ctx, PANEL_X + 18, y, PANEL_W - 36, 10, state.fuel / 100, fuelColor, 'FUEL', `${Math.ceil(state.fuel)}%`);
  y += 44;
  const oxyColor = state.oxygen > 30 ? '#7fc4e8' : state.oxygen > 12 ? PALETTE.warn : PALETTE.bad;
  bar(ctx, PANEL_X + 18, y, PANEL_W - 36, 10, state.oxygen / 100, oxyColor, 'OXYGEN', `${Math.ceil(state.oxygen)}%`);

  y += 48;
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('DISCOVERY LOG', PANEL_X + 18, y);
  ctx.fillStyle = PALETTE.faint;
  ctx.font = '11px system-ui, sans-serif';
  const clock = state.clockText || 'T+00:00';
  ctx.textAlign = 'right';
  ctx.fillText(clock, PANEL_X + PANEL_W - 18, y);
  ctx.textAlign = 'left';

  y += 12;
  ctx.fillStyle = PALETTE.logLine;
  ctx.fillRect(PANEL_X + 18, y, PANEL_W - 36, 1);
  y += 16;
  ctx.font = '12px system-ui, sans-serif';
  if (state.log.length === 0) {
    ctx.fillStyle = PALETTE.faint;
    ctx.fillText('Nothing found yet. Fly to a world', PANEL_X + 18, y);
    ctx.fillText('and press E to survey it.', PANEL_X + 18, y + 16);
  } else {
    for (const entry of state.log) {
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(entry.time, PANEL_X + 18, y);
      ctx.fillStyle = PALETTE.text;
      wrapText(ctx, entry.text, PANEL_X + 76, y, PANEL_W - 94, 15);
      y += 30;
      if (y > VIEW_H - 130) break;
    }
  }

  y = VIEW_H - 108;
  ctx.fillStyle = PALETTE.logLine;
  ctx.fillRect(PANEL_X + 18, y, PANEL_W - 36, 1);
  y += 18;
  ctx.fillStyle = PALETTE.faint;
  ctx.font = '11.5px system-ui, sans-serif';
  const lines = [
    'W A S D / arrows — fly',
    'Click map — set nav beacon',
    'E — survey / dock    P — pause',
    'R — restart    M — mute',
  ];
  for (const line of lines) {
    ctx.fillText(line, PANEL_X + 18, y);
    y += 16;
  }

  const goal =
    state.shards >= RELIC_TOTAL
      ? 'Return to Halvek Station to finish the survey.'
      : `Recover ${RELIC_TOTAL - state.shards} more ${RELIC_NAME}${RELIC_TOTAL - state.shards === 1 ? '' : 's'}, then return home.`;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'italic 11.5px system-ui, sans-serif';
  wrapText(ctx, 'Objective: ' + goal, PANEL_X + 18, VIEW_H - 26, PANEL_W - 36, 14);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,6,16,0.72)';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.fillStyle = accent || PALETTE.text;
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, MAP_W / 2, MAP_H / 2 - 60);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  let y = MAP_H / 2 - 16;
  for (const line of lines) {
    ctx.fillText(line, MAP_W / 2, y);
    y += 26;
  }
}

export function drawTitle(ctx, state) {
  overlay(ctx, GAME_TITLE, [
    GAME_SUBTITLE,
    '',
    `Pilot the survey skiff ${SHIP_NAME} across the Reach.`,
    `Survey all six worlds, recover ${RELIC_TOTAL} ${RELIC_NAME}s,`,
    'and bring them home to Halvek Station.',
    '',
    'Press ENTER or click to launch',
    'W A S D / arrows to fly · click the map to set a nav beacon · E to survey',
  ], PALETTE.accent);
}

export function drawPaused(ctx) {
  overlay(ctx, 'PAUSED', ['Press P to keep flying.', 'R restarts the survey.'], PALETTE.text);
}

export function drawEnd(ctx, state) {
  if (state.phase === 'won') {
    overlay(ctx, 'SURVEY COMPLETE', [
      state.endReason,
      '',
      `${RESOURCE_NAME} banked: ${Math.floor(state.qorite)} units · ${RELIC_NAME}s: ${state.shards}/${RELIC_TOTAL}`,
      '',
      'Press R to survey the Reach again.',
    ], PALETTE.good);
  } else {
    overlay(ctx, 'MISSION LOST', [
      state.endReason,
      '',
      `${RESOURCE_NAME} banked: ${Math.floor(state.qorite)} units · ${RELIC_NAME}s: ${state.shards}/${RELIC_TOTAL}`,
      '',
      'Press R to try the survey again.',
    ], PALETTE.bad);
  }
}

export function drawSurveyProgress(ctx, state) {
  if (!state.survey) return;
  const { world, done, total } = state.survey;
  const w = 360;
  const x = MAP_W / 2 - w / 2;
  const y = 24;
  ctx.fillStyle = 'rgba(5,8,18,0.85)';
  roundRect(ctx, x, y, w, 52, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 52, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Surveying ${world.name} — ${world.kind}`, MAP_W / 2, y + 15);
  bar(ctx, x + 16, y + 30, w - 32, 8, done / total, PALETTE.accent, '', '');
}

export function drawFrame(ctx, game) {
  const { state, sky } = game;
  drawSpace(ctx, sky, state.time);
  for (const world of state.worlds) drawWorld(ctx, world, state.time);
  drawStation(ctx, state.station, state.time);
  if (state.beacon) drawBeacon(ctx, state.beacon, state.time);
  drawShip(ctx, state.ship);

  if (state.phase === 'flying') {
    const near = game.nearBody;
    if (near) drawDockPrompt(ctx, state, near);
  }
  if (state.phase === 'surveying') drawSurveyProgress(ctx, state);

  drawPanel(ctx, state);

  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx);
  if (state.phase === 'won' || state.phase === 'lost') drawEnd(ctx, state);
}

export { SHIP };
