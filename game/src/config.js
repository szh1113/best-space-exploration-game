// QELVARN — configuration: names, palette, tuning. Every name here is
// invented for this game: the system, the ship, the worlds and the
// resource are all made-up words, not borrowed from any other game.

export const GAME_TITLE = 'QELVARN';
export const GAME_SUBTITLE = 'a survey of the Qelvarn Reach';
export const SHIP_NAME = 'Vexlyn';
export const STATION_NAME = 'Halvek Station';
export const RESOURCE_NAME = 'Qorite';
export const RELIC_NAME = 'Veyl shard';
export const RELIC_TOTAL = 6;

// Canvas and map layout. The left of the screen is the star map; the
// right strip is the ship's console (resources, meters, discovery log).
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAP_W = 960;
export const MAP_H = 720;
export const PANEL_X = 960;
export const PANEL_W = 320;

// Ship physics and survival tuning.
export const SHIP = {
  radius: 13,
  thrust: 260, // px per second squared
  turn: 3.4, // radians per second
  drag: 0.55, // velocity damping per second
  maxSpeed: 320,
  fuelPerThrustSec: 2.6, // fuel units per second of thrust
  oxygenPerSec: 0.55, // oxygen units per second, always draining
  dockRadius: 46, // how close the ship must be to dock
  surveySeconds: 1.6,
  refuelCost: 5, // Qorite units for a full refuel at the station
};

export const START = {
  fuel: 100,
  oxygen: 100,
  qorite: 0,
  shards: 0,
};

// The six worlds of the Reach. Each holds one Veyl shard and a Qorite
// cache; surveying a world banks both and writes a log entry.
export const WORLDS = [
  { name: 'Vornak', kind: 'ember world', x: 150, y: 150, r: 34, color: '#e2603a', glow: '#ff9a5c', qorite: 18, blurb: 'basalt plains split by rivers of slow fire' },
  { name: 'Zelphine', kind: 'ice world', x: 480, y: 110, r: 30, color: '#7fc4e8', glow: '#cfeeff', qorite: 14, blurb: 'a frozen ocean under a thin, bright sky' },
  { name: 'Kryllix', kind: 'storm world', x: 790, y: 170, r: 38, color: '#9a7fe0', glow: '#cdb4ff', qorite: 22, blurb: 'cloud bands that never stop turning' },
  { name: 'Ondrell', kind: 'ocean world', x: 210, y: 520, r: 32, color: '#3fae8a', glow: '#8ff0cd', qorite: 16, blurb: 'one sea, no shore, and something singing below' },
  { name: 'Pellux', kind: 'dust world', x: 540, y: 560, r: 28, color: '#d8b06a', glow: '#ffe1a1', qorite: 12, blurb: 'dunes that remember every wind' },
  { name: 'Ravok', kind: 'ruin world', x: 830, y: 520, r: 36, color: '#b8c4cc', glow: '#eef4f7', qorite: 26, blurb: 'dead arches of a people who left no name' },
];

export const STATION = { x: 480, y: 340, r: 26 };

export const PALETTE = {
  space0: '#05070f',
  space1: '#0a1024',
  nebulaA: '#1b2a5e',
  nebulaB: '#3a1f5e',
  nebulaC: '#0e3a3a',
  panel: '#0b0f1e',
  panelLine: '#26305a',
  text: '#dfe6ff',
  dim: '#8b96c2',
  faint: '#5a648c',
  accent: '#ffd166',
  good: '#7ce38b',
  warn: '#ffb454',
  bad: '#ff6b6b',
  logLine: '#33407a',
};
