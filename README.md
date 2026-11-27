# Sky Ring Rush

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/ahmadmulyadi1507/makefun-flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/ahmadmulyadi1507/makefun-flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A 3D flight game built for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057) — $500 shared by the 50 best entries.

## The game

Fly a little red-and-white plane down a procedural valley in chase view. Thread the
golden rings for points, dodge the hot-air balloons and the hills, and keep flying as
the valley speeds up level by level.

- **Steer** with ← → or A / D, **climb and descend** with ↑ ↓ or W / S
- **Boost** with Shift (drains the boost meter, it refills when you ease off)
- **Pause** with P, **start / restart** with Space or a click
- Rings are worth 100 points, plus a streak bonus; every 25 m flown is worth 1 point
- Three lives: a balloon or a hillside costs one, with a short invulnerable window after a hit
- The lit instrument panel shows altitude, speed, heading, score, rings, lives, level and boost

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` (Three.js is vendored as
`game/vendor/three.module.min.js`) and plays offline in a desktop browser.

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json`, the summary the judge reads.

## Layout

- `game/index.html` — the page, canvas and instrument panel
- `game/src/` — the game: fixed-step simulation (`world.js`), Three.js rendering
  (`render.js`), input, screenshots staging (`shots.js`) and the boot/loop (`main.js`)
- `game/vendor/three.module.min.js` — vendored Three.js 0.187.0 (minified build)
- `screenshots/` — three real renders of the game's own code (start, play, end)
- `shots.json` — the three screenshot scenes (`?shot=start|play|end&seed=1`)
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged
- `main.ts`, `serve.ts` — the hand-in program and the local static server
