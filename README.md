# Space Attack

A musical, retro fixed-screen arcade shooter that runs in the browser.

**Play: https://jamalxcode.github.io/space-attack/**

20 hand-made stages, each with its own surprise, then endless chaos remixes.

| Control | Action |
|---|---|
| Left/Right or A/D | Move |
| Space (hold) | Fire |
| P or Esc | Pause |
| M | Sound on/off |
| Touch | Drag to fly, fires automatically |
| Gamepad | Left stick or d-pad, A to fire |

- **Double shot:** let a boss ship capture you with its tractor beam (costs a life), then shoot that boss to get the ship back beside you.
- **Power-ups:** S spread, R rapid fire, O shield, T slow time, N nova bomb.
- **Practice any stage:** add `?stage=10` to the address. Practice scores are not saved.

## Code

Plain HTML, canvas and JavaScript modules: no build step, dependencies, image files or audio files.

- `js/game.js`: main loop, player, enemies, drawing, input
- `js/stages.js`: stage list and surprises
- `js/bosses.js`: Mothership, Star Serpent, The Core
- `js/audio.js`: live synth, per-stage song composer, sound effects
- `js/fx.js`: explosions, particles, backgrounds
- `js/sprites.js`, `js/font.js`, `js/paths.js`: pixel art, text, flight paths

Run locally with `python3 -m http.server`, then open http://localhost:8000.
