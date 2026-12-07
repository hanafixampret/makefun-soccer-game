# Senja Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/hanafixampret/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/hanafixampret/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Senja Cup** is a fast 5-a-side soccer game for the [make.fun best-soccer-game-20261207-1600 bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Senja FC (amber) takes on Biru FC (blue) in a two-minute match on a striped pitch, in front of a crowd that jumps when the ball crosses the line.

## How to play

Open `game/index.html` in a desktop browser — the game is plain static files and needs no network.

- **Move:** WASD or arrow keys (you control the Senja player nearest the ball, marked with a white ring)
- **Pass:** Space, or right-click toward the cursor
- **Shoot:** X, or left-click toward the cursor
- **Sprint:** Shift (drains stamina, shown under your player)
- **Pause:** P · **Rematch:** R

Score more than Biru before the two-minute clock runs out. Goals trigger a celebration and a kickoff; full time shows the score, shots and passes.

## How it is built

- `game/src/config.js` — pitch, teams and tuning in one place
- `game/src/world.js` — players, ball physics, AI, goals, clock and stamina
- `game/src/render.js` — pitch, crowd, kits, ball, scoreboard and banners
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — boot and the fixed-step game loop

`main.ts` (Node 22) hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library. Serve locally with `node serve.ts` (http://localhost:8080).
