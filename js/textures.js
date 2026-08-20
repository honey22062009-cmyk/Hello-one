/**
 * Procedural texture atlas — original materials, no borrowed art.
 * 32px tiles in an 8-column atlas. Expanded to 6 rows for the overhaul's
 * new blocks. All tiles are generated deterministically from code, so the
 * game ships without external image dependencies.
 */

const TILE = 32;
const COLS = 8;
const ROWS = 6;
export const ATLAS_SIZE = TILE * COLS;

function rnd(n) {
  let x = (n | 0) * 1103515245 + 12345;
  x = ((x >>> 16) & 32767) / 32767;
  // second pass to de-correlate
  x = (((x * 1103515245 + 12345) >>> 16) & 32767) / 32767;
  return x;
}

// smoother pseudo-noise for texture detail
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

export function buildAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_SIZE;
  canvas.height = TILE * ROWS;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const img = ctx.createImageData(canvas.width, canvas.height);
  const d = img.data;

  const mottle = (x, y, s, amp) => Math.sin(x * 0.35 + s * 9 + Math.sin(y * 0.28 + s * 5) * 2.2) * amp;

  // 0 missing / highlight
  fillTile(d, 0, 0, (x, y, r) => {
    const g = 40 + (r * 20) | 0;
    return [g, g + 8, g + 16];
  });

  // 1 soilmantle
  fillTile(d, 1, 0, (x, y, r, s) => {
    const n = 96 + r * 30 + mottle(x, y, s, 8) + ((x * 3 + y) % 5);
    return [clamp(n + 16), clamp(n - 4), clamp(n - 24)];
  });

  // 2 verdant top
  fillTile(d, 2, 0, (x, y, r, s) => {
    const n = 78 + r * 38 + mottle(x, y, s, 9);
    const vein = ((x + y * 2) % 7 === 0) ? 16 : 0;
    return [clamp(n * 0.42 + vein), clamp(n + 24), clamp(n * 0.58)];
  });

  // 3 verdant side
  fillTile(d, 3, 0, (x, y, r, s) => {
    if (y < 5) {
      const n = 76 + r * 32 + mottle(x, y, s, 6);
      return [clamp(n * 0.48), clamp(n + 14), clamp(n * 0.58)];
    }
    const n = 84 + r * 26 + mottle(x, y, s, 7) + (y % 4 === 3 ? -14 : 0);
    return [clamp(n + 16), clamp(n - 2), clamp(n - 22)];
  });

  // 4 veinwood top (rings)
  fillTile(d, 4, 0, (x, y, r, s) => {
    const cx = x - 16, cy = y - 16;
    const dist = Math.sqrt(cx * cx + cy * cy);
    const ring = Math.sin(dist * 0.85 + s) > 0 ? 1 : 0;
    const base = 96 + ring * 26 + r * 14 + mottle(x, y, s, 5);
    return [clamp(base + 20), clamp(base - 8), clamp(base - 30)];
  });

  // 5 veinwood side (fibers + teal veins)
  fillTile(d, 5, 0, (x, y, r, s) => {
    const fiber = (x + (y / 4) | 0) % 5 === 0;
    const teal = r > 0.93;
    if (teal) return [48, 148, 146];
    const n = 112 + r * 22 + (fiber ? 22 : 0) + mottle(x, y, s, 5);
    return [clamp(n + 14), clamp(n - 18), clamp(n - 42)];
  });

  // 6 frondveil
  fillTile(d, 6, 0, (x, y, r) => {
    const hole = r < 0.16;
    if (hole) return [18, 38, 26, 0];
    const n = 58 + r * 52;
    return [clamp(n * 0.32), clamp(n + 10), clamp(n * 0.66), 235];
  });

  // 7 stonegrain
  fillTile(d, 7, 0, (x, y, r, s) => {
    const band = Math.sin(y * 0.45 + x * 0.08 + s) * 16;
    const crack = ((x * 7 + y * 13) % 29 === 0) ? -26 : 0;
    const n = 120 + r * 24 + band + crack;
    return [clamp(n), clamp(n - 4), clamp(n - 11)];
  });

  // 8 emberclay
  fillTile(d, 0, 1, (x, y, r, s) => {
    const ember = r > 0.93;
    if (ember) return [240, 116, 42];
    const n = 142 + r * 32 + mottle(x, y, s, 8);
    return [clamp(n + 22), clamp(n - 42), clamp(n - 72)];
  });

  // 9 lumenite
  fillTile(d, 1, 1, (x, y, r, s) => {
    const crystal = r > 0.76 || ((x + y) % 11 === 0 && r > 0.38);
    if (crystal) return [80 + r * 90, 226, 236];
    const n = 30 + r * 20 + mottle(x, y, s, 6);
    return [clamp(n), clamp(n + 12), clamp(n + 26)];
  });

  // 10 abyssite
  fillTile(d, 2, 1, (x, y, r, s) => {
    const fleck = r > 0.95;
    if (fleck) return [96, 108, 148];
    const n = 24 + r * 18 + ((x ^ y) & 3) + mottle(x, y, s, 5);
    return [clamp(n), clamp(n + 4), clamp(n + 12)];
  });

  // 11 sandrift
  fillTile(d, 3, 1, (x, y, r, s) => {
    const n = 192 + r * 26 + Math.sin(x * 0.4 + s * 3) * 9 + ((x + y) % 6 === 0 ? -8 : 0);
    return [clamp(n), clamp(n - 20), clamp(n - 74)];
  });

  // 12 stillwater
  fillTile(d, 4, 1, (x, y, r, s) => {
    const w = 46 + Math.sin(x * 0.38 + s * 4 + y * 0.16) * 20 + r * 12;
    return [26, clamp(78 + w * 0.4), clamp(118 + w * 0.32), 168];
  });

  // 13 barkplank
  fillTile(d, 5, 1, (x, y, r, s) => {
    const seam = y % 8 === 0 || y % 8 === 7;
    const n = 128 + r * 20 + (x % 16 < 1 ? -24 : 0) + mottle(x, y, s, 6);
    if (seam) return [64, 44, 28];
    return [clamp(n + 18), clamp(n - 22), clamp(n - 50)];
  });

  // 14 glassheet
  fillTile(d, 6, 1, (x, y, r) => {
    const edge = x < 2 || y < 2 || x > 29 || y > 29;
    if (edge) return [190, 216, 226, 92];
    const spark = r > 0.985;
    if (spark) return [240, 250, 255, 180];
    return [148, 198, 208, 46];
  });

  // 15 brickburn
  fillTile(d, 7, 1, (x, y, r, s) => {
    const bx = x % 8;
    const by = ((y + ((x / 8) | 0) * 4) % 8);
    if (bx === 0 || by === 0) return [46, 26, 20];
    const n = 152 + r * 22 + mottle(x, y, s, 7);
    return [clamp(n + 12), clamp(n - 72), clamp(n - 92)];
  });

  // 16 pulse relay
  fillTile(d, 0, 2, (x, y, r, s) => {
    const cx = Math.abs(x - 16), cy = Math.abs(y - 16);
    const glow = r > 0.9 && cx < 6 && cy < 6;
    if (glow) return [120, 255, 244];
    if (cx < 3 || cy < 3) return [36, 208, 196];
    const n = 72 + r * 18 + mottle(x, y, s, 6);
    return [clamp(n + 42), clamp(n + 22), clamp(n - 10)];
  });

  // 17 forgekiln
  fillTile(d, 1, 2, (x, y, r) => {
    const mouth = x > 10 && x < 22 && y > 16 && y < 28;
    const band = y > 3 && y < 7;
    if (mouth) return [250, 96 + r * 46, 22];
    if (band) return [36, 32, 30];
    const n = 62 + r * 20;
    return [clamp(n + 8), clamp(n), clamp(n - 4)];
  });

  // 18 hopperwell
  fillTile(d, 2, 2, (x, y, r) => {
    const funnel = Math.abs(x - 16) < (y / 3 + 2);
    if (funnel) return [34, 36, 42];
    const n = 112 + r * 18 + (x % 8 < 2 ? 18 : 0);
    return [clamp(n + 22), clamp(n - 12), clamp(n - 42)];
  });

  // 19 signal core
  fillTile(d, 3, 2, (x, y, r) => {
    const cx = x - 16, cy = y - 16;
    const d2 = cx * cx + cy * cy;
    if (d2 < 36) return [96, 255, 246];
    if (d2 < 88) return [28, 82, 94];
    if (r > 0.94) return [70, 200, 190];
    return [20 + r * 12, 24, 34];
  });

  // 20 cindercoal
  fillTile(d, 4, 2, (x, y, r, s) => {
    const glow = r > 0.87;
    if (glow) return [214, 74, 22];
    const n = 26 + r * 22 + mottle(x, y, s, 6);
    return [clamp(n + 6), clamp(n), clamp(n)];
  });

  // 21 bedrest
  fillTile(d, 5, 2, (x, y, r, s) => {
    if (y < 10) {
      const n = 78 + r * 24 + mottle(x, y, s, 6);
      return [clamp(n), clamp(n + 44), clamp(n + 54)];
    }
    const n = 132 + r * 18 + mottle(x, y, s, 6);
    return [clamp(n + 12), clamp(n - 26), clamp(n - 52)];
  });

  // 22 torchglow
  fillTile(d, 6, 2, (x, y, r) => {
    const cx = Math.abs(x - 16);
    if (y < 12 && cx < 6) return [255, 158 + r * 46, 42];
    if (cx < 3) return [96, 62, 42];
    return [0, 0, 0, 0];
  });

  // 23 scaffold
  fillTile(d, 7, 2, (x, y, r) => {
    const bar = x % 8 < 2 || y % 8 < 2;
    if (!bar) return [0, 0, 0, 0];
    return [clamp(150 + r * 22), 104, 56, 255];
  });

  // 24 rootmat
  fillTile(d, 0, 3, (x, y, r, s) => {
    const root = ((x * 3 + y * 5) % 9) < 2;
    const n = 74 + r * 24 + mottle(x, y, s, 7);
    if (root) return [clamp(n - 18), clamp(n - 6), clamp(n - 32)];
    return [clamp(n + 8), clamp(n - 8), clamp(n - 24)];
  });

  // 25 copperseam
  fillTile(d, 1, 3, (x, y, r, s) => {
    const vein = Math.sin(x * 0.5 + y * 0.15 + s * 2) > 0.55 && r > 0.3;
    if (vein) return [208, 122, 54];
    const n = 112 + r * 20 + mottle(x, y, s, 6);
    return [clamp(n), clamp(n - 6), clamp(n - 12)];
  });

  // 26 magmaflow
  fillTile(d, 2, 3, (x, y, r, s) => {
    const vein = Math.sin(x * 0.55 + y * 0.28 + s * 3) + Math.sin(y * 0.7) > 0.52;
    if (vein) return [255, 208 - r * 40, 40];
    return [clamp(172 + r * 62), clamp(40 + r * 28), 8];
  });

  // 27 frostcap
  fillTile(d, 3, 3, (x, y, r, s) => {
    const n = 222 + r * 32 + Math.sin((x + y) * 0.4 + s * 2) * 6 + mottle(x, y, s, 5);
    return [clamp(n), clamp(n + 4), clamp(Math.min(255, n + 16))];
  });

  // 28 clearice
  fillTile(d, 4, 3, (x, y, r) => {
    const crack = ((x + y * 2) % 17 === 0) || (Math.abs(x - y) % 23 === 0);
    if (crack) return [180, 226, 250, 175];
    return [clamp(118 + r * 28), clamp(198 + r * 32), clamp(238 + r * 20), 140];
  });

  // 29 wildgrass cross-plant
  fillTile(d, 5, 3, (x, y, r) => {
    const blade =
      Math.abs(x - 16 + Math.sin(y * 0.35) * 5) < 3 ||
      Math.abs(x - 9 - Math.sin(y * 0.28) * 4) < 2 ||
      Math.abs(x - 23 + Math.sin(y * 0.4) * 3) < 2;
    if (!blade || y < 2) return [0, 0, 0, 0];
    return [clamp(52 + r * 28), clamp(132 + r * 58), clamp(52 + r * 22), 248];
  });

  // 30 bloomstalk flower
  fillTile(d, 6, 3, (x, y, r) => {
    const stem = Math.abs(x - 16) < 2 && y > 11;
    const head = (x - 16) * (x - 16) + (y - 10) * (y - 10) < 44;
    if (head) return [clamp(218 + r * 34), clamp(66 + r * 54), clamp(192 + r * 54), 250];
    if (stem) return [38, clamp(148 + r * 42), 48, 248];
    return [0, 0, 0, 0];
  });

  // 31 gravelrind
  fillTile(d, 7, 3, (x, y, r, s) => {
    const peb = ((x * 3 + y * 7) % 13) < 3;
    const n = 96 + r * 34 + mottle(x, y, s, 8);
    if (peb) return [clamp(n - 8), clamp(n - 12), clamp(n - 22)];
    return [clamp(n + 14), clamp(n + 2), clamp(n - 8)];
  });

  // 32 sandstone
  fillTile(d, 0, 4, (x, y, r, s) => {
    const layer = (y % 6 === 0) ? -12 : 0;
    const n = 176 + r * 20 + mottle(x, y, s, 6) + layer;
    return [clamp(n), clamp(n - 14), clamp(n - 46)];
  });

  // 33 pricklepine cactus
  fillTile(d, 1, 4, (x, y, r, s) => {
    const edge = x < 3 || x > 28;
    const spine = (r > 0.96 && y % 5 === 0);
    const n = 74 + r * 34 + mottle(x, y, s, 9);
    if (spine) return [224, 236, 190];
    if (edge) return [clamp(n - 26), clamp(n - 10), clamp(n - 6)];
    return [clamp(n + 6), clamp(n + 16), clamp(n + 10)];
  });

  // 34 deadbrush
  fillTile(d, 2, 4, (x, y, r) => {
    const twig =
      Math.abs(x - 16 + Math.sin(y * 0.4) * 6) < 2 ||
      Math.abs(x - 10 + Math.sin(y * 0.32) * 5) < 2 ||
      Math.abs(x - 22 + Math.sin(y * 0.5) * 5) < 2;
    if (!twig || y < 2) return [0, 0, 0, 0];
    return [clamp(130 + r * 40), clamp(104 + r * 30), clamp(70 + r * 20), 245];
  });

  // 35 tallgrass
  fillTile(d, 3, 4, (x, y, r) => {
    const blade =
      Math.abs(x - 14 + Math.sin(y * 0.32) * 4) < 2 ||
      Math.abs(x - 20 + Math.sin(y * 0.26 + 1) * 4) < 2 ||
      Math.abs(x - 10 + Math.sin(y * 0.4) * 3) < 1.5;
    if (!blade || y < 1) return [0, 0, 0, 0];
    return [clamp(44 + r * 26), clamp(128 + r * 60), clamp(46 + r * 20), 250];
  });

  // 36 berrybush
  fillTile(d, 4, 4, (x, y, r, s) => {
    const berry = r > 0.9;
    const n = 60 + r * 36 + mottle(x, y, s, 10);
    if (berry) return [232, 52 + r * 30, 88];
    return [clamp(n - 6), clamp(n + 14), clamp(n - 6), 235];
  });

  // 37 glimmercap
  fillTile(d, 5, 4, (x, y, r, s) => {
    const cap = y < 16 && Math.abs(x - 16) < 8 + (y / 5);
    if (cap) return [clamp(96 + r * 60), clamp(180 + r * 60), clamp(150 + r * 50), 245];
    const stem = Math.abs(x - 16) < 3;
    if (stem) return [210, 190 + r * 30, 150, 250];
    return [0, 0, 0, 0];
  });

  // 38 pinewood top
  fillTile(d, 6, 4, (x, y, r, s) => {
    const cx = x - 16, cy = y - 16;
    const dist = Math.sqrt(cx * cx + cy * cy);
    const ring = Math.sin(dist * 0.8 + s * 2) > 0 ? 1 : 0;
    const base = 118 + ring * 22 + r * 12;
    return [clamp(base - 14), clamp(base - 18), clamp(base - 26)];
  });

  // 39 pinewood side
  fillTile(d, 7, 4, (x, y, r, s) => {
    const fiber = (y + (x / 5) | 0) % 6 === 0;
    const knot = r > 0.96;
    const n = 128 + r * 16 + (fiber ? 16 : 0);
    if (knot) return [74, 58, 42];
    return [clamp(n - 20), clamp(n - 26), clamp(n - 36)];
  });

  // 40 pinefrond
  fillTile(d, 0, 5, (x, y, r, s) => {
    const hole = r < 0.12;
    if (hole) return [16, 40, 26, 0];
    const n = 46 + r * 44 + mottle(x, y, s, 10);
    return [clamp(n * 0.3), clamp(n + 4), clamp(n * 0.55), 240];
  });

  // 41..47 reserved swatches (soft neutrals so a bad tile never looks broken)
  for (let t = 1; t <= 7; t++) {
    fillTile(d, t, 5, (x, y, r, s) => {
      const n = 70 + r * 40 + mottle(x, y, s, 12);
      return [clamp(n), clamp(n), clamp(n + 8)];
    });
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function atlasUVs(tileIndex) {
  const t = Math.max(0, tileIndex | 0);
  const u = (t % COLS) / COLS;
  const v = Math.floor(t / COLS) / ROWS;
  return { u, v, w: 1 / COLS, h: 1 / ROWS };
}

/**
 * Small canvas swatch used for hotbar / inventory icons.
 * Draws the block's actual atlas tile with a fake 3D bevel.
 */
export function itemSwatch(id, size = 26) {
  const atlas = buildAtlas();
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const x = c.getContext("2d");
  const block = BLOCK_TILE_FOR_ITEM[id];
  if (block != null) {
    const { u, v, w, h } = atlasUVs(block);
    const s = size / TILE;
    x.imageSmoothingEnabled = false;
    x.drawImage(atlas, u * ATLAS_SIZE, v * ATLAS_SIZE, TILE, TILE, 0, 0, size, size);
    // bevel
    x.fillStyle = "rgba(255,255,255,0.18)";
    x.fillRect(0, 0, size, 2);
    x.fillStyle = "rgba(0,0,0,0.25)";
    x.fillRect(0, size - 2, size, 2);
    x.fillRect(size - 2, 0, 2, size);
  } else {
    x.fillStyle = itemColor(id);
    x.fillRect(0, 0, size, size);
    x.fillStyle = "rgba(255,255,255,0.2)";
    x.fillRect(0, 0, size, 3);
    x.fillStyle = "rgba(0,0,0,0.3)";
    x.fillRect(0, size - 3, size, 3);
    x.fillRect(size - 3, 0, 3, size);
  }
  return c.toDataURL();
}

const BLOCK_TILE_FOR_ITEM = {
  1: 1, 2: 2, 3: 5, 4: 6, 5: 7, 6: 8, 7: 9, 8: 10, 9: 11, 11: 13, 12: 14, 13: 15,
  14: 16, 15: 17, 16: 18, 17: 19, 18: 20, 19: 21, 20: 22, 21: 23, 22: 24, 23: 25,
  24: 26, 25: 27, 26: 28, 27: 29, 28: 30, 60: 31, 61: 32, 62: 33, 63: 34, 64: 35,
  65: 36, 66: 37, 67: 39, 68: 40,
};

/** Dominant color for particles / fallback swatches. */
export function itemColor(id) {
  const map = {
    1: "#7a5a3a", 2: "#4d8a58", 3: "#8a5a32", 4: "#3d7a52", 5: "#8c8880",
    6: "#c45a32", 7: "#3ec8c8", 8: "#1c2430", 9: "#d2b46a", 11: "#b07a42",
    12: "#9ed0d8", 13: "#a04028", 14: "#2ec8bc", 15: "#4a4844", 16: "#8a6238",
    17: "#5cffee", 18: "#2a1c18", 19: "#4a7a80", 20: "#ff9a28", 21: "#c88840",
    22: "#6a5a38", 23: "#c87834", 24: "#ff6a1a", 25: "#e8f4ff", 26: "#bcdcf0",
    27: "#6aaa48", 28: "#e06ad0", 60: "#8a8478", 61: "#d8c088", 62: "#4a8a3a",
    63: "#a89058", 64: "#58a84a", 65: "#d04060", 66: "#9aeea8", 67: "#6a6a52",
    68: "#3a7050",
    30: "#c9a06a", 31: "#7cff9a", 32: "#d8b060", 33: "#a8fff0", 34: "#6a5850",
    35: "#d4924a", 36: "#7ef0ff", 37: "#b85030",
    40: "#c4a070", 41: "#c4a070", 42: "#c4a070", 43: "#c4a070",
    44: "#9a9890", 45: "#9a9890", 46: "#9a9890", 47: "#9a9890",
    48: "#5ee0e4", 49: "#5ee0e4",
  };
  return map[id] || "#888";
}
