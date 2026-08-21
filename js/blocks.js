/**
 * Strataforge block & item registry — Minecraft Pocket Edition style pass.
 *
 * Block IDs keep their original meaning (save compatibility). Names and
 * textures are restyled to the classic MC look: grass/dirt/stone/oak,
 * sand, water, ores, snow, cactus, flowers, etc.
 */

export const AIR = 0;

export const BLOCKS = {
  0: { id: 0, name: "Air", solid: false, opaque: false, harvest: null, hardness: 0, drops: null },
  1: { id: 1, name: "Dirt", solid: true, opaque: true, harvest: "shovel", hardness: 0.45, drops: 1, tile: 0 },
  2: { id: 2, name: "Grass Block", solid: true, opaque: true, harvest: "shovel", hardness: 0.5, drops: 1, tile: 1, tileSide: 2, tileBottom: 0 },
  3: { id: 3, name: "Oak Log", solid: true, opaque: true, harvest: "axe", hardness: 1.1, drops: 3, tile: 3, tileSide: 4 },
  4: { id: 4, name: "Oak Leaves", solid: true, opaque: false, harvest: "axe", hardness: 0.2, drops: 4, tile: 5, transparent: true },
  5: { id: 5, name: "Stone", solid: true, opaque: true, harvest: "pick", hardness: 2.0, drops: 5, tile: 6, needTool: true },
  6: { id: 6, name: "Cobblestone", solid: true, opaque: true, harvest: "pick", hardness: 2.2, drops: 6, tile: 7, needTool: true },
  7: { id: 7, name: "Lumenite", solid: true, opaque: true, harvest: "pick", hardness: 3.2, drops: 7, tile: 8, needTool: true, emit: 0.55 },
  8: { id: 8, name: "Bedrock", solid: true, opaque: true, harvest: "pick", hardness: 99, drops: null, tile: 9, needTool: true },
  9: { id: 9, name: "Sand", solid: true, opaque: true, harvest: "shovel", hardness: 0.4, drops: 9, tile: 10 },
  10: { id: 10, name: "Water", solid: false, opaque: false, harvest: null, hardness: 0, drops: null, tile: 11, fluid: true, transparent: true },
  11: { id: 11, name: "Oak Planks", solid: true, opaque: true, harvest: "axe", hardness: 0.85, drops: 11, tile: 12 },
  12: { id: 12, name: "Glass", solid: true, opaque: false, harvest: "pick", hardness: 0.3, drops: 12, tile: 13, transparent: true },
  13: { id: 13, name: "Bricks", solid: true, opaque: true, harvest: "pick", hardness: 2.1, drops: 13, tile: 14, needTool: true },
  14: { id: 14, name: "Pulse Relay", solid: true, opaque: true, harvest: "pick", hardness: 1.4, drops: 14, tile: 15, machine: "relay" },
  15: { id: 15, name: "Forgekiln", solid: true, opaque: true, harvest: "pick", hardness: 2.4, drops: 15, tile: 16, machine: "kiln", needTool: true },
  16: { id: 16, name: "Hopperwell", solid: true, opaque: true, harvest: "axe", hardness: 1.3, drops: 16, tile: 17, machine: "hopper" },
  17: { id: 17, name: "Signal Core", solid: true, opaque: true, harvest: "pick", hardness: 3.8, drops: 17, tile: 18, emit: 0.8, needTool: true },
  18: { id: 18, name: "Coal Ore", solid: true, opaque: true, harvest: "pick", hardness: 1.6, drops: 18, tile: 19, needTool: true },
  19: { id: 19, name: "Bed", solid: true, opaque: true, harvest: "axe", hardness: 0.6, drops: 19, tile: 20 },
  20: { id: 20, name: "Torch", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 20, tile: 21, emit: 1.0, plant: true },
  21: { id: 21, name: "Scaffold", solid: true, opaque: false, harvest: "axe", hardness: 0.4, drops: 21, tile: 34, transparent: true },
  22: { id: 22, name: "Rootmat", solid: true, opaque: true, harvest: "shovel", hardness: 0.55, drops: 22, tile: 22 },
  23: { id: 23, name: "Iron Ore", solid: true, opaque: true, harvest: "pick", hardness: 2.6, drops: 23, tile: 23, needTool: true },
  24: { id: 24, name: "Lava", solid: false, opaque: false, harvest: null, hardness: 100, drops: null, tile: 24, fluid: true, transparent: true, emit: 1.25 },
  25: { id: 25, name: "Snow Block", solid: true, opaque: true, harvest: "shovel", hardness: 0.35, drops: 25, tile: 25 },
  26: { id: 26, name: "Ice", solid: true, opaque: false, harvest: "pick", hardness: 0.45, drops: 26, tile: 26, transparent: true },
  27: { id: 27, name: "Tall Grass", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 27, tile: 27, transparent: true, plant: true },
  28: { id: 28, name: "Poppy", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 28, tile: 28, transparent: true, plant: true },

  // --- extended blocks ---
  60: { id: 60, name: "Gravel", solid: true, opaque: true, harvest: "shovel", hardness: 0.55, drops: 60, tile: 30 },
  61: { id: 61, name: "Sandstone", solid: true, opaque: true, harvest: "pick", hardness: 1.2, drops: 61, tile: 31 },
  62: { id: 62, name: "Cactus", solid: false, opaque: false, harvest: null, hardness: 0.12, drops: 62, tile: 32, transparent: true, plant: true },
  63: { id: 63, name: "Dead Bush", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 63, tile: 33, transparent: true, plant: true },
  64: { id: 64, name: "Tall Grass", solid: false, opaque: false, harvest: null, hardness: 0.04, drops: 27, tile: 27, transparent: true, plant: true },
  65: { id: 65, name: "Dandelion", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 65, tile: 29, transparent: true, plant: true },
  66: { id: 66, name: "Glimmercap", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 66, tile: 35, transparent: true, plant: true, emit: 0.5 },
  67: { id: 67, name: "Spruce Log", solid: true, opaque: true, harvest: "axe", hardness: 1.0, drops: 67, tile: 36, tileSide: 37 },
  68: { id: 68, name: "Spruce Leaves", solid: true, opaque: false, harvest: "axe", hardness: 0.18, drops: 68, tile: 38, transparent: true },
};

export const ITEMS = {
  1: { name: "Dirt", place: 1, stack: 64, kind: "block" },
  2: { name: "Grass Block", place: 2, stack: 64, kind: "block" },
  3: { name: "Oak Log", place: 3, stack: 64, kind: "block" },
  4: { name: "Oak Leaves", place: 4, stack: 64, kind: "block" },
  5: { name: "Stone", place: 5, stack: 64, kind: "block" },
  6: { name: "Cobblestone", place: 6, stack: 64, kind: "block" },
  7: { name: "Lumenite", place: 7, stack: 64, kind: "block" },
  8: { name: "Bedrock", place: 8, stack: 64, kind: "block" },
  9: { name: "Sand", place: 9, stack: 64, kind: "block" },
  11: { name: "Oak Planks", place: 11, stack: 64, kind: "block" },
  12: { name: "Glass", place: 12, stack: 64, kind: "block" },
  13: { name: "Bricks", place: 13, stack: 64, kind: "block" },
  14: { name: "Pulse Relay", place: 14, stack: 16, kind: "block" },
  15: { name: "Forgekiln", place: 15, stack: 8, kind: "block" },
  16: { name: "Hopperwell", place: 16, stack: 8, kind: "block" },
  17: { name: "Signal Core", place: 17, stack: 8, kind: "block" },
  18: { name: "Coal", place: 18, stack: 64, kind: "block", fuel: 80 },
  19: { name: "Bed", place: 19, stack: 4, kind: "block" },
  20: { name: "Torch", place: 20, stack: 32, kind: "block" },
  21: { name: "Scaffold", place: 21, stack: 64, kind: "block" },
  22: { name: "Rootmat", place: 22, stack: 64, kind: "block" },
  23: { name: "Iron Ore", place: 23, stack: 64, kind: "block" },
  24: { name: "Lava", place: 24, stack: 16, kind: "block" },
  25: { name: "Snow Block", place: 25, stack: 64, kind: "block" },
  26: { name: "Ice", place: 26, stack: 64, kind: "block" },
  27: { name: "Tall Grass", place: 27, stack: 64, kind: "block" },
  28: { name: "Poppy", place: 28, stack: 64, kind: "block" },
  60: { name: "Gravel", place: 60, stack: 64, kind: "block" },
  61: { name: "Sandstone", place: 61, stack: 64, kind: "block" },
  62: { name: "Cactus", place: 62, stack: 64, kind: "block" },
  63: { name: "Dead Bush", place: 63, stack: 64, kind: "block" },
  65: { name: "Dandelion", place: 65, stack: 64, kind: "block", food: 1, heal: 0 },
  66: { name: "Glimmercap", place: 66, stack: 64, kind: "block", food: 2, heal: 1 },
  67: { name: "Spruce Log", place: 67, stack: 64, kind: "block" },
  68: { name: "Spruce Leaves", place: 68, stack: 64, kind: "block" },

  30: { name: "Stick", stack: 64, kind: "mat" },
  31: { name: "Gleamfruit", stack: 16, kind: "food", food: 4, heal: 1 },
  32: { name: "Rootbread", stack: 16, kind: "food", food: 7, heal: 2 },
  33: { name: "Gleamdust", stack: 64, kind: "mat" },
  34: { name: "Hollow Chitin", stack: 64, kind: "mat" },
  35: { name: "Copper Bit", stack: 64, kind: "mat" },
  36: { name: "Lumen Shard", stack: 64, kind: "mat" },
  37: { name: "Brick Tile", stack: 64, kind: "mat" },
  40: { name: "Wooden Pickaxe", stack: 1, kind: "tool", tool: "pick", power: 1.4, tier: 1, maxDur: 80 },
  41: { name: "Wooden Axe", stack: 1, kind: "tool", tool: "axe", power: 1.5, tier: 1, maxDur: 80 },
  42: { name: "Wooden Shovel", stack: 1, kind: "tool", tool: "shovel", power: 1.6, tier: 1, maxDur: 80 },
  43: { name: "Wooden Sword", stack: 1, kind: "tool", tool: "blade", power: 1.3, tier: 1, maxDur: 90, damage: 3 },
  44: { name: "Stone Pickaxe", stack: 1, kind: "tool", tool: "pick", power: 2.4, tier: 2, maxDur: 180 },
  45: { name: "Stone Axe", stack: 1, kind: "tool", tool: "axe", power: 2.3, tier: 2, maxDur: 180 },
  46: { name: "Stone Shovel", stack: 1, kind: "tool", tool: "shovel", power: 2.5, tier: 2, maxDur: 180 },
  47: { name: "Stone Sword", stack: 1, kind: "tool", tool: "blade", power: 1.6, tier: 2, maxDur: 200, damage: 5 },
  48: { name: "Lumen Pickaxe", stack: 1, kind: "tool", tool: "pick", power: 3.6, tier: 3, maxDur: 420 },
  49: { name: "Lumen Sword", stack: 1, kind: "tool", tool: "blade", power: 2.0, tier: 3, maxDur: 380, damage: 7 },
};

export const STRATA = [
  { id: "canopyverd", name: "Canopyverd", minY: 58, color: "#6aa37a", note: "Living canopy. Oak, flowers, and dusk moths." },
  { id: "soilmantle", name: "Soilmantle", minY: 46, color: "#6b5344", note: "Rooted earth. Soft digging and buried snacks." },
  { id: "emberband", name: "Emberband", minY: 32, color: "#b85a32", note: "Baked clay band. Fuel and kiln-ready earth." },
  { id: "grainreach", name: "Grainreach", minY: 18, color: "#8a8680", note: "Banded stone. Coal and iron seams hide here." },
  { id: "lumenvein", name: "Lumenvein", minY: 8, color: "#3ec6c8", note: "Crystal veins. Light that never belonged to the sun." },
  { id: "abyssbed", name: "Abyssbed", minY: 0, color: "#1b2430", note: "The pressed dark. Signal ruins sleep in the floor." },
];

export function strataAt(y) {
  for (const s of STRATA) {
    if (y >= s.minY) return s;
  }
  return STRATA[STRATA.length - 1];
}

export const RECIPES = [
  { id: "plank", out: { id: 11, n: 4 }, in: [{ id: 3, n: 1 }], station: "hand" },
  { id: "plank2", out: { id: 11, n: 4 }, in: [{ id: 67, n: 1 }], station: "hand" },
  { id: "rods", out: { id: 30, n: 4 }, in: [{ id: 11, n: 2 }], station: "hand" },
  { id: "torch", out: { id: 20, n: 4 }, in: [{ id: 30, n: 1 }, { id: 18, n: 1 }], station: "hand" },
  { id: "scaffold", out: { id: 21, n: 8 }, in: [{ id: 11, n: 3 }, { id: 30, n: 2 }], station: "hand" },
  { id: "bed", out: { id: 19, n: 1 }, in: [{ id: 11, n: 3 }, { id: 4, n: 3 }], station: "hand" },
  { id: "spick", out: { id: 40, n: 1 }, in: [{ id: 11, n: 3 }, { id: 30, n: 2 }], station: "hand" },
  { id: "saxe", out: { id: 41, n: 1 }, in: [{ id: 11, n: 3 }, { id: 30, n: 2 }], station: "hand" },
  { id: "sspad", out: { id: 42, n: 1 }, in: [{ id: 11, n: 1 }, { id: 30, n: 2 }], station: "hand" },
  { id: "sedge", out: { id: 43, n: 1 }, in: [{ id: 11, n: 2 }, { id: 30, n: 1 }], station: "hand" },
  { id: "gpick", out: { id: 44, n: 1 }, in: [{ id: 5, n: 3 }, { id: 30, n: 2 }], station: "hand" },
  { id: "gaxe", out: { id: 45, n: 1 }, in: [{ id: 5, n: 3 }, { id: 30, n: 2 }], station: "hand" },
  { id: "gspad", out: { id: 46, n: 1 }, in: [{ id: 5, n: 1 }, { id: 30, n: 2 }], station: "hand" },
  { id: "gedge", out: { id: 47, n: 1 }, in: [{ id: 5, n: 2 }, { id: 30, n: 1 }], station: "hand" },
  { id: "lpick", out: { id: 48, n: 1 }, in: [{ id: 36, n: 3 }, { id: 30, n: 2 }], station: "hand" },
  { id: "ledge", out: { id: 49, n: 1 }, in: [{ id: 36, n: 2 }, { id: 34, n: 1 }, { id: 30, n: 1 }], station: "hand" },
  { id: "kiln", out: { id: 15, n: 1 }, in: [{ id: 6, n: 8 }], station: "hand" },
  { id: "relay", out: { id: 14, n: 2 }, in: [{ id: 36, n: 1 }, { id: 35, n: 2 }, { id: 5, n: 2 }], station: "hand" },
  { id: "hopper", out: { id: 16, n: 1 }, in: [{ id: 11, n: 5 }, { id: 35, n: 2 }], station: "hand" },
  { id: "bread", out: { id: 32, n: 2 }, in: [{ id: 31, n: 3 }, { id: 22, n: 1 }], station: "hand" },
  { id: "brick", out: { id: 13, n: 4 }, in: [{ id: 37, n: 4 }], station: "hand" },
  { id: "core", out: { id: 17, n: 1 }, in: [{ id: 36, n: 4 }, { id: 35, n: 2 }, { id: 33, n: 2 }], station: "hand" },
  { id: "sandstone", out: { id: 61, n: 1 }, in: [{ id: 9, n: 4 }], station: "hand" },
];

export const SMELTS = {
  7: { out: 36, time: 6 },
  23: { out: 35, time: 5 },
  6: { out: 37, time: 4 },
  9: { out: 12, time: 4 },
};

export function isSolid(id) {
  const b = BLOCKS[id];
  return !!(b && b.solid);
}

export function isOpaque(id) {
  const b = BLOCKS[id];
  return !!(b && b.opaque);
}

export function isFluid(id) {
  const b = BLOCKS[id];
  return !!(b && b.fluid);
}

export function emitOf(id) {
  const b = BLOCKS[id];
  return (b && b.emit) || 0;
}

export function tileFor(id, face) {
  const b = BLOCKS[id];
  if (!b) return 0;
  if (face === 2 && b.tile != null && b.tileSide != null) return b.tile; // +Y/top
  if (face === 3 && b.tileBottom != null) return b.tileBottom; // -Y/bottom
  if (b.tileSide != null && (face < 2 || face >= 4)) return b.tileSide;
  return b.tile || 0;
}
