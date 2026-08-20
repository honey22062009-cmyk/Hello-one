/**
 * Strataforge block & item registry.
 *
 * Block IDs 0-28 keep their original meaning (save compatibility).
 * New blocks added by the overhaul start at 60 so old saves stay valid.
 * `ITEMS` maps an id to a placeable/inventory entry; block ids and item
 * ids are separate namespaces that intentionally overlap in the middle
 * range (30-49 are materials/tools, not blocks).
 */

export const AIR = 0;

export const BLOCKS = {
  0: { id: 0, name: "Air", solid: false, opaque: false, harvest: null, hardness: 0, drops: null },
  1: { id: 1, name: "Soilmantle", solid: true, opaque: true, harvest: "shovel", hardness: 0.45, drops: 1, tile: 1 },
  2: { id: 2, name: "Verdant Cap", solid: true, opaque: true, harvest: "shovel", hardness: 0.5, drops: 1, tile: 2, tileSide: 3, tileBottom: 1 },
  3: { id: 3, name: "Veinwood", solid: true, opaque: true, harvest: "axe", hardness: 1.1, drops: 3, tile: 4, tileSide: 5 },
  4: { id: 4, name: "Frondveil", solid: true, opaque: false, harvest: "axe", hardness: 0.2, drops: 4, tile: 6, transparent: true },
  5: { id: 5, name: "Stonegrain", solid: true, opaque: true, harvest: "pick", hardness: 2.0, drops: 5, tile: 7, needTool: true },
  6: { id: 6, name: "Emberclay", solid: true, opaque: true, harvest: "shovel", hardness: 0.7, drops: 6, tile: 8 },
  7: { id: 7, name: "Lumenite", solid: true, opaque: true, harvest: "pick", hardness: 3.2, drops: 7, tile: 9, needTool: true, emit: 0.55 },
  8: { id: 8, name: "Abyssite", solid: true, opaque: true, harvest: "pick", hardness: 4.6, drops: 8, tile: 10, needTool: true },
  9: { id: 9, name: "Sandrift", solid: true, opaque: true, harvest: "shovel", hardness: 0.4, drops: 9, tile: 11 },
  10: { id: 10, name: "Stillwater", solid: false, opaque: false, harvest: null, hardness: 0, drops: null, tile: 12, fluid: true, transparent: true },
  11: { id: 11, name: "Barkplank", solid: true, opaque: true, harvest: "axe", hardness: 0.85, drops: 11, tile: 13 },
  12: { id: 12, name: "Glassheet", solid: true, opaque: false, harvest: "pick", hardness: 0.3, drops: 12, tile: 14, transparent: true },
  13: { id: 13, name: "Brickburn", solid: true, opaque: true, harvest: "pick", hardness: 2.1, drops: 13, tile: 15, needTool: true },
  14: { id: 14, name: "Pulse Relay", solid: true, opaque: true, harvest: "pick", hardness: 1.4, drops: 14, tile: 16, machine: "relay" },
  15: { id: 15, name: "Forgekiln", solid: true, opaque: true, harvest: "pick", hardness: 2.4, drops: 15, tile: 17, machine: "kiln", needTool: true },
  16: { id: 16, name: "Hopperwell", solid: true, opaque: true, harvest: "axe", hardness: 1.3, drops: 16, tile: 18, machine: "hopper" },
  17: { id: 17, name: "Signal Core", solid: true, opaque: true, harvest: "pick", hardness: 3.8, drops: 17, tile: 19, emit: 0.8, needTool: true },
  18: { id: 18, name: "Cindercoal", solid: true, opaque: true, harvest: "pick", hardness: 1.6, drops: 18, tile: 20, needTool: true },
  19: { id: 19, name: "Bedrest", solid: true, opaque: true, harvest: "axe", hardness: 0.6, drops: 19, tile: 21 },
  20: { id: 20, name: "Torchglow", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 20, tile: 22, emit: 1.0, plant: true },
  21: { id: 21, name: "Scaffold", solid: true, opaque: false, harvest: "axe", hardness: 0.4, drops: 21, tile: 23, transparent: true },
  22: { id: 22, name: "Rootmat", solid: true, opaque: true, harvest: "shovel", hardness: 0.55, drops: 22, tile: 24 },
  23: { id: 23, name: "Copperseam", solid: true, opaque: true, harvest: "pick", hardness: 2.6, drops: 23, tile: 25, needTool: true },
  24: { id: 24, name: "Magmaflow", solid: false, opaque: false, harvest: null, hardness: 100, drops: null, tile: 26, fluid: true, transparent: true, emit: 1.25 },
  25: { id: 25, name: "Frostcap", solid: true, opaque: true, harvest: "shovel", hardness: 0.35, drops: 25, tile: 27 },
  26: { id: 26, name: "Clearice", solid: true, opaque: false, harvest: "pick", hardness: 0.45, drops: 26, tile: 28, transparent: true },
  27: { id: 27, name: "Wildgrass", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 27, tile: 29, transparent: true, plant: true },
  28: { id: 28, name: "Bloomstalk", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 28, tile: 30, transparent: true, plant: true },

  // --- Overhaul additions (id >= 60) ---
  60: { id: 60, name: "Gravelrind", solid: true, opaque: true, harvest: "shovel", hardness: 0.55, drops: 60, tile: 31 },
  61: { id: 61, name: "Sandstone", solid: true, opaque: true, harvest: "pick", hardness: 1.2, drops: 61, tile: 32 },
  62: { id: 62, name: "Pricklepine", solid: false, opaque: false, harvest: null, hardness: 0.12, drops: 62, tile: 33, transparent: true, plant: true },
  63: { id: 63, name: "Deadbrush", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 63, tile: 34, transparent: true, plant: true },
  64: { id: 64, name: "Tallgrass", solid: false, opaque: false, harvest: null, hardness: 0.04, drops: 27, tile: 35, transparent: true, plant: true },
  65: { id: 65, name: "Berrybush", solid: false, opaque: false, harvest: null, hardness: 0.06, drops: 65, tile: 36, transparent: true, plant: true },
  66: { id: 66, name: "Glimmercap", solid: false, opaque: false, harvest: null, hardness: 0.05, drops: 66, tile: 37, transparent: true, plant: true, emit: 0.5 },
  67: { id: 67, name: "Pinewood", solid: true, opaque: true, harvest: "axe", hardness: 1.0, drops: 67, tile: 38, tileSide: 39 },
  68: { id: 68, name: "Pinefrond", solid: true, opaque: false, harvest: "axe", hardness: 0.18, drops: 68, tile: 40, transparent: true },
};

export const ITEMS = {
  1: { name: "Soilmantle", place: 1, stack: 64, kind: "block" },
  2: { name: "Verdant Cap", place: 2, stack: 64, kind: "block" },
  3: { name: "Veinwood", place: 3, stack: 64, kind: "block" },
  4: { name: "Frondveil", place: 4, stack: 64, kind: "block" },
  5: { name: "Stonegrain", place: 5, stack: 64, kind: "block" },
  6: { name: "Emberclay", place: 6, stack: 64, kind: "block" },
  7: { name: "Lumenite", place: 7, stack: 64, kind: "block" },
  8: { name: "Abyssite", place: 8, stack: 64, kind: "block" },
  9: { name: "Sandrift", place: 9, stack: 64, kind: "block" },
  11: { name: "Barkplank", place: 11, stack: 64, kind: "block" },
  12: { name: "Glassheet", place: 12, stack: 64, kind: "block" },
  13: { name: "Brickburn", place: 13, stack: 64, kind: "block" },
  14: { name: "Pulse Relay", place: 14, stack: 16, kind: "block" },
  15: { name: "Forgekiln", place: 15, stack: 8, kind: "block" },
  16: { name: "Hopperwell", place: 16, stack: 8, kind: "block" },
  17: { name: "Signal Core", place: 17, stack: 8, kind: "block" },
  18: { name: "Cindercoal", place: 18, stack: 64, kind: "block", fuel: 80 },
  19: { name: "Bedrest", place: 19, stack: 4, kind: "block" },
  20: { name: "Torchglow", place: 20, stack: 32, kind: "block" },
  21: { name: "Scaffold", place: 21, stack: 64, kind: "block" },
  22: { name: "Rootmat", place: 22, stack: 64, kind: "block" },
  23: { name: "Copperseam", place: 23, stack: 64, kind: "block" },
  24: { name: "Magmaflow", place: 24, stack: 16, kind: "block" },
  25: { name: "Frostcap", place: 25, stack: 64, kind: "block" },
  26: { name: "Clearice", place: 26, stack: 64, kind: "block" },
  27: { name: "Wildgrass", place: 27, stack: 64, kind: "block" },
  28: { name: "Bloomstalk", place: 28, stack: 64, kind: "block" },
  60: { name: "Gravelrind", place: 60, stack: 64, kind: "block" },
  61: { name: "Sandstone", place: 61, stack: 64, kind: "block" },
  62: { name: "Pricklepine", place: 62, stack: 64, kind: "block" },
  63: { name: "Deadbrush", place: 63, stack: 64, kind: "block" },
  65: { name: "Berrybush", place: 65, stack: 64, kind: "block", food: 1, heal: 0 },
  66: { name: "Glimmercap", place: 66, stack: 64, kind: "block", food: 2, heal: 1 },
  67: { name: "Pinewood", place: 67, stack: 64, kind: "block" },
  68: { name: "Pinefrond", place: 68, stack: 64, kind: "block" },

  30: { name: "Splint Rod", stack: 64, kind: "mat" },
  31: { name: "Gleamfruit", stack: 16, kind: "food", food: 4, heal: 1 },
  32: { name: "Rootbread", stack: 16, kind: "food", food: 7, heal: 2 },
  33: { name: "Gleamdust", stack: 64, kind: "mat" },
  34: { name: "Hollow Chitin", stack: 64, kind: "mat" },
  35: { name: "Copper Bit", stack: 64, kind: "mat" },
  36: { name: "Lumen Shard", stack: 64, kind: "mat" },
  37: { name: "Brick Tile", stack: 64, kind: "mat" },
  40: { name: "Splint Pick", stack: 1, kind: "tool", tool: "pick", power: 1.4, tier: 1, maxDur: 80 },
  41: { name: "Splint Axe", stack: 1, kind: "tool", tool: "axe", power: 1.5, tier: 1, maxDur: 80 },
  42: { name: "Splint Spade", stack: 1, kind: "tool", tool: "shovel", power: 1.6, tier: 1, maxDur: 80 },
  43: { name: "Splint Edge", stack: 1, kind: "tool", tool: "blade", power: 1.3, tier: 1, maxDur: 90, damage: 3 },
  44: { name: "Grain Pick", stack: 1, kind: "tool", tool: "pick", power: 2.4, tier: 2, maxDur: 180 },
  45: { name: "Grain Axe", stack: 1, kind: "tool", tool: "axe", power: 2.3, tier: 2, maxDur: 180 },
  46: { name: "Grain Spade", stack: 1, kind: "tool", tool: "shovel", power: 2.5, tier: 2, maxDur: 180 },
  47: { name: "Grain Edge", stack: 1, kind: "tool", tool: "blade", power: 1.6, tier: 2, maxDur: 200, damage: 5 },
  48: { name: "Lumen Pick", stack: 1, kind: "tool", tool: "pick", power: 3.6, tier: 3, maxDur: 420 },
  49: { name: "Lumen Edge", stack: 1, kind: "tool", tool: "blade", power: 2.0, tier: 3, maxDur: 380, damage: 7 },
};

export const STRATA = [
  { id: "canopyverd", name: "Canopyverd", minY: 40, color: "#6aa37a", note: "Living canopy. Veinwood, gleamfruit, and dusk moths." },
  { id: "soilmantle", name: "Soilmantle", minY: 34, color: "#6b5344", note: "Rooted earth. Soft digging and buried snacks." },
  { id: "emberband", name: "Emberband", minY: 24, color: "#b85a32", note: "Baked clay band. Fuel and kiln-ready earth." },
  { id: "grainreach", name: "Grainreach", minY: 14, color: "#8a8680", note: "Banded stone. Cindercoal seams hide here." },
  { id: "lumenvein", name: "Lumenvein", minY: 6, color: "#3ec6c8", note: "Crystal veins. Light that never belonged to the sun." },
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
