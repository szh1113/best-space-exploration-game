// All drawing for QELVARN: one canvas, no images. The left side is the
// star map with the ship and the worlds; the right strip is the ship's
// console — resources, meters and the discovery log.
//
// Every world is drawn with seeded, per-kind surface detail (lava rivers,
// ice cracks, storm bands, wave arcs, dunes, ruins) so the map reads as
// six distinct places, not six flat discs. All detail is deterministic:
// the same seed always draws the same world.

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
import { mulberry32 } from './random.js';
import { rockPosition } from './hazards.js';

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

// A stable seed from a world's name, so its surface never changes.
function nameSeed(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function clipDisc(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
}

export function drawSpace(ctx, sky, time, ship) {
  const g = ctx.createLinearGradient(0, 0, MAP_W * 0.3, MAP_H);
  g.addColorStop(0, PALETTE.space1);
  g.addColorStop(0.55, '#070b1a');
  g.addColorStop(1, PALETTE.space0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  // Nebulae drift almost imperceptibly with the mission clock, so the
  // sky is never a frozen backdrop. The drift is a pure function of
  // time, so every load shows the same sky at the same moment.
  const nebColors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (let i = 0; i < sky.nebulae.length; i++) {
    const n = sky.nebulae[i];
    const nx = n.x + 10 * Math.sin(time * 0.008 + i * 2.1);
    const ny = n.y + 8 * Math.cos(time * 0.006 + i * 1.7);
    const rg = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
    rg.addColorStop(0, nebColors[n.hue] + '66');
    rg.addColorStop(1, nebColors[n.hue] + '00');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(nx, ny, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three depths of stars: far dust, mid stars, and a few bright ones
  // with a sparkle cross so the sky has depth instead of flat dots.
  // Each layer parallaxes against the ship's position — the far dust
  // barely moves, the bright stars slide — so flying feels like moving
  // through space instead of over a picture of it.
  const parallax = [0.015, 0.035, 0.07];
  const ox = ship ? ship.x - MAP_W / 2 : 0;
  const oy = ship ? ship.y - MAP_H / 2 : 0;
  for (const s of sky.stars) {
    const px = (((s.x - ox * parallax[s.layer]) % MAP_W) + MAP_W) % MAP_W;
    const py = (((s.y - oy * parallax[s.layer]) % MAP_H) + MAP_H) % MAP_H;
    const a = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(time * 1.4 + s.tw));
    ctx.globalAlpha = a * (s.layer === 2 ? 1 : s.layer === 1 ? 0.75 : 0.5);
    ctx.fillStyle = s.warm ? '#ffe9c4' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
    if (s.layer === 2) {
      const sp = s.r * 4;
      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = s.warm ? '#ffe9c4' : '#cfe0ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - sp, py);
      ctx.lineTo(px + sp, py);
      ctx.moveTo(px, py - sp);
      ctx.lineTo(px, py + sp);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// The asteroid fields: jagged rocks drifting on fixed orbits, each field
// ringed faintly and named so the player reads the danger before flying
// into it.
function drawAsteroids(ctx, fields, time, flare) {
  for (const field of fields) {
    ctx.strokeStyle = 'rgba(200,180,140,0.14)';
    ctx.setLineDash([3, 9]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(field.x, field.y, field.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const rock of field.rocks) {
      const p = rockPosition(field, rock, time, flare);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = '#6b6258';
      ctx.strokeStyle = '#9a8d7a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i++) {
        const a = (i / rock.verts.length) * Math.PI * 2;
        const rr = rock.size * rock.verts[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(220,205,180,0.25)';
      ctx.beginPath();
      ctx.arc(-rock.size * 0.25, -rock.size * 0.3, rock.size * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // The field name, drawn last on its own dark pill so drifting rocks
    // can never cover it.
    ctx.font = '600 10px system-ui, sans-serif';
    const label = field.name.toUpperCase();
    const lw = ctx.measureText(label).width + 14;
    const lx = field.x - lw / 2;
    const ly = field.y - field.r - 18;
    ctx.fillStyle = 'rgba(5,8,18,0.65)';
    roundRect(ctx, lx, ly, lw, 15, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,180,140,0.75)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, field.x, ly + 8);
  }
}

// A hot red-orange edge glow while the solar flare is on, so the danger
// reads at a glance even before the player looks at the meters.
function drawFlare(ctx, state) {
  if (!state.flare) return;
  const g = ctx.createRadialGradient(
    MAP_W / 2, MAP_H / 2, MAP_H * 0.42,
    MAP_W / 2, MAP_H / 2, MAP_H * 0.78,
  );
  g.addColorStop(0, 'rgba(255,80,40,0)');
  g.addColorStop(1, 'rgba(255,80,40,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  if (state.phase === 'flying' || state.phase === 'surveying' || state.phase === 'docked') {
    ctx.fillStyle = 'rgba(5,8,18,0.85)';
    roundRect(ctx, MAP_W / 2 - 190, 8, 380, 26, 7);
    ctx.fill();
    ctx.strokeStyle = '#ff6b4a';
    ctx.lineWidth = 1.5;
    roundRect(ctx, MAP_W / 2 - 190, 8, 380, 26, 7);
    ctx.stroke();
    ctx.fillStyle = '#ff8a6b';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SOLAR FLARE — oxygen draining fast', MAP_W / 2, 22);
  }
}

function drawCraters(ctx, rng, x, y, r, count, dark, rim) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * r * 0.62;
    const cx = x + Math.cos(a) * d;
    const cy = y + Math.sin(a) * d;
    const cr = r * (0.08 + rng() * 0.12);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawSurface(ctx, world) {
  const rng = mulberry32(nameSeed(world.name));
  const { x, y, r } = world;
  clipDisc(ctx, x, y, r);
  if (world.kind === 'ember world') {
    // Slow lava rivers glowing through dark basalt.
    for (let i = 0; i < 4; i++) {
      const y0 = y - r + (i + 0.5) * ((2 * r) / 4) + (rng() - 0.5) * 8;
      ctx.strokeStyle = '#ff7a2a';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2.5 + rng() * 2;
      ctx.beginPath();
      let yy = y0;
      ctx.moveTo(x - r, yy);
      for (let px = x - r; px <= x + r; px += r / 4) {
        yy += (rng() - 0.5) * r * 0.28;
        ctx.lineTo(px, yy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawCraters(ctx, rng, x, y, r, 4, 'rgba(20,8,4,0.55)', 'rgba(255,150,80,0.5)');
  } else if (world.kind === 'ice world') {
    // Bright cap and a web of cracks.
    ctx.fillStyle = 'rgba(230,248,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.72, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,242,255,0.8)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      let cx = x + (rng() - 0.5) * r * 1.2;
      let cy = y + (rng() - 0.5) * r * 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 3; j++) {
        cx += (rng() - 0.5) * r * 0.7;
        cy += (rng() - 0.5) * r * 0.7;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (world.kind === 'storm world') {
    // Bands of cloud that curve across the disc.
    for (let i = 0; i < 5; i++) {
      const by = y - r + (i + 0.5) * ((2 * r) / 5);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(230,220,255,0.4)' : 'rgba(40,25,80,0.4)';
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      ctx.moveTo(x - r, by);
      ctx.quadraticCurveTo(x, by + (rng() - 0.5) * r * 0.5, x + r, by + (rng() - 0.5) * r * 0.3);
      ctx.stroke();
    }
    // The great storm eye.
    ctx.fillStyle = 'rgba(240,230,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.25, y + r * 0.15, r * 0.3, r * 0.18, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(90,60,160,0.6)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.25, y + r * 0.15, r * 0.16, r * 0.09, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (world.kind === 'ocean world') {
    // Wave arcs and a bright shallow shelf.
    ctx.fillStyle = 'rgba(190,255,230,0.25)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y + r * 0.45, r * 0.62, r * 0.3, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,255,240,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const wy = y - r * 0.5 + i * r * 0.36;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.85, wy);
      ctx.quadraticCurveTo(x - r * 0.2, wy - 5, x + r * 0.4, wy);
      ctx.quadraticCurveTo(x + r * 0.7, wy + 5, x + r * 0.9, wy);
      ctx.stroke();
    }
  } else if (world.kind === 'dust world') {
    // Dune ridges and scattered craters.
    ctx.strokeStyle = 'rgba(90,60,20,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const dy = y - r * 0.6 + i * r * 0.42;
      ctx.beginPath();
      ctx.moveTo(x - r, dy);
      ctx.quadraticCurveTo(x, dy - r * 0.16, x + r, dy);
      ctx.stroke();
    }
    drawCraters(ctx, rng, x, y, r, 5, 'rgba(80,55,20,0.5)', 'rgba(255,230,170,0.45)');
  } else {
    // ruin world: dead arches and broken blocks.
    ctx.fillStyle = 'rgba(30,40,50,0.55)';
    for (let i = 0; i < 3; i++) {
      const bx = x - r * 0.7 + i * r * 0.55 + (rng() - 0.5) * 6;
      const by = y - r * 0.4 + (rng() - 0.5) * r * 0.6;
      const bw = r * 0.22;
      const bh = r * (0.5 + rng() * 0.4);
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(240,245,250,0.35)';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = 'rgba(30,40,50,0.55)';
    }
    drawCraters(ctx, rng, x, y, r, 4, 'rgba(25,35,45,0.5)', 'rgba(230,240,245,0.4)');
  }
  ctx.restore();
}

function drawWorld(ctx, world, time, opts) {
  const noLabels = opts && opts.noLabels;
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
  drawSurface(ctx, world);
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
  // and a faint full-circle atmosphere, so the world glows against the
  // dark even on its night side.
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r * pulse + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (!world.surveyed && !noLabels) {
    // The gold dashed ring marks a world that still holds a shard —
    // drawn with a soft outer glow first so it reads brighter.
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd166';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (world.surveyed && !noLabels) {
    ctx.fillStyle = '#7ce38b';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✓', world.x + world.r + 4, world.y - world.r - 2);
  }

  if (!noLabels) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(world.name, world.x, world.y + world.r + 8);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(world.kind, world.x, world.y + world.r + 24);
    // The world's survey trait, one line under the kind: the depth of
    // each world reads at a glance, before the player ever clicks it.
    ctx.fillStyle = '#9aa5cf';
    ctx.font = 'italic 11px system-ui, sans-serif';
    ctx.fillText(world.traitText, world.x, world.y + world.r + 39);
  }
}

function drawStation(ctx, station, time) {
  const spin = time * 0.25;
  // Solar wings, fixed to the map so the station reads as a structure.
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.fillStyle = '#2a3a6e';
  ctx.strokeStyle = '#7f9de0';
  ctx.lineWidth = 1.5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.rect(side * station.r - (side < 0 ? 34 : 0), -8, 34, 16);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * station.r * 0.55, 0);
    ctx.lineTo(side * (station.r + 2), 0);
    ctx.stroke();
  }
  // Blinking docking light.
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255,209,102,${0.4 + 0.6 * blink})`;
  ctx.beginPath();
  ctx.arc(0, -station.r - 6, 3, 0, Math.PI * 2);
  ctx.fill();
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

function drawShip(ctx, ship, time) {
  // Exhaust trail: a fading train of sparks behind the ship while
  // thrusting, so speed reads at a glance. Seven sparks, longer and
  // brighter than before — the trail should read in a still frame.
  if (ship.thrusting) {
    const bx = ship.x - Math.cos(ship.angle) * 14;
    const by = ship.y - Math.sin(ship.angle) * 14;
    for (let i = 0; i < 7; i++) {
      const t = (time * 7 + i * 0.14) % 1;
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.fillStyle = i === 0 ? '#ffd166' : '#ff8a3c';
      ctx.beginPath();
      ctx.arc(bx - Math.cos(ship.angle) * t * 56, by - Math.sin(ship.angle) * t * 56, 4.5 - t * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine glow.
  if (ship.thrusting) {
    const flick = 13 + 5 * Math.sin(time * 31);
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
  // Hull: a survey skiff with swept wings, a gold canopy and a spine.
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#5a6cae';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(6, -6);
  ctx.lineTo(13, 9);
  ctx.lineTo(6, 7);
  ctx.lineTo(4, 11);
  ctx.lineTo(-4, 11);
  ctx.lineTo(-6, 7);
  ctx.lineTo(-13, 9);
  ctx.lineTo(-6, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#8fa3d8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.ellipse(0, -5, 3.2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, beacon, ship, time) {
  // A dotted nav line from the ship to the beacon's parking point, with
  // the distance. The parking point sits at the body's edge, where the
  // ship can actually stop.
  const bx = beacon.tx !== undefined ? beacon.tx : beacon.x;
  const by = beacon.ty !== undefined ? beacon.ty : beacon.y;
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.setLineDash([2, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);
  const r = 8 + 3 * Math.sin(time * 5);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - 14, by);
  ctx.lineTo(bx - 6, by);
  ctx.moveTo(bx + 6, by);
  ctx.lineTo(bx + 14, by);
  ctx.moveTo(bx, by - 14);
  ctx.lineTo(bx, by - 6);
  ctx.moveTo(bx, by + 6);
  ctx.lineTo(bx, by + 14);
  ctx.stroke();
  // The distance rides the middle of the nav line on its own dark pill,
  // never at the beacon point: at the beacon it used to sit on top of
  // the target world's name label.
  const dist = Math.round(Math.hypot(bx - ship.x, by - ship.y));
  if (dist > 70) {
    const mx = (ship.x + bx) / 2;
    const my = (ship.y + by) / 2;
    const label = `${dist} px`;
    ctx.font = '600 11px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(5,8,18,0.85)';
    roundRect(ctx, mx - w / 2, my - 9, w, 18, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.6)';
    ctx.lineWidth = 1;
    roundRect(ctx, mx - w / 2, my - 9, w, 18, 5);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my + 0.5);
  }
}

// A comet crosses the Reach on a fixed orbit: once every two minutes it
// streaks across the sky for fifteen seconds, then it is gone. Its place
// at any moment is a pure function of the mission clock, so it is the
// same on every run — and it is in the 2-play screenshot (T+04:12) on
// purpose. Visual only: it never touches fuel, oxygen or the score.
export const COMET = { cycle: 120, start: 8, dur: 15, x0: -60, y0: 560, x1: 1020, y1: 60 };
export function cometAt(time) {
  const phase = ((time % COMET.cycle) + COMET.cycle) % COMET.cycle;
  if (phase < COMET.start || phase >= COMET.start + COMET.dur) return null;
  const p = (phase - COMET.start) / COMET.dur;
  return { x: COMET.x0 + (COMET.x1 - COMET.x0) * p, y: COMET.y0 + (COMET.y1 - COMET.y0) * p, p };
}

function drawComet(ctx, state) {
  const c = cometAt(state.time);
  if (!c) return;
  const dx = (COMET.x1 - COMET.x0) / Math.hypot(COMET.x1 - COMET.x0, COMET.y1 - COMET.y0);
  const dy = (COMET.y1 - COMET.y0) / Math.hypot(COMET.x1 - COMET.x0, COMET.y1 - COMET.y0);
  // The tail: a fading train of sparks trailing behind the head.
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const tx = c.x - dx * t * 150;
    const ty = c.y - dy * t * 150;
    ctx.globalAlpha = (1 - t) * 0.55;
    ctx.fillStyle = i % 3 === 0 ? '#cfe0ff' : '#ffd166';
    ctx.beginPath();
    ctx.arc(tx, ty, 2.6 - t * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The head: a bright core with a soft glow.
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 16);
  g.addColorStop(0, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.35, 'rgba(255,209,102,0.5)');
  g.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, state) {
  for (const p of state.particles || []) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const ring of state.rings || []) {
    ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawDockPrompt(ctx, state, near) {
  const label =
    near.kind === 'station'
      ? `Press E — dock at ${STATION_NAME}`
      : near.body.surveyed
        ? `${near.body.name} already surveyed`
        : `Press E — survey ${near.body.name} · ${near.body.surveySeconds}s · ${near.body.trait}`;
  ctx.font = '600 14px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 90;
  ctx.fillStyle = 'rgba(5,8,18,0.82)';
  roundRect(ctx, MAP_W / 2 - w / 2, MAP_H - 56, w, 34, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.5;
  roundRect(ctx, MAP_W / 2 - w / 2, MAP_H - 56, w, 34, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, MAP_W / 2, MAP_H - 38);
}

function drawToast(ctx, state) {
  if (!state.toast) return;
  const remain = state.toast.until - state.time;
  if (remain <= 0) return;
  ctx.globalAlpha = Math.min(1, remain);
  ctx.font = '600 13px system-ui, sans-serif';
  const w = ctx.measureText(state.toast.text).width + 44;
  ctx.fillStyle = 'rgba(5,8,18,0.88)';
  roundRect(ctx, MAP_W / 2 - w / 2, MAP_H - 102, w, 32, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.warn;
  ctx.lineWidth = 1.5;
  roundRect(ctx, MAP_W / 2 - w / 2, MAP_H - 102, w, 32, 8);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.toast.text, MAP_W / 2, MAP_H - 85);
  ctx.globalAlpha = 1;
}

function nearestUnsurveyed(state) {
  let best = null;
  let bestD = Infinity;
  for (const w of state.worlds) {
    if (w.surveyed) continue;
    const d = Math.hypot(state.ship.x - w.x, state.ship.y - w.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best ? { world: best, dist: Math.round(bestD) } : null;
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

  // Six shard pips: filled gold as shards are recovered.
  y += 14;
  for (let i = 0; i < RELIC_TOTAL; i++) {
    const cx = PANEL_X + 26 + i * 22;
    const cy = y;
    ctx.fillStyle = i < state.shards ? '#ffd166' : '#232c52';
    ctx.strokeStyle = i < state.shards ? '#ffe1a1' : '#3a4470';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 5, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  y += 30;
  const fuelColor = state.fuel > 30 ? PALETTE.good : state.fuel > 12 ? PALETTE.warn : PALETTE.bad;
  bar(ctx, PANEL_X + 18, y, PANEL_W - 36, 10, state.fuel / 100, fuelColor, 'FUEL', `${Math.ceil(state.fuel)}%`);
  y += 44;
  const oxyColor = state.oxygen > 30 ? '#7fc4e8' : state.oxygen > 12 ? PALETTE.warn : PALETTE.bad;
  bar(ctx, PANEL_X + 18, y, PANEL_W - 36, 10, state.oxygen / 100, oxyColor, 'OXYGEN', `${Math.ceil(state.oxygen)}%`);

  // Next target: the nearest world that still holds a shard, plus the
  // current mission step — the game teaches itself as it goes, so a
  // first-time pilot never needs a manual.
  y += 42;
  ctx.textAlign = 'left';
  const next = nearestUnsurveyed(state);
  const step = state.flare
    ? 'STEP 3 — Solar flare! Finish the survey and get home.'
    : state.shards === 0 && !state.beacon
      ? 'STEP 1 — Click a world to set a nav beacon.'
      : state.shards === 0
        ? 'STEP 1 — Fly in, then press E at the prompt.'
        : 'STEP 2 — Survey the rest. Mind fuel and oxygen.';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px system-ui, sans-serif';
  if (next) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`NEXT  ${next.world.name} · ${next.world.kind}`, PANEL_X + 18, y);
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(step, PANEL_X + 18, y + 16);
  } else {
    ctx.fillStyle = PALETTE.good;
    ctx.fillText('All shards recovered — return to Halvek Station.', PANEL_X + 18, y);
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('STEP 3 — Dock at the station to finish.', PANEL_X + 18, y + 16);
  }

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
      const lines = wrapText(ctx, entry.text, PANEL_X + 76, y, PANEL_W - 94, 15);
      y += lines * 15 + 12;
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
  let count = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
      count++;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, yy);
    count++;
  }
  return count;
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4,6,16,0.68)';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  // A solid panel behind the text so the map (e.g. the station ring at
  // the centre) never shows through the words.
  const panelW = 680;
  const panelH = 150 + lines.length * 26;
  const px = MAP_W / 2 - panelW / 2;
  const py = MAP_H / 2 - 132;
  ctx.fillStyle = 'rgba(4,7,18,0.88)';
  roundRect(ctx, px, py, panelW, panelH, 14);
  ctx.fill();
  ctx.strokeStyle = accent || PALETTE.text;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  roundRect(ctx, px, py, panelW, panelH, 14);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent || PALETTE.text;
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, MAP_W / 2, MAP_H / 2 - 60);
  ctx.fillStyle = accent || PALETTE.text;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(MAP_W / 2 - 60, MAP_H / 2 - 44, 120, 3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px system-ui, sans-serif';
  let y = MAP_H / 2 - 16;
  for (const line of lines) {
    ctx.fillText(line, MAP_W / 2, y);
    y += 26;
  }
}

export function drawTitle(ctx, state) {
  // A designed title screen: a near-opaque deep-space backdrop, one large
  // detailed world rising at the right, and the title column on the left,
  // so nothing overlaps and the cover reads as a poster, not a dimmed map.
  // Everything is clipped to the map area so it never bleeds into the console.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, MAP_W, MAP_H);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, MAP_W, 0);
  g.addColorStop(0, '#070b1d');
  g.addColorStop(0.62, '#0a1024');
  g.addColorStop(1, '#0d1531');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  // Decorative ring system behind the planet.
  ctx.strokeStyle = 'rgba(140,170,255,0.16)';
  ctx.lineWidth = 1.5;
  for (const rr of [210, 250, 292]) {
    ctx.beginPath();
    ctx.ellipse(880, 360, rr, rr * 0.32, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // A slow halo arc creeps around the outermost ring — the title
  // screen is alive, but it is a pure function of the mission clock,
  // so the cover is identical on every load at the same moment.
  const haloA = (state.time * 0.05) % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,209,102,0.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(880, 360, 292, 292 * 0.32, -0.35, haloA, haloA + 1.5);
  ctx.stroke();
  // The big world: Kryllix, drawn large with its storm detail, no labels.
  const big = { name: 'Kryllix', kind: 'storm world', x: 880, y: 360, r: 165, color: '#9a7fe0', glow: '#cdb4ff', pulse: 0 };
  drawWorld(ctx, big, state.time, { noLabels: true });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE, 64, 210);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(66, 232, 120, 3);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '300 26px system-ui, sans-serif';
  ctx.fillText(GAME_SUBTITLE, 66, 276);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Pilot the survey skiff ${SHIP_NAME} across the Reach.`, 66, 336);
  ctx.fillText(`Survey all six worlds, recover ${RELIC_TOTAL} ${RELIC_NAME}s,`, 66, 364);
  ctx.fillText('and bring them home to Halvek Station.', 66, 392);

  // Launch pill.
  const label = 'Press ENTER or click to launch';
  ctx.font = '600 15px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 48;
  ctx.fillStyle = 'rgba(255,209,102,0.12)';
  roundRect(ctx, 64, 430, w, 42, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 64, 430, w, 42, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillText(label, 88, 458);

  // One line of mission brief under the launch pill, so the opening
  // already points the pilot somewhere.
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('First stop: Vornak — the ember world, closest to Halvek.', 66, 500);

  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('W A S D / arrows to fly  ·  click the map to set a nav beacon  ·  E to survey', 66, 516);
  ctx.fillText('Rock belts guard the far worlds — and the star flares after the fourth shard.', 66, 540);
  ctx.restore();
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
      `Worlds charted: ${state.worlds.map((w) => w.name).join(' · ')}`,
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
  ctx.fillText(`Surveying ${world.name} — ${world.trait} · ${world.surveySeconds}s`, MAP_W / 2, y + 15);
  bar(ctx, x + 16, y + 30, w - 32, 8, done / total, PALETTE.accent, '', '');
}

// While a survey runs, a dashed ring in the world's own glow colour
// closes in on it as the survey completes — the scan feels like an
// action, not a waiting bar. Pure function of survey progress and the
// mission clock, so it is the same on every run.
function drawScanRing(ctx, state) {
  const s = state.survey;
  if (!s) return;
  const w = s.world;
  const frac = Math.max(0, Math.min(1, s.done / s.total));
  const r = w.r + 30 - 24 * frac;
  ctx.globalAlpha = 0.55 + 0.25 * Math.sin(state.time * 4);
  ctx.strokeStyle = w.glow;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

export function drawFrame(ctx, game) {
  const { state, sky, fields } = game;
  drawSpace(ctx, sky, state.time, state.ship);
  drawComet(ctx, state);
  if (fields) drawAsteroids(ctx, fields, state.time, state.flare);
  for (const world of state.worlds) drawWorld(ctx, world, state.time);
  drawStation(ctx, state.station, state.time);
  if (state.beacon) drawBeacon(ctx, state.beacon, state.ship, state.time);
  drawParticles(ctx, state);
  drawShip(ctx, state.ship, state.time);
  drawFlare(ctx, state);

  if (state.phase === 'flying') {
    const near = game.nearBody;
    if (near) drawDockPrompt(ctx, state, near);
  }
  if (state.phase === 'surveying') {
    drawSurveyProgress(ctx, state);
    drawScanRing(ctx, state);
  }
  drawToast(ctx, state);

  drawPanel(ctx, state);

  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx);
  if (state.phase === 'won' || state.phase === 'lost') drawEnd(ctx, state);
}

export { SHIP };
