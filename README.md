# Strataforge — Hello One

A voxel sandbox in the spirit of the classic **Minecraft Pocket Edition**
look — open, offline-capable, built with Three.js. Explore a procedural
world, mine, build, craft, and survive.

This is the "Hello One" build: a full visual overhaul toward the classic
pocket-edition style — world generation, touch UI, lighting, colors, sun,
and a faithful survival inventory.

## What's in this build

**World generation (MC-style)**
- Rolling hills, oceans with sandy/gravel beaches, snow-capped peaks,
  swamps and deserts with smooth biome transitions (no chunk seams)
- 96-block-tall world, sea level 44
- Oak trees with classic round canopies, spruce pines, cacti, dead bushes,
  poppies, dandelions, tall grass
- Caves, lava lakes, clustered coal/iron/lumenite veins
- Villages with gravel paths, wooden houses, glass windows and torches
- Buried "signal ruin" chambers holding a Signal Core
- Deterministic per-seed worlds; LRU caches keep generation fast

**Lighting, colors & sun**
- Bright MC-style daylight (flat, saturated colors, no heavy tone mapping)
- Clear blue sky dome that fades through sunrise/sunset to starry night
- Bright round sun with a subtle glow, crescent moon, drifting white
  clouds, rain/snow with thunder flashes, underwater fog
- Cross-chunk torch light, soft vertex AO, per-block tint

**Player movement UI (PE-style)**
- Floating touch joystick on the left, Jump/Sneak/Attack/Break/Place on
  the right, 9-slot hotbar bottom center
- Hearts + hunger + XP bar in the classic pocket layout (bottom-left /
  above hotbar)
- Paper pause button and chat button top-right
- Full keyboard/mouse support: WASD, mouse look, Space, Shift, Ctrl, F
  (fly), E/C inventory, wheel hotbar

**Inventory (survival style)**
- Light-gray MC window with Inventory/Crafting tabs
- 27-slot storage grid, 9-slot hotbar mirror, 4 armor slots, character
  preview, and a working **2×2 crafting grid** with cursor drag-and-drop
- MC-style 16px item/tool sprites (pickaxes, axes, shovels, swords, food)
- Crafting tab with tool/block/food recipe lists

## Run locally

Any static server works — no build step needed.

```bash
python3 -m http.server 8080 --bind 0.0.0.0
```

Then open `http://localhost:8080/` (or the live preview URL).

## Controls

| Action        | Desktop                | Touch                          |
|---------------|------------------------|--------------------------------|
| Move          | WASD / arrows          | Left on-screen pad             |
| Look          | Mouse (click to lock)  | Drag on screen                 |
| Jump          | Space                  | Jump (▲) button                |
| Sneak         | Shift                  | Sneak button                   |
| Sprint        | Ctrl                   | Sprint button                  |
| Mine / attack | Left mouse / Q         | Break / Hit buttons            |
| Place / use   | Right mouse            | Place button                   |
| Hotbar        | 1-9 or mouse wheel     | Tap slot                       |
| Fly           | F (toggle)             | —                              |
| Inventory     | E / I                  | Pack button                    |
| Crafting      | C                      | Forge button                   |
| Pause / menu  | Esc                    | Paper button (top-right)       |

## Project layout

```
index.html            entry point
css/game.css          MC-style HUD / inventory styles
js/main.js            app shell: sky, weather, HUD, inventory UI, loop
js/world.js           chunks, meshing, lighting, fluids, raycast
js/generation.js      terrain, biomes, caves, ores, structures
js/noise.js           seeded noise toolkit
js/blocks.js          block/item/recipe registry (MC-style names)
js/textures.js        procedural MC-style atlas + item sprites
js/player.js          player physics
js/entities.js        mobs, AI, drops
js/input.js           keyboard/mouse/touch input
js/inventory.js       inventory, crafting, kilns
js/audio.js           synthesized sound effects
js/save.js            localStorage saves (v3, migrates v2)
assets/               logo, UI, environment art
test/smoke.mjs        Node smoke tests (worldgen/lighting/mesh)
test/runtime.mjs      full boot + frame + inventory simulation
```

## Tests

```bash
node test/smoke.mjs     # worldgen determinism, terrain, lighting, mesh
node test/runtime.mjs   # full boot simulation incl. MC inventory logic
```

## Credits

Original Strataforge concept inspired by the STM19 resource-pack series.
This build ships only original procedural textures, original models/audio
and the MIT-licensed Three.js runtime — no third-party resource-pack
assets are redistributed. See `assets/credits/` for details.
