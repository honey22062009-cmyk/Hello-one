# Strataforge — Clean Game Source

This is the clean source-only package for the Strataforge voxel sandbox game.

It contains only the main game data needed to continue development:

- `index.html`
- `css/`
- `js/`
- `assets/`
- `icons/`
- `manifest.json`
- `sw.js`

Removed from this clean package:

- APK files
- Android wrapper/build project
- signing keys/password files
- GitHub repository metadata
- Gradle/build caches
- old bundles and temporary files

## Run locally

Use a local server:

```bash
cd Strataforge_Game_Source
python3 -m http.server 8080 --bind 0.0.0.0
```

Then open:

```text
http://localhost:8080/
```

## Development entry points

- Main app logic: `js/main.js`
- World/chunk rendering: `js/world.js`
- Procedural generation: `js/generation.js`
- Player controller: `js/player.js`
- Input/mobile controls: `js/input.js`
- Blocks/items/recipes: `js/blocks.js`
- Inventory/crafting: `js/inventory.js`
- Mobs/entities: `js/entities.js`
- Textures/atlas generation: `js/textures.js`
- Saving: `js/save.js`
- Styling/UI: `css/game.css`

## Note

This package is intended as the single clean source archive to upload to GitHub or continue editing in another chat/device.
