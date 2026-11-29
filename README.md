# two-player-fighting-game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/hungndp/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/hungndp/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** — an original two-player fighting game that runs entirely in the browser, no downloads and no network assets. Pick one of three fighters — Kira Ember (fast, fire), Bram Stonehold (heavy, stone) or Vex Nightshade (long reach, shadow) — and fight best-of-3 rounds on a moonlit rooftop stage. Play against a friend on the same keyboard, or against the CPU. Every fighter has their own jab, heavy, kick and signature special, plus blocking, jumping, dashing and input buffering; hits land with hit-stop, sparks, damage numbers and screen shake, and a WebAudio synth supplies the sound effects and music loop. No external assets: all art is drawn on canvas and all sound is synthesised.

## Run it

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000 in a browser
```

Controls — P1: WASD to move, F/G/H/J to attack, K to dash. P2: arrow keys to move, `,` `.` `/` to attack, Right Shift for special. M mutes. Mouse works on all menus.

To rebuild the judge dossier locally: `MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22, standard library only).

---

Entered on [make.fun](https://make.fun/?ref=ebjdb2tv&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards
