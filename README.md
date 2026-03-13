# Castle Master 5

Castle Master 5 is a retro-styled 8-bit fantasy survival game built with plain HTML, CSS, and JavaScript. It runs entirely in the browser with no frameworks, no build step, and no external assets.

## Quick Start

1. Open [index.html](/Users/kyleglashower/Documents/Castle Master 5/index.html) in a modern browser.
2. Press `Space` / `Enter` on desktop or tap on mobile to start.
3. Survive as long as possible, rescue villagers, and push your score higher.

No installation is required.

## Controls

### Desktop

- `Arrow Keys`: move
- `Space`: attack
- `Enter` or `Space`: start / restart

### Mobile

- On-screen D-pad: move
- On-screen `ATTACK`: attack
- Tap splash or game-over screen: start / restart

The game automatically detects desktop vs mobile-style input and shows touch controls only when needed.

## Gameplay

- Fight endlessly spawning enemies in a cursed dungeon arena.
- Rescue villagers for score bonuses and small health recovery.
- Survive escalating danger as enemy count and toughness increase over time.

### Enemy Types

- `Goblin`: fast and weak
- `Cave Troll`: slower and tougher
- `Giant`: large, dangerous heavy enemy

## Project Files

- [index.html](/Users/kyleglashower/Documents/Castle Master 5/index.html): app shell, HUD, splash screen, game-over screen, mobile controls
- [styles.css](/Users/kyleglashower/Documents/Castle Master 5/styles.css): retro visual theme, overlays, responsive layout, touch control styling
- [script.js](/Users/kyleglashower/Documents/Castle Master 5/script.js): game loop, state management, rendering, input, spawning, audio, collision, and procedural dungeon systems

## Tuning Guide

The main gameplay and presentation settings live in the `CONFIG` object near the top of [script.js](/Users/kyleglashower/Documents/Castle Master 5/script.js).

### Player Stats

Edit `CONFIG.player` to change:

- movement speed
- max health
- attack range
- attack damage
- attack cooldown
- invulnerability window

### Enemy Difficulty

Edit `CONFIG.enemies` to change per-enemy:

- size
- speed
- health
- damage
- score value
- spawn weighting

### Spawn Rates

Edit `CONFIG.spawning` to change:

- base enemy spawn interval
- minimum spawn interval
- villager spawn timing
- max simultaneous enemies
- danger scaling pace

### Soundtrack and Sound Effects

Edit `CONFIG.audio` and the `createAudioManager()` system in [script.js](/Users/kyleglashower/Documents/Castle Master 5/script.js) to change:

- master volume
- music tempo
- melody timing
- individual SFX loudness
- waveform choices and note patterns

### Mobile Controls

Edit `CONFIG.controls` and the mobile control styles in [styles.css](/Users/kyleglashower/Documents/Castle Master 5/styles.css) to change:

- button size
- movement deadzone
- tap/hold attack behavior
- touch UI spacing and appearance

### Splash Screen Animation

Edit `CONFIG.splash` and the splash styles/keyframes in [styles.css](/Users/kyleglashower/Documents/Castle Master 5/styles.css) to change:

- prompt timing
- transition pacing
- castle rise feel
- title flicker and pulse effects

## Extending the Game

The code is organized so new systems can be added without restructuring the whole project. Good next steps:

- add ranged enemies or bosses
- add collectible items and power-ups
- add room themes or biome progression
- replace placeholder pixel shapes with sprite sheets
- add saved high scores

## Notes

- Audio starts only after a user interaction to respect browser autoplay rules.
- The game is designed to work by opening the HTML file locally, without a dev server.
