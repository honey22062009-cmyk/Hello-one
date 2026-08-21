/**
 * Procedural texture atlas — Minecraft Pocket Edition style.
 * 16px tiles in a 16-column atlas (4 rows => 64 tiles). All tiles are
 * generated deterministically from code so the game ships without external
 * image dependencies. Item/tool sprites for the hotbar & inventory are also
 * drawn here (16px MC-style icons scaled up with nearest-neighbour).
 */

export const TILE = 16;
export const COLS = 16;
export const ROWS = 4;
export const ATLAS_SIZE = TILE * COLS;

function rnd(n) {
  let x = (n | 0) * 1103515245 + 12345;
  x = ((x >>> 16) & 32767) / 32767;
  x = (((x * 1103515245 + 12345) >>> 16) & 32767) / 32767;
  return x;
}

function sn(x, y, s) {
  return rnd((x * 31 + y * 17 + s * 101) | 0);
}

function setP(d, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= ATLAS_SIZE || y >= ATLAS_SIZE) return;
  const i = (y * ATLAS_SIZE + x) * 4;
  d[i] = r;
  d[i + 1] = g;
  d[i + 2] = b;
  d[i + 3] = a;
}

function fillTile(d, tx, ty, fn) {
  const ox = tx * TILE;
  const oy = ty * TILE;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const c = fn(x, y, rnd((tx * 97 + ty * 13 + x * 17 + y * 31) | 0), sn(x, y, tx * 7 + ty * 3));
      setP(d, ox + x, oy + y, c[0], c[1], c[2], c[3] ?? 255);
    }
  }
}

function clamp(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function mul(c, f) {
  return [clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), c[3]];
}

let _atlasCache = null;

export function buildAtlas() {
  if (_atlasCache) return _atlasCache;
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_SIZE;
  canvas.height = TILE * ROWS;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const img = ctx.createImageData(canvas.width, canvas.height);
  const d = img.data;

  // 0 dirt — brown with pebbles
  fillTile(d, 0, 0, (x, y, r, s) => {
    const n = 121 + r * 26 + (Math.sin(x * 1.7 + s * 9 + y * 0.7) > 0.6 ? 8 : 0);
    if (r > 0.94) return [clamp(n * 0.72), clamp(n * 0.62), clamp(n * 0.48)];
    return [clamp(n + 6), clamp(n - 14), clamp(n - 34)];
  });

  // 1 grass top — saturated green
  fillTile(d, 1, 0, (x, y, r, s) => {
    const n = 116 + r * 34 + (Math.sin(x * 2.1 + s * 7 + y * 0.6) > 0.55 ? 14 : 0);
    return [clamp(n * 0.5), clamp(n + 18), clamp(n * 0.52)];
  });

  // 2 grass side — dirt with jagged green strip
  fillTile(d, 2, 0, (x, y, r, s) => {
    const edge = y < 2 + ((x * 7 + s * 13) % 3);
    if (edge) {
      const n = 118 + r * 30;
      return [clamp(n * 0.5), clamp(n + 16), clamp(n * 0.52)];
    }
    const n = 121 + r * 24 + (Math.sin(x * 1.7 + s * 5) > 0.6 ? 8 : 0);
    return [clamp(n + 6), clamp(n - 14), clamp(n - 34)];
  });

  // 3 oak log top — light rings
  fillTile(d, 3, 0, (x, y, r, s) => {
    const cx = x - 7.5, cy = y - 7.5;
    const dist = Math.sqrt(cx * cx + cy * cy);
    const ring = Math.sin(dist * 1.35 + s * 2) > 0 ? 1 : 0;
    const n = 176 + ring * 34 + r * 14;
    return [clamp(n - 18), clamp(n - 40), clamp(n - 58)];
  });

  // 4 oak log side — vertical bark streaks
  fillTile(d, 4, 0, (x, y, r, s) => {
    const streak = (x % 5 === 0) || (x % 5 === 3 && y % 7 === 0);
    const n = 106 + r * 22 + (Math.sin(y * 0.9 + x) > 0.5 ? 10 : 0);
    if (streak) return [clamp(n * 0.6), clamp(n * 0.48), clamp(n * 0.32)];
    return [clamp(n), clamp(n - 26), clamp(n - 48)];
  });

  // 5 oak leaves — cutout green with holes
  fillTile(d, 5, 0, (x, y, r, s) => {
    const hole = r < 0.22 || ((x + y * 3) % 9 === 0 && r < 0.7);
    if (hole) return [0, 0, 0, 0];
    const n = 70 + r * 44 + (Math.sin(x * 1.9 + y * 0.8 + s * 6) > 0.4 ? 12 : 0);
    return [clamp(n * 0.45), clamp(n + 10), clamp(n * 0.48), 255];
  });

  // 6 stone — gray noise
  fillTile(d, 6, 0, (x, y, r, s) => {
    const n = 127 + r * 18 + (Math.sin(x * 1.4 + s * 8 + y) > 0.7 ? -10 : 0);
    return [clamp(n), clamp(n), clamp(n + 3)];
  });

  // 7 cobblestone — rounded blobs with dark mortar
  fillTile(d, 7, 0, (x, y, r, s) => {
    const bx = (x % 8), by = (y % 8);
    const mortar = bx < 1 || by < 1 || bx > 6 || by > 6;
    if (mortar) return [58, 58, 62];
    const n = 134 + r * 24 + (bx + by) * 2;
    return [clamp(n), clamp(n), clamp(n + 4)];
  });

  // 8 lumenite — glowing teal crystal
  fillTile(d, 8, 0, (x, y, r, s) => {
    const crystal = r > 0.7 || ((x + y) % 7 === 0 && r > 0.3);
    if (crystal) return [90 + r * 90, 230, 240];
    return [30, 74, 84];
  });

  // 9 bedrock — dark mottled
  fillTile(d, 9, 0, (x, y, r, s) => {
    const n = 48 + r * 44 + ((x * 7 + y * 13) % 11 < 3 ? 12 : 0);
    return [clamp(n), clamp(n + 4), clamp(n + 10)];
  });

  // 10 sand — tan noise
  fillTile(d, 10, 0, (x, y, r, s) => {
    const n = 219 + r * 22 + (Math.sin(x * 1.5 + s * 4 + y) > 0.6 ? 8 : 0);
    return [clamp(n), clamp(n - 12), clamp(n - 66)];
  });

  // 11 water — blue with ripples, translucent
  fillTile(d, 11, 0, (x, y, r, s) => {
    const w = Math.sin(x * 0.9 + s * 5 + y * 0.5) > 0.3 ? 10 : 0;
    return [clamp(48 + w), clamp(96 + w * 0.6), clamp(210 + w), 190];
  });

  // 12 oak planks — tan boards with seams
  fillTile(d, 12, 0, (x, y, r, s) => {
    const seam = y % 4 === 0 || x % 8 === 0;
    const n = 168 + r * 24 + (Math.sin(x * 0.8 + y) > 0.4 ? 8 : 0);
    if (seam) return [clamp(n * 0.55), clamp(n * 0.42), clamp(n * 0.3)];
    return [clamp(n), clamp(n - 26), clamp(n - 52)];
  });

  // 13 glass — near transparent, white border
  fillTile(d, 13, 0, (x, y, r) => {
    const edge = x < 1 || y < 1 || x > 14 || y > 14;
    if (edge) return [235, 248, 255, 120];
    return [210, 235, 248, 30];
  });

  // 14 brick — red bricks with mortar
  fillTile(d, 14, 0, (x, y, r, s) => {
    const by = y % 4;
    const bx = (x + (Math.floor(y / 4) % 2) * 4) % 8;
    if (bx === 0 || by === 0) return [72, 62, 56];
    const n = 178 + r * 26 + (Math.sin(x * 1.2 + s * 3) > 0.5 ? 12 : 0);
    return [clamp(n), clamp(n - 60), clamp(n - 74)];
  });

  // 15 pulse relay — dark tech plate
  fillTile(d, 15, 0, (x, y, r, s) => {
    const cx = Math.abs(x - 8), cy = Math.abs(y - 8);
    if (cx < 2 || cy < 2) return [40, 208, 196];
    const n = 88 + r * 14;
    return [clamp(n), clamp(n - 6), clamp(n - 12)];
  });

  // 16 forgekiln — furnace face
  fillTile(d, 16, 0, (x, y, r, s) => {
    const mouth = x > 4 && x < 12 && y > 7 && y < 14;
    const topBand = y < 2;
    if (mouth) return [250, 100 + r * 50, 24];
    if (topBand) return [110, 106, 104];
    const n = 92 + r * 12;
    return [clamp(n), clamp(n - 4), clamp(n - 8)];
  });

  // 17 hopperwell — wood funnel
  fillTile(d, 17, 0, (x, y, r) => {
    const funnel = Math.abs(x - 8) < (y / 3 + 1.5);
    if (funnel) return [52, 48, 42];
    const n = 128 + r * 16;
    return [clamp(n), clamp(n - 24), clamp(n - 44)];
  });

  // 18 signal core — glowing center
  fillTile(d, 18, 0, (x, y, r) => {
    const cx = x - 8, cy = y - 8;
    const d2 = cx * cx + cy * cy;
    if (d2 < 8) return [110, 255, 246];
    if (d2 < 20) return [40, 140, 140];
    if (r > 0.92) return [80, 220, 210];
    return [30, 52, 60];
  });

  // 19 coal ore — stone with black lumps
  fillTile(d, 19, 0, (x, y, r, s) => {
    const blob = r > 0.86 && (x + y) % 5 !== 0;
    if (blob) return [34, 30, 30];
    const n = 127 + r * 18;
    return [clamp(n), clamp(n), clamp(n + 3)];
  });

  // 20 bed — red blanket + frame
  fillTile(d, 20, 0, (x, y, r) => {
    if (y < 3) return [96, 70, 46];
    const n = 160 + r * 20;
    return [clamp(n), clamp(n - 90), clamp(n - 96)];
  });

  // 21 torch — stick + flame
  fillTile(d, 21, 0, (x, y, r) => {
    if (y < 6) {
      if (Math.abs(x - 8) < 2) return [255, 190 + r * 40, 60];
      return [0, 0, 0, 0];
    }
    if (Math.abs(x - 8) < 2) return [120, 82, 46];
    return [0, 0, 0, 0];
  });

  // 22 rootmat — dark mossy earth
  fillTile(d, 22, 0, (x, y, r, s) => {
    const n = 96 + r * 20 + (Math.sin(x * 1.6 + s * 4 + y) > 0.5 ? 10 : 0);
    if (r > 0.82) return [clamp(n * 0.5), clamp(n * 0.62), clamp(n * 0.44)];
    return [clamp(n), clamp(n - 10), clamp(n - 26)];
  });

  // 23 iron ore — stone with tan lumps
  fillTile(d, 23, 0, (x, y, r, s) => {
    const blob = r > 0.84 && (x + y * 3) % 7 !== 0;
    if (blob) return [216, 172, 146];
    const n = 127 + r * 18;
    return [clamp(n), clamp(n), clamp(n + 3)];
  });

  // 24 lava — bright orange
  fillTile(d, 24, 0, (x, y, r, s) => {
    const vein = Math.sin(x * 1.1 + s * 6 + y * 0.7) > 0.4;
    if (vein) return [255, 190 - r * 30, 50];
    return [198 + r * 40, 60 + r * 20, 12];
  });

  // 25 snow block — white
  fillTile(d, 25, 0, (x, y, r, s) => {
    const n = 236 + r * 18 + (Math.sin(x * 1.8 + s * 5 + y) > 0.55 ? 6 : 0);
    return [clamp(n), clamp(n + 2), clamp(n + 8)];
  });

  // 26 ice — translucent light blue with cracks
  fillTile(d, 26, 0, (x, y, r) => {
    const crack = (x + y * 2) % 11 === 0 || (Math.abs(x - y) % 13 === 0);
    if (crack) return [190, 230, 255, 200];
    return [150, 205, 245, 160];
  });

  // 27 tall grass — green blades, transparent
  fillTile(d, 27, 0, (x, y, r) => {
    const blade =
      Math.abs(x - 8 + Math.sin(y * 0.5) * 3) < 2 ||
      Math.abs(x - 4 + Math.sin(y * 0.4) * 2) < 1.5 ||
      Math.abs(x - 12 + Math.sin(y * 0.6 + 1) * 2) < 1.5;
    if (!blade || y < 1) return [0, 0, 0, 0];
    return [clamp(60 + r * 30), clamp(140 + r * 50), clamp(60 + r * 20), 255];
  });

  // 28 poppy — red flower
  fillTile(d, 28, 0, (x, y, r) => {
    const stem = Math.abs(x - 8) < 1.5 && y > 9;
    const head = (x - 8) * (x - 8) + (y - 6) * (y - 6) < 18;
    if (head) return [222 + r * 30, 40 + r * 20, 36];
    if (stem) return [56, 150 + r * 40, 58];
    return [0, 0, 0, 0];
  });

  // 29 dandelion — yellow flower
  fillTile(d, 29, 0, (x, y, r) => {
    const stem = Math.abs(x - 8) < 1.5 && y > 9;
    const head = (x - 8) * (x - 8) + (y - 6) * (y - 6) < 16;
    if (head) return [240 + r * 14, 208 + r * 30, 60];
    if (stem) return [56, 150 + r * 40, 58];
    return [0, 0, 0, 0];
  });

  // 30 gravel — mixed gray-brown
  fillTile(d, 30, 0, (x, y, r, s) => {
    const n = 126 + r * 40 + (Math.sin(x * 2.2 + s * 8) > 0.5 ? 14 : 0);
    return [clamp(n), clamp(n - 8), clamp(n - 18)];
  });

  // 31 sandstone — tan bands
  fillTile(d, 31, 0, (x, y, r, s) => {
    const band = (y % 4 === 0) ? -14 : 0;
    const n = 214 + r * 16 + band + (Math.sin(x * 1.1 + s * 3) > 0.5 ? 6 : 0);
    return [clamp(n), clamp(n - 16), clamp(n - 48)];
  });

  // 32 cactus — green with border
  fillTile(d, 32, 0, (x, y, r, s) => {
    const edge = x < 2 || x > 13;
    const n = 84 + r * 30 + (Math.sin(y * 1.2 + s * 4) > 0.4 ? 12 : 0);
    if (edge) return [clamp(n - 34), clamp(n - 14), clamp(n - 10)];
    return [clamp(n + 4), clamp(n + 18), clamp(n + 10)];
  });

  // 33 dead bush — brown twigs, transparent
  fillTile(d, 33, 0, (x, y, r) => {
    const twig =
      Math.abs(x - 8 + Math.sin(y * 0.5) * 4) < 1.5 ||
      Math.abs(x - 5 + Math.sin(y * 0.4) * 3) < 1.5 ||
      Math.abs(x - 11 + Math.sin(y * 0.6) * 3) < 1.5;
    if (!twig || y < 1) return [0, 0, 0, 0];
    return [clamp(140 + r * 30), clamp(118 + r * 20), clamp(84 + r * 16), 255];
  });

  // 34 scaffold — wood lattice
  fillTile(d, 34, 0, (x, y, r) => {
    const bar = x % 4 < 2 && y % 4 < 2;
    if (!bar) return [0, 0, 0, 0];
    const n = 160 + r * 20;
    return [clamp(n), clamp(n - 30), clamp(n - 56), 255];
  });

  // 35 glimmercap — glowing teal mushroom
  fillTile(d, 35, 0, (x, y, r) => {
    const cap = y < 7 && Math.abs(x - 8) < 5;
    if (cap) return [clamp(120 + r * 60), clamp(220 + r * 30), clamp(180 + r * 40), 255];
    const stem = Math.abs(x - 8) < 2.5;
    if (stem) return [222, 208, 170, 255];
    return [0, 0, 0, 0];
  });

  // 36 spruce log top — dark rings
  fillTile(d, 36, 0, (x, y, r, s) => {
    const cx = x - 7.5, cy = y - 7.5;
    const dist = Math.sqrt(cx * cx + cy * cy);
    const ring = Math.sin(dist * 1.3 + s * 2) > 0 ? 1 : 0;
    const n = 128 + ring * 26 + r * 10;
    return [clamp(n - 30), clamp(n - 40), clamp(n - 52)];
  });

  // 37 spruce log side — dark bark
  fillTile(d, 37, 0, (x, y, r, s) => {
    const streak = (x % 4 === 0) || (x % 4 === 2 && y % 9 === 0);
    const n = 92 + r * 18 + (Math.sin(y * 1.1 + x) > 0.5 ? 8 : 0);
    if (streak) return [clamp(n * 0.55), clamp(n * 0.48), clamp(n * 0.4)];
    return [clamp(n), clamp(n - 18), clamp(n - 34)];
  });

  // 38 spruce leaves — dark green cutout
  fillTile(d, 38, 0, (x, y, r, s) => {
    const hole = r < 0.24 || ((x * 2 + y) % 9 === 0 && r < 0.72);
    if (hole) return [0, 0, 0, 0];
    const n = 54 + r * 34 + (Math.sin(x * 2.2 + s * 7 + y) > 0.4 ? 10 : 0);
    return [clamp(n * 0.4), clamp(n + 6), clamp(n * 0.4), 255];
  });

  // 39..63 spare — soft neutral stone so a bad tile never looks broken
  for (let t = 39; t < COLS * ROWS; t++) {
    const tx = t % COLS, ty = Math.floor(t / COLS);
    fillTile(d, tx, ty, (x, y, r, s) => {
      const n = 120 + r * 40 + (Math.sin(x * 1.3 + s * 6 + y) > 0.5 ? 12 : 0);
      return [clamp(n), clamp(n), clamp(n + 6)];
    });
  }

  ctx.putImageData(img, 0, 0);
  _atlasCache = canvas;
  return canvas;
}

export function atlasUVs(tileIndex) {
  const t = Math.max(0, tileIndex | 0);
  const u = (t % COLS) / COLS;
  const v = Math.floor(t / COLS) / ROWS;
  return { u, v, w: 1 / COLS, h: 1 / ROWS };
}

/* ------------------------------------------------------------------ */
/* Item & tool sprites (16px MC-style icons)                           */
/* ------------------------------------------------------------------ */

const BLOCK_TILE_FOR_ITEM = {
  1: 0, 2: 1, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 11: 12, 12: 13, 13: 14,
  14: 15, 15: 16, 16: 17, 17: 18, 18: 19, 19: 20, 20: 21, 21: 34, 22: 22, 23: 23,
  24: 24, 25: 25, 26: 26, 27: 27, 28: 28, 60: 30, 61: 31, 62: 32, 63: 33, 64: 27,
  65: 29, 66: 35, 67: 37, 68: 38,
};

/** Draw a tool sprite at 16px logical size. */
function drawTool(x, type, tierColor, darkColor) {
  x.clearRect(0, 0, 16, 16);
  const px = (a, b) => x.fillRect(a, b, 1, 1);
  const blade = (a, b, w, h) => x.fillRect(a, b, w, h);
  if (type === "pickaxe") {
    x.fillStyle = "#6b4a2c";
    for (let i = 0; i < 11; i++) px(2 + i, 14 - i);              // handle
    x.fillStyle = tierColor;
    blade(3, 2, 8, 2);                                            // head bar
    blade(4, 4, 2, 2); blade(8, 4, 2, 2);                        // prongs
    x.fillStyle = darkColor;
    blade(3, 1, 8, 1);
  } else if (type === "axe") {
    x.fillStyle = "#6b4a2c";
    for (let i = 0; i < 11; i++) px(3 + i, 14 - i);
    x.fillStyle = tierColor;
    blade(2, 1, 8, 4);                                           // head block
    x.fillStyle = darkColor;
    blade(2, 1, 8, 1); blade(2, 1, 1, 4);
  } else if (type === "shovel") {
    x.fillStyle = "#6b4a2c";
    for (let i = 0; i < 11; i++) px(3 + i, 14 - i);
    x.fillStyle = tierColor;
    blade(2, 1, 7, 2);
    blade(3, 3, 5, 1);
  } else if (type === "sword") {
    x.fillStyle = tierColor;
    blade(6, 0, 3, 10);                                          // blade
    blade(7, 10, 1, 1);
    x.fillStyle = darkColor;
    blade(5, 10, 5, 2);                                          // guard
    blade(5, 10, 1, 2); blade(9, 10, 1, 2);
    x.fillStyle = "#6b4a2c";
    blade(7, 12, 2, 3);                                          // handle
    blade(6, 15, 3, 1);                                          // pommel
  }
}

const TIER_COLORS = {
  1: ["#c8a06a", "#8a6a3c"],   // wood
  2: ["#b0b0b0", "#7a7a7a"],   // stone
  3: ["#7ef0ff", "#3aa8b8"],   // lumen
};

/** 28px MC-style item sprite as a data URL. Cached by caller. */
export function itemSprite(id, size = 28) {
  const atlas = buildAtlas();
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = false;

  const drawBlock = (tileIndex) => {
    const { u, v, w, h } = atlasUVs(tileIndex);
    x.drawImage(atlas, u * ATLAS_SIZE, v * ATLAS_SIZE, TILE, TILE, 0, 0, size, size);
  };

  const scale = size / 16;
  x.save();
  x.scale(scale, scale);

  const blockTile = BLOCK_TILE_FOR_ITEM[id];
  if (blockTile != null) {
    x.restore();
    drawBlock(blockTile);
    return c.toDataURL();
  }

  if (id >= 40 && id <= 49) {
    // tools: 40-43 wooden, 44-47 stone, 48-49 lumen
    const tier = id >= 48 ? 3 : id >= 44 ? 2 : 1;
    const type = id % 4 === 0 ? "pickaxe" : id % 4 === 1 ? "axe" : id % 4 === 2 ? "shovel" : "sword";
    const [light, dark] = TIER_COLORS[tier];
    drawTool(x, type, light, dark);
    x.restore();
    return c.toDataURL();
  }

  // food / materials
  if (id === 31) {
    x.fillStyle = "#ff7b8a"; x.beginPath(); x.arc(8, 8, 4.5, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#d94a5a"; x.beginPath(); x.arc(7, 9, 3, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#7a4a2a"; x.fillRect(8, 2, 1, 3); x.fillRect(6, 2, 3, 1);
  } else if (id === 32) {
    x.fillStyle = "#d8a050"; x.fillRect(3, 5, 10, 7);
    x.fillStyle = "#c08838"; x.fillRect(3, 5, 10, 2);
    x.fillStyle = "#f0d090"; x.fillRect(4, 8, 2, 2); x.fillRect(9, 9, 2, 2);
  } else if (id === 30) {
    x.fillStyle = "#c9a06a"; x.fillRect(7, 2, 2, 12); x.fillRect(5, 2, 6, 2);
  } else if (id === 33) {
    x.fillStyle = "#a8fff0"; x.fillRect(6, 2, 4, 3); x.fillRect(4, 5, 8, 4); x.fillRect(6, 9, 4, 4);
  } else if (id === 34) {
    x.fillStyle = "#6a5850"; x.fillRect(3, 3, 10, 9); x.fillRect(5, 5, 6, 6);
  } else if (id === 35) {
    x.fillStyle = "#d4924a"; x.fillRect(6, 5, 4, 6); x.fillRect(4, 7, 8, 2);
  } else if (id === 36) {
    x.fillStyle = "#7ef0ff"; x.fillRect(5, 2, 6, 5); x.fillRect(4, 7, 8, 2); x.fillRect(7, 9, 2, 4);
  } else if (id === 37) {
    x.fillStyle = "#b85030"; x.fillRect(2, 4, 12, 7); x.fillRect(2, 7, 12, 2);
  } else if (id === 20) {
    x.fillStyle = "#8a5a28"; x.fillRect(7, 3, 2, 12); x.fillRect(5, 4, 6, 2);
    x.fillStyle = "#ffcf5a"; x.fillRect(5, 1, 6, 3);
  } else {
    // mats / generic: colored rounded tile
    x.fillStyle = itemColor(id);
    x.fillRect(1, 1, 14, 14);
    x.fillStyle = "rgba(255,255,255,0.25)";
    x.fillRect(1, 1, 14, 2);
    x.fillStyle = "rgba(0,0,0,0.25)";
    x.fillRect(1, 14, 14, 1);
  }
  x.restore();
  return c.toDataURL();
}

// legacy alias
export const itemSwatch = itemSprite;

/** Dominant color used for particles & fallbacks. */
export function itemColor(id) {
  const map = {
    1: "#79553a", 2: "#7cbd6b", 3: "#6b4f2f", 4: "#3f7a34", 5: "#7f7f7f",
    6: "#8a8a8a", 7: "#3ec8c8", 8: "#1c2430", 9: "#dbd3a0", 10: "#3f76e4",
    11: "#b8945f", 12: "#dceef8", 13: "#a04028", 14: "#2ec8bc", 15: "#5a5a5a",
    16: "#8a6238", 17: "#5cffee", 18: "#3a3a3a", 19: "#a02828", 20: "#ff9a28",
    21: "#8a5a28", 22: "#5a4a32", 23: "#d8af93", 24: "#ff6a1a", 25: "#f9f9f9",
    26: "#bcdcf0", 27: "#7cbd5a", 28: "#d62828", 60: "#8a8478", 61: "#d8c088",
    62: "#4a8a3a", 63: "#a89058", 64: "#6aaa48", 65: "#e8d03a", 66: "#9aeea8",
    67: "#5a4a32", 68: "#2f5a30",
    30: "#c9a06a", 31: "#ff7b8a", 32: "#d8b060", 33: "#a8fff0", 34: "#6a5850",
    35: "#d4924a", 36: "#7ef0ff", 37: "#b85030",
    40: "#c8a06a", 41: "#c8a06a", 42: "#c8a06a", 43: "#c8a06a",
    44: "#b0b0b0", 45: "#b0b0b0", 46: "#b0b0b0", 47: "#b0b0b0",
    48: "#7ef0ff", 49: "#7ef0ff",
  };
  return map[id] || "#888";
}
