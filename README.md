# space-exploration-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/yujing061026-netizen/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/yujing061026-netizen/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Stellar Drift — Chart the Ember Reach.** Pilot a survey ship through an original star system: chart all five worlds (Thale, Brine, Kestrel, Voss, Pell), gather aetherium crystals, scan strange anomalies, dodge the asteroid field, and mind your fuel and hull — then dock home at Wayfarer Station to complete the mission. Lose the hull and the ship is lost; run dry and adrift and the Reach keeps you.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`, all art drawn on canvas and all sounds synthesized in code.

## How to play

- **WASD / arrow keys** — thrust (the ship has inertia; coast to save fuel)
- **Click anywhere** — set a course; the ship steers itself there
- **Fly close to a world and hold slow** — the survey completes and the world is charted (+40 credits)
- **Fly through cyan crystals** — gather aetherium (+8 credits); **? anomalies** — scan for stories and bonuses (+25 credits)
- **Fuel cells (F)** restore fuel, **repair kits (+)** restore hull; docking at Wayfarer Station refuels and repairs
- **Beware:** asteroids damage the hull, and drifting too close to the star Ember cooks it
- **P / Esc** — pause, **M** — mute, **Space / Enter** — launch or restart
- **Win:** chart all five worlds, then dock at Wayfarer Station. **Lose:** hull reaches 0%, or you run out of fuel and drift to a stop far from help.

The mission log (top-left) records everything found. Your best credit total is kept in the browser.

## Screenshots

The four staged frames in `screenshots/` are real play: the title screen, a mid-mission scan of Kestrel, an early expedition near Thale and Brine, and the mission-complete screen. They are produced from the live game with `?shot=start|play|explore|end&seed=1` — the scenes play the real rules forward with the built-in autopilot, so every frame is a moment a real game reaches.

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `game/index.html`, `game/src/*.js` — the game (config, world simulation, renderer, input, synthesized audio, screenshot scenes)
- `screenshots/` — 1-start, 2-play, 3-explore, 4-end
- `serve.ts` — a tiny static server for local play

---

<sub>Entered on [make.fun](https://make.fun/?ref=srj19ep5&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
