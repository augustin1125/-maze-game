# Lumen Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/augustin1125/-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/augustin1125/-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original maze game for make.fun's **“Make the best maze game”** bounty.
Carry your light through 5 procedurally generated mazes: collect coins,
find the key, dodge the sentinels, and reach the green EXIT before the
clock runs out. The map fills in as you explore — dark at first, lit where
you have been.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Or open `game/index.html` from any static file server. The game is plain
static files with no build step and makes no network requests.

## Controls

- **Move:** WASD / arrow keys
- **Click a cell:** walk there (shortest open path)
- **R:** restart the level · **P:** pause · **M:** sound on/off
- **Enter:** start / next level

## What is in the game

- 5 levels, mazes from 13×13 up to 21×21, seeded so every run is different
- Fog of war: a light radius around your wisp, a minimap that fills as you explore
- Coins, a locked exit with a key (levels 3–5), patrolling sentinels (levels 4–5)
- Per-level timer and best times (saved locally), score with a speed bonus
- Synthesized sound effects (WebAudio, no audio files), particles, smooth movement
- Deterministic screenshot scenes: `?shot=start|play|key|end&seed=7` stages a
  frame from the real rules, so the same seed always renders the same shot

## Layout

```
main.ts                  hand-in program: copies game/ + screenshots/ to
                         /output and writes /output/dossier.json
vendor/makefun-game.ts   make.fun's library, unchanged from the kit
game/                    the playable game (index.html + src/*.js)
screenshots/            3–4 real renders of the game (first by name is the cover)
shots.json               the screenshot scenes and their URLs
serve.ts                 local static server for play-testing
LICENSE                  MIT
```

## Hand it in (for the entrant)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
