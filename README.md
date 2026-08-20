# Strataforge — Hello One

An open, offline-capable **voxel sandbox** built with Three.js. Explore a
procedural world, mine strange materials, build bases, automate production,
and survive shifting biomes and underground ecosystems.

This is the **overhauled "Hello One" build**: a substantially improved
version of the original Strataforge clean source, with reworked world
generation, lighting, physics, entities, graphics, textures and controls.

## What's new in this build

**World generation**
- Smooth biome transitions (climate field interpolated on a grid — no chunk
  seams), blended terrain heights at biome borders
- Domain-warped continental terrain, ridged mountain ranges, erosion detail
- Cheese caves, spaghetti tunnels and lava lakes; clustered ore veins
  (coal / copper / lumenite)
- Per-biome trees: round-canopy, tall, pines, swamp trees, cacti, bushes,
  flowers, tall grass, berry bushes
- Villages with gravel roads, houses, farms, wells and lantern posts
- Buried "signal ruin" chambers containing a Signal Core
- Deterministic per-seed world; LRU caches keep generation fast

**Lighting & rendering**
- Cross-chunk block-light flood fill — torch glow flows over chunk borders
- Smooth per-vertex lighting with classic 3-point ambient occlusion
- Per-block tint variation, ACES filmic tone mapping, day/night sky dome
  with gradient, sun/moon sprites with glow, stars, drifting cloud deck
- Rain, snow (per biome), thunder flashes, underwater fog, dynamic fog

**Physics & movement**
- Rewritten player controller: responsive accel/air-control, auto-step,
  auto-jump, sprint stamina, sneak edge-protection
- Proper swimming with buoyancy, surface popping and an air/breath meter
- Fall damage, drowning, starvation

**Entities**
- Richer mob meshes (7 species incl. mosslings, emberlings) with eyes,
  hats, wing/leg animations
- State-machine AI: wander, chase, flee, socialize, wall avoidance,
  flock separation; light/day-aware spawning with mob caps

**Content & polish**
- New blocks: gravel, sandstone, cactus, deadbush, tall grass, berry bush,
  glimmercap mushroom, pine wood/leaves
- Hotbar/inventory icons rendered from the real block textures
- Touch joystick + buttons and full keyboard/mouse controls (F = fly,
  mouse wheel hotbar, Ctrl sprint, Shift sneak)
- Seed input on the title screen, autosave every 45 s, offline PWA

## Run locally

Any static server works — no build step needed.

```bash
python3 -m http.server 8080 --bind 0.0.0.0
```

Then open `http://localhost:8080/` (or the live preview URL).

## Controls

| Action        | Desktop                      | Touch                          |
|---------------|------------------------------|--------------------------------|
| Move          | WASD / arrows                | Left on-screen pad             |
| Look          | Mouse (click to lock)        | Drag on screen                 |
| Jump          | Space (hold)                 | Jump button                    |
| Sneak         | Shift (hold)                 | Sneak toggle                   |
| Sprint        | Ctrl (hold)                  | Sprint toggle                  |
| Mine / attack | Left mouse hold / Q          | Break / Hit buttons            |
| Place / use   | Right mouse                  | Place button                   |
| Hotbar        | 1-8 or mouse wheel           | Tap slot                       |
| Fly           | F (toggle)                   | —                              |
| Inventory     | E / I                        | Pack button                    |
| Crafting      | C                            | Craft button                   |
| Pause / menu  | Esc                          | Menu button                    |

## Project layout

```
index.html            entry point
css/game.css          HUD / panels / touch styles
js/main.js            app shell: sky, weather, HUD, loop
js/world.js           chunks, meshing, lighting, fluids, raycast
js/generation.js      terrain, biomes, caves, ores, structures
js/noise.js           seeded noise toolkit
js/blocks.js          block/item/recipe registry
js/textures.js        procedural texture atlas + icon swatches
js/player.js          player physics
js/entities.js        mobs, AI, drops
js/input.js           keyboard/mouse/touch input
js/inventory.js       inventory, crafting, kilns
js/audio.js           synthesized sound effects
js/save.js            localStorage saves (v3, migrates v2)
assets/               logo, UI, environment art
test/smoke.mjs        Node smoke tests (worldgen/lighting/mesh)
```

## Tests

```bash
node test/smoke.mjs
```

Runs headless checks of worldgen determinism, terrain sanity, caves, ores,
trees, chunk meshing, cross-chunk lighting, edits and raycasts.

## Credits

Original Strataforge concept and art direction inspired by the STM19
resource-pack series. This build ships only original procedural textures,
original models/audio and the MIT-licensed Three.js runtime — no
third-party resource-pack assets are redistributed. See
`assets/credits/` for details.
