# KILNWIRE — Single-Screen Foundry Arcade

[![make.fun competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/MakeFunWithSuuto/best-arcade-game-20261201-2000-202612020524/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/MakeFunWithSuuto/best-arcade-game-20261201-2000-202612020524/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original single-screen browser arcade game built for [make.fun's Best Arcade Game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000). Runs 100% offline from static ES modules under `game/` with procedural Web Audio sound effects and zero external dependencies.

## The Ten-Second Rule
- **GRAZE THREATS:** Skim incoming projectiles inside your gold Graze Ring to charge Snap-Dash and build your Risk Chain (`x1` to `x16`) into **Solar Overdrive (`2x`)**.
- **SNAP-DASH THROUGH:** Press `Shift` or `Right Click` to cut across enemy bullets (turning them into homing Gold Score Shards) and shatter enemies.
- **SHATTER & RESET:** Shattering an enemy with Snap-Dash refunds your Dash instantly. Interrupting a telegraphed attack triggers a **Counter Shatter**.

## Controls
- **Move:** `WASD` or `Arrow Keys`
- **Aim & Fire:** `Mouse + Left Click`, `Space`, `J`, or `Z`
- **Snap-Dash:** `Shift`, `Right Click`, `E`, or `K`
- **Instant Restart:** `R` (0ms reset from play, pause, or game over)
- **Mode Select (Title):** `1` Arcade / `2` Boss Rush / `3` Daily Seed (or `Tab`)
- **Pause / Mute / Credit:** `P` or `Esc` / `M` / `C`

## Run Locally
```bash
node serve.ts
# Open http://localhost:8080 in Chrome
```

## Build Dossier
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
