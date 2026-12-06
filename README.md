# best-space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/szh1113/best-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/szh1113/best-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

QELVARN is a complete original 2D space exploration game. Pilot the survey skiff Vexlyn across the Qelvarn Reach, survey six invented worlds, recover six Veyl shards, manage fuel and oxygen, and bring the survey home to Halvek Station — with a discovery log recording everything found.

Every world is drawn with its own seeded surface — lava rivers on the ember world, cracks on the ice world, storm bands and a great eye on the storm world, wave arcs on the ocean world, dunes and craters on the dust world, dead arches on the ruin world — and the starfield has three depths of stars with sparkle. Clicking the map sets a nav beacon: the autopilot flies to a parking point at the body's edge and stops there, so surveying and docking always work from the prompt. A dotted nav line shows the route and the distance, the console tracks the nearest unsurveyed world, and shard pips fill in gold as the survey completes.

Depth, not just looks: three drifting asteroid fields — the Shatter Belt, the Vornak Drift, the Pellux Wake — sit on the straight lines to the far worlds, and the autopilot flies straight through them, so every route is a choice between the fast line and the safe one. No two worlds survey alike: the ember world's survey is quick, the storm world's takes 3.2 seconds under interference, the ocean world hides a bonus cache, and the ruin world pays best but sits behind the Shatter Belt. Holding a survey burns fuel, so long surveys cost real fuel. And once the fourth shard is aboard, the Reach's star flares — oxygen burns nearly twice as fast, the rocks drift quicker, and the run home plays under pressure. The sky itself lives: nebulae drift and the starfield parallaxes as you fly, and every two minutes a comet streaks across the Reach — a rare sight the discovery log notes the first time it crosses. Launching feels like a departure: a burst at the station and one clear first instruction. A mission-step line in the console teaches the game as it goes, so a first-time pilot never needs a manual. Everything is deterministic — seeded fields, seeded bursts, seeded worlds, a comet on a fixed orbit — so every load plays the same game.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network, no downloads, no build step. Or open `game/index.html` directly from the files.

- **W A S D / arrows** fly the skiff, **click the map** to set a nav beacon (autopilot)
- **E** survey a world or dock at the station, **P** pause, **R** restart, **M** mute
- Survey all six worlds to recover 6 Veyl shards, then return to Halvek Station to complete the survey. Fuel and oxygen drain as you fly; refuel at the station costs 5 Qorite.

## Layout

- `game/` — the game itself: `index.html` plus `src/` modules (config, world, hazards, render, input, audio, shots), plain Canvas 2D + WebAudio, no libraries, no network requests
- `main.ts` — the entry program (Node 22): hands `game/` and `screenshots/` in as `/output/dossier.json`
- `screenshots/` — four real renders of the game: title, mid-flight, surveying, and the completed survey
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=0pgvyg2y&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
