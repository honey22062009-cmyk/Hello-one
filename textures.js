/** Procedural 16-tile atlas — original materials, no borrowed art. */

const TILE = 32;
const COLS = 8;
const ROWS = 4;
export const ATLAS_SIZE = TILE * COLS;

function rnd(n) {
  let x = (n | 0) * 1103515245 + 12345;
  return ((x >>> 16) & 32767) / 32767;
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
      const c = fn(x, y, rnd((tx * 97 + ty * 13 + x * 17 + y * 31) | 0));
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

  // 0 missing / highlight
  fillTile(d, 0, 0, (x, y, r) => {
    const g = 40 + (r * 20) | 0;
    return [g, g + 8, g + 16];
  });

  // 1 soilmantle
  fillTile(d, 1, 0, (x, y, r) => {
    const n = 78 + r * 28 + ((x * 3 + y) % 5);
    return [n + 18, n - 4, n - 22];
  });

  // 2 verdant top
  fillTile(d, 2, 0, (x, y, r) => {
    const n = 70 + r * 40;
    const vein = ((x + y * 2) % 7 === 0) ? 18 : 0;
    return [n * 0.45 + vein, n + 20, n * 0.62];
  });

  // 3 verdant side
  fillTile(d, 3, 0, (x, y, r) => {
    if (y < 6) {
      const n = 72 + r * 30;
      return [n * 0.5, n + 12, n * 0.6];
    }
    const n = 80 + r * 24;
    return [n + 16, n - 2, n - 20];
  });

  // 4 veinwood top (rings)
  fillTile(d, 4, 0, (x, y, r) => {
    const cx = x - 16;
    const cy = y - 16;
    const dist = Math.sqrt(cx * cx + cy * cy);
    const ring = Math.sin(dist * 0.9) > 0 ? 1 : 0;
    const base = 92 + ring * 28 + r * 12;
    return [base + 18, base - 8, base - 28];
  });

  // 5 veinwood side (fibers + teal veins)
  fillTile(d, 5, 0, (x, y, r) => {
    const fiber = (x + (y / 4) | 0) % 5 === 0;
    const teal = r > 0.92;
    if (teal) return [40, 140, 138];
    const n = 108 + r * 20 + (fiber ? 18 : 0);
    return [n + 12, n - 16, n - 40];
  });

  // 6 frondveil
  fillTile(d, 6, 0, (x, y, r) => {
    const hole = r < 0.18;
    if (hole) return [20, 40, 28, 0];
    const n = 60 + r * 50;
    return [n * 0.35, n + 8, n * 0.7, 230];
  });

  // 7 stonegrain
  fillTile(d, 7, 0, (x, y, r) => {
    const band = Math.sin(y * 0.45 + x * 0.08) * 14;
    const n = 118 + r * 22 + band;
    return [n, n - 4, n - 10];
  });

  // 8 emberclay
  fillTile(d, 0, 1, (x, y, r) => {
    const ember = r > 0.94;
    if (ember) return [230, 110, 40];
    const n = 140 + r * 30;
    return [n + 20, n - 40, n - 70];
  });

  // 9 lumenite
  fillTile(d, 1, 1, (x, y, r) => {
    const crystal = r > 0.78 || ((x + y) % 11 === 0 && r > 0.4);
    if (crystal) return [70 + r * 80, 220, 230];
    const n = 28 + r * 18;
    return [n, n + 10, n + 22];
  });

  // 10 abyssite
  fillTile(d, 2, 1, (x, y, r) => {
    const fleck = r > 0.96;
    if (fleck) return [80, 90, 130];
    const n = 22 + r * 16 + ((x ^ y) & 3);
    return [n, n + 4, n + 10];
  });

  // 11 sandrift
  fillTile(d, 3, 1, (x, y, r) => {
    const n = 186 + r * 28 + Math.sin(x * 0.4) * 8;
    return [n, n - 18, n - 70];
  });

  // 12 stillwater
  fillTile(d, 4, 1, (x, y, r) => {
    const w = 50 + Math.sin(x * 0.4 + y * 0.2) * 18 + r * 10;
    return [30, 80 + w * 0.4, 120 + w * 0.3, 150];
  });

  // 13 barkplank
  fillTile(d, 5, 1, (x, y, r) => {
    const seam = y % 8 === 0 || y % 8 === 7;
    const n = 126 + r * 18 + (x % 16 < 1 ? -20 : 0);
    if (seam) return [70, 48, 32];
    return [n + 16, n - 20, n - 48];
  });

  // 14 glassheet
  fillTile(d, 6, 1, (x, y, r) => {
    const edge = x < 2 || y < 2 || x > 29 || y > 29;
    if (edge) return [180, 210, 220, 90];
    return [140, 190, 200, 50];
  });

  // 15 brickburn
  fillTile(d, 7, 1, (x, y, r) => {
    const bx = x % 8;
    const by = ((y + ((x / 8) | 0) * 4) % 8);
    if (bx === 0 || by === 0) return [50, 28, 22];
    const n = 150 + r * 20;
    return [n + 10, n - 70, n - 90];
  });

  // 16 pulse relay
  fillTile(d, 0, 2, (x, y, r) => {
    const cx = Math.abs(x - 16);
    const cy = Math.abs(y - 16);
    if (cx < 3 || cy < 3) return [40, 200, 190];
    const n = 70 + r * 16;
    return [n + 40, n + 20, n - 10];
  });

  // 17 forgekiln
  fillTile(d, 1, 2, (x, y, r) => {
    const mouth = x > 10 && x < 22 && y > 16 && y < 28;
    if (mouth) return [240, 90 + r * 40, 20];
    const n = 60 + r * 18;
    return [n + 8, n, n - 4];
  });

  // 18 hopperwell
  fillTile(d, 2, 2, (x, y, r) => {
    const funnel = Math.abs(x - 16) < (y / 3 + 2);
    if (funnel) return [40, 42, 48];
    const n = 110 + r * 16;
    return [n + 20, n - 10, n - 40];
  });

  // 19 signal core
  fillTile(d, 3, 2, (x, y, r) => {
    const cx = x - 16;
    const cy = y - 16;
    const d2 = cx * cx + cy * cy;
    if (d2 < 40) return [90, 255, 240];
    if (d2 < 90) return [30, 80, 90];
    return [18 + r * 10, 22, 30];
  });

  // 20 cindercoal
  fillTile(d, 4, 2, (x, y, r) => {
    const glow = r > 0.88;
    if (glow) return [200, 70, 20];
    const n = 24 + r * 20;
    return [n + 6, n, n];
  });

  // 21 bedrest
  fillTile(d, 5, 2, (x, y, r) => {
    if (y < 10) return [70 + r * 20, 110, 120];
    const n = 130 + r * 16;
    return [n + 10, n - 24, n - 50];
  });

  // 22 torchglow
  fillTile(d, 6, 2, (x, y, r) => {
    const cx = Math.abs(x - 16);
    if (y < 12 && cx < 6) return [255, 160 + r * 40, 40];
    if (cx < 3) return [90, 60, 40];
    return [0, 0, 0, 0];
  });

  // 23 scaffold
  fillTile(d, 7, 2, (x, y, r) => {
    const bar = x % 8 < 2 || y % 8 < 2;
    if (!bar) return [0, 0, 0, 0];
    return [150 + r * 20, 100, 55, 255];
  });

  // 24 rootmat
  fillTile(d, 0, 3, (x, y, r) => {
    const root = ((x * 3 + y * 5) % 9) < 2;
    const n = 72 + r * 22;
    if (root) return [50, 70, 40];
    return [n + 8, n - 8, n - 24];
  });

  // 25 copperseam
  fillTile(d, 1, 3, (x, y, r) => {
    const vein = Math.sin(x * 0.5 + y * 0.15) > 0.55 && r > 0.3;
    if (vein) return [196, 118, 52];
    const n = 110 + r * 18;
    return [n, n - 6, n - 12];
  });


  // 26 magmaflow / lava-like animated-looking tile
  fillTile(d, 2, 3, (x, y, r) => {
    const vein = Math.sin(x * 0.55 + y * 0.28) + Math.sin(y * 0.7) > 0.55;
    if (vein) return [255, 210 - r * 35, 38];
    return [170 + r * 60, 42 + r * 26, 8];
  });

  // 27 frostcap / snow
  fillTile(d, 3, 3, (x, y, r) => {
    const n = 220 + r * 30 + Math.sin((x + y) * 0.4) * 5;
    return [n, n + 4, Math.min(255, n + 14)];
  });

  // 28 clearice
  fillTile(d, 4, 3, (x, y, r) => {
    const crack = ((x + y * 2) % 17 === 0) || (Math.abs(x - y) % 23 === 0);
    if (crack) return [170, 220, 245, 170];
    return [120 + r * 25, 195 + r * 30, 235 + r * 20, 135];
  });

  // 29 wildgrass cross-plant
  fillTile(d, 5, 3, (x, y, r) => {
    const blade = Math.abs(x - 16 + Math.sin(y * .35) * 5) < 3 || Math.abs(x - 9 - Math.sin(y * .28) * 4) < 2 || Math.abs(x - 23 + Math.sin(y * .4) * 3) < 2;
    if (!blade || y < 2) return [0, 0, 0, 0];
    return [55 + r * 25, 135 + r * 55, 55 + r * 20, 245];
  });

  // 30 bloomstalk flower
  fillTile(d, 6, 3, (x, y, r) => {
    const stem = Math.abs(x - 16) < 2 && y > 11;
    const head = (x - 16) * (x - 16) + (y - 10) * (y - 10) < 42;
    if (head) return [220 + r * 30, 70 + r * 50, 190 + r * 50, 250];
    if (stem) return [40, 145 + r * 40, 50, 245];
    return [0, 0, 0, 0];
  });

  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function atlasUVs(tileIndex) {
  const u = (tileIndex % COLS) / COLS;
  const v = Math.floor(tileIndex / COLS) / ROWS;
  return { u, v, w: 1 / COLS, h: 1 / ROWS };
}

export function itemColor(id) {
  const map = {
    1: "#7a5a3a", 2: "#4d8a58", 3: "#8a5a32", 4: "#3d7a52", 5: "#8c8880",
    6: "#c45a32", 7: "#3ec8c8", 8: "#1c2430", 9: "#d2b46a", 11: "#b07a42",
    12: "#9ed0d8", 13: "#a04028", 14: "#2ec8bc", 15: "#4a4844", 16: "#8a6238",
    17: "#5cffee", 18: "#2a1c18", 19: "#4a7a80", 20: "#ff9a28", 21: "#c88840",
    22: "#6a5a38", 23: "#c87834", 30: "#c9a06a", 31: "#7cff9a", 32: "#d8b060",
    33: "#a8fff0", 34: "#6a5850", 35: "#d4924a", 36: "#7ef0ff", 37: "#b85030",
    40: "#c4a070", 41: "#c4a070", 42: "#c4a070", 43: "#c4a070",
    44: "#9a9890", 45: "#9a9890", 46: "#9a9890", 47: "#9a9890",
    48: "#5ee0e4", 49: "#5ee0e4",
  };
  return map[id] || "#888";
}
