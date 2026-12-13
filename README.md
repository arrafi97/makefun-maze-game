# 🏮 Lantern of the Bamboo Maze

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/arrafi97/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/arrafi97/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the make.fun bounty **Make the best maze game**:
https://make.fun/bounty/best-maze-game-20261212-1200

The moon broke over the bamboo grove. In each of three groves — Bamboo
Hollow, Misty Riverbend, Moon Gate Summit — gather **3 moon shards** to
unchain the **Moon Gate (EXIT)**, while your **parchment map fills in** as
you explore. Every run is **timed and step-counted** against par, fireflies
add score, lantern oil fuels a **flare** that stuns the mist wraiths
drifting the paths, and a compass arrow always hints at the next shard.

- **Keyboard:** WASD / arrows walk · Space flare · P pause · R restart · M sound
- **Mouse:** click any path and the keeper strolls there (hover previews the route)
- Every maze is grown fresh from its seed (recursive backtracker + braiding),
  shards and gate placed by true walking distance, par from the shortest
  honest tour. All art is drawn in code on one canvas; all sound is
  synthesised with WebAudio. No libraries, no network requests.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`, copied from the kit unchanged).

MIT licensed — see [LICENSE](LICENSE).
