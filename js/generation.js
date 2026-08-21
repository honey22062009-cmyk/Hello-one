/**
 * Procedural world generation — Minecraft Pocket Edition style.
 *
 * - smooth biome transitions via a grid-interpolated climate field
 * - rolling hills, oceans with beaches, gravel patches, snow-capped peaks
 * - cheese/spaghetti caves + lava lakes, clustered ore veins
 * - MC-style trees: oak (round canopy), spruce (cone), cactus, dead bush
 * - flowers (poppy, dandelion), tall grass, berry-less swamp shrubs
 * - villages with dirt paths, wooden houses, glass windows, torches
 * - buried "signal ruin" chambers holding a Signal Core
 *
 * Everything is deterministic from `seed`; LRU caches keep cross-chunk
 * feature scans fast.
 */

import { fbm2, fbm3, ridged2, hash3, warp2 } from "./noise.js";

export const CHUNK_STATE = Object.freeze({
  UNLOADED: 0,
  QUEUED: 1,
  GENERATING: 2,
  GENERATED: 3,
  LOADING: 4,
  LOADED: 5,
  DIRTY: 6,
  SAVING: 7,
});

export function worldToChunk(x, z, cs) {
  const cx = Math.floor(x / cs);
  const cz = Math.floor(z / cs);
  return { cx, cz, lx: x - cx * cs, lz: z - cz * cs };
}

export function chunkToWorld(cx, cz, lx = 0, lz = 0, cs = 16) {
  return { x: cx * cs + lx, z: cz * cs + lz };
}

export const BIOMES = {
  plains: {
    id: 0, key: "plains", name: "Meadow Plains", surface: 2, subsurface: 1, stone: 5,
    temp: 0.58, humidity: 0.52, vegetation: 0.4, treeDensity: 0.016, flowerDensity: 0.05,
    terrain: { base: 46, amp: 11, mountain: 4, detail: 3 },
    structures: { village: 0.62 },
    mobs: { passive: ["clayback", "gleamoth"], hostile: ["nightwisp"] },
    sky: 0x88bce0,
  },
  forest: {
    id: 1, key: "forest", name: "Oak Forest", surface: 2, subsurface: 1, stone: 5,
    temp: 0.55, humidity: 0.78, vegetation: 0.92, treeDensity: 0.055, flowerDensity: 0.03,
    terrain: { base: 47, amp: 13, mountain: 5, detail: 4 },
    structures: { village: 0.24 },
    mobs: { passive: ["gleamoth", "clayback"], hostile: ["nightwisp"] },
    sky: 0x7eb9db,
  },
  desert: {
    id: 2, key: "desert", name: "Desert", surface: 9, subsurface: 9, stone: 5,
    temp: 0.92, humidity: 0.14, vegetation: 0.05, treeDensity: 0.006, flowerDensity: 0.001,
    terrain: { base: 45, amp: 9, mountain: 2, detail: 3 },
    structures: { village: 0.46 },
    mobs: { passive: ["clayback"], hostile: ["hollowbit"] },
    sky: 0xa8c9e8,
  },
  mountains: {
    id: 3, key: "mountains", name: "Mountains", surface: 5, subsurface: 5, stone: 5,
    temp: 0.36, humidity: 0.44, vegetation: 0.08, treeDensity: 0.004, flowerDensity: 0.004,
    terrain: { base: 46, amp: 22, mountain: 40, detail: 5 },
    structures: { village: 0.08 },
    mobs: { passive: ["clayback"], hostile: ["hollowbit", "nightwisp"] },
    sky: 0x8db6d6,
  },
  snow: {
    id: 4, key: "snow", name: "Snowy Tundra", surface: 25, subsurface: 1, stone: 5,
    temp: 0.08, humidity: 0.56, vegetation: 0.14, treeDensity: 0.02, flowerDensity: 0.001,
    terrain: { base: 46, amp: 15, mountain: 14, detail: 3 },
    structures: { village: 0.24 },
    mobs: { passive: ["clayback"], hostile: ["nightwisp"] },
    sky: 0x9ec7e6,
  },
  swamp: {
    id: 5, key: "swamp", name: "Swamp", surface: 2, subsurface: 1, stone: 5,
    temp: 0.66, humidity: 0.94, vegetation: 0.66, treeDensity: 0.028, flowerDensity: 0.02,
    terrain: { base: 43, amp: 4, mountain: 1, detail: 2 },
    structures: { village: 0.1 },
    mobs: { passive: ["gleamoth"], hostile: ["hollowbit"] },
    sky: 0x7599a8,
  },
};

/* ------------------------------------------------------------------ */
/* Climate field                                                       */
/* ------------------------------------------------------------------ */

const CLIMATE_CELL = 48;
const climateCache = new Map();

function climateSample(seed, cx, cz) {
  const k = cx + ":" + cz;
  let v = climateCache.get(k);
  if (v) return v;
  const wx = fbm2(cx * 0.16, cz * 0.16, seed + 1001, 2) - 0.5;
  const wz = fbm2(cx * 0.16, cz * 0.16, seed + 1002, 2) - 0.5;
  const temp = fbm2((cx + wx * 1.6) * 0.22, (cz + wz * 1.6) * 0.22, seed + 40, 3);
  const humidity = fbm2((cx - wx * 1.3) * 0.24, (cz + wz * 1.3) * 0.24, seed + 55, 3);
  const mountain = fbm2((cx + wx * 2.1) * 0.3, (cz - wz * 2.1) * 0.3, seed + 73, 3);
  v = { temp, humidity, mountain };
  if (climateCache.size > 9000) {
    const it = climateCache.keys();
    for (let i = 0; i < 3000; i++) climateCache.delete(it.next().value);
  }
  climateCache.set(k, v);
  return v;
}

export function climate(seed, x, z) {
  const gx = x / CLIMATE_CELL;
  const gz = z / CLIMATE_CELL;
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const fx = gx - x0;
  const fz = gz - z0;
  const a = climateSample(seed, x0, z0);
  const b = climateSample(seed, x0 + 1, z0);
  const c = climateSample(seed, x0, z0 + 1);
  const d = climateSample(seed, x0 + 1, z0 + 1);
  const bil = (n00, n10, n01, n11) => {
    const top = n00 + (n10 - n00) * fx;
    const bot = n01 + (n11 - n01) * fx;
    return top + (bot - top) * fz;
  };
  return {
    temp: bil(a.temp, b.temp, c.temp, d.temp),
    humidity: bil(a.humidity, b.humidity, c.humidity, d.humidity),
    mountain: bil(a.mountain, b.mountain, c.mountain, d.mountain),
  };
}

export function sampleBiome(seed, x, z) {
  const c = climate(seed, x, z);
  let key = "plains";
  if (c.mountain > 0.7) key = "mountains";
  else if (c.temp < 0.24) key = "snow";
  else if (c.temp > 0.66 && c.humidity < 0.32) key = "desert";
  else if (c.humidity > 0.8 && c.mountain < 0.56) key = "swamp";
  else if (c.humidity > 0.58) key = "forest";
  return { ...BIOMES[key], climate: c };
}

export function biomeWeights(seed, x, z) {
  const weights = new Map();
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const b = sampleBiome(seed, x + dx * 24, z + dz * 24);
    const w = dx === 0 && dz === 0 ? 4 : dx === 0 || dz === 0 ? 2 : 1;
    weights.set(b.key, (weights.get(b.key) || 0) + w);
  }
  return weights;
}

export function blendedBiome(seed, x, z) {
  const w = biomeWeights(seed, x, z);
  let best = "plains", bw = -1;
  for (const [k, v] of w) if (v > bw) { best = k; bw = v; }
  return BIOMES[best];
}

/* ------------------------------------------------------------------ */
/* Terrain height                                                     */
/* ------------------------------------------------------------------ */

const HEIGHT_CACHE_MAX = 420000;
const heightCache = new Map();

function terrainRaw(seed, x, z, biome) {
  const [wx, wz] = warp2(x, z, seed, 1);
  const cont = fbm2(wx * 0.0038, wz * 0.0038, seed + 1, 5);
  const erosion = fbm2((x - wx) * 0.011, (z + wz) * 0.011, seed + 2, 4);
  const ridge = ridged2((x + wx) * 0.007, (z - wz) * 0.007, seed + 3, 4);
  const detail = fbm2(x * 0.035, z * 0.035, seed + 4, 3) - 0.5;
  const t = biome.terrain;
  let h = t.base + (cont - 0.45) * t.amp + ridge * t.mountain - erosion * 5 + detail * t.detail;
  if (biome.key === "swamp") h = Math.min(h, 46 + detail * 2);
  if (biome.key === "desert") h += Math.sin(x * 0.04 + z * 0.02) * 1.8;
  return h;
}

export function terrainHeight(seed, x, z, worldH = 96, sea = 44) {
  const k = x + ":" + z;
  let hit = heightCache.get(k);
  if (hit != null) return hit;

  let sum = 0;
  let wsum = 0;
  const seen = new Set();
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const b = sampleBiome(seed, x + dx * 24, z + dz * 24);
    if (seen.has(b.key)) continue;
    seen.add(b.key);
    const w = dx === 0 && dz === 0 ? 3 : dx === 0 || dz === 0 ? 1.6 : 0.8;
    sum += terrainRaw(seed, x, z, b) * w;
    wsum += w;
  }
  let h = sum / wsum;
  h = Math.max(4, Math.min(worldH - 12, h | 0));
  if (heightCache.size > HEIGHT_CACHE_MAX) {
    const it = heightCache.keys();
    for (let i = 0; i < 8000; i++) heightCache.delete(it.next().value);
  }
  heightCache.set(k, h);
  return h;
}

function surfaceBlock(seed, x, z, h, sea) {
  const b = blendedBiome(seed, x, z);
  if (b.key === "desert") return 9;
  if (h <= sea + 1) return Math.abs(hash3(x, 7, z, seed + 90) - 0.5) < 0.22 ? 60 : 9; // beach: sand + gravel
  if (b.key === "mountains" && h > 60) return 25; // snow caps
  if (b.key === "snow") return 25;
  return b.surface;
}

function subSurfaceBlock(seed, x, z, h, sea, b) {
  if (b.key === "desert") {
    return hash3(x, 9, z, seed + 91) < 0.6 ? 61 : 9;
  }
  if (h <= sea + 2) return 9; // sea floor sand
  return b.subsurface;
}

/* ------------------------------------------------------------------ */
/* Caves & ores                                                       */
/* ------------------------------------------------------------------ */

export function caveOpen(seed, x, y, z, surfaceY, sea) {
  if (y <= 3 || y >= surfaceY - 1) return false;
  const small = fbm3(x * 0.065, y * 0.075, z * 0.065, seed + 70, 3);
  const tunnels = fbm3(x * 0.026, y * 0.04, z * 0.026, seed + 88, 3);
  const chambers = fbm3(x * 0.013, y * 0.018, z * 0.013, seed + 91, 2);
  const deepBoost = y < 16 ? 0.05 : 0;
  const cheese = chambers > 0.82 - deepBoost;
  const spaghetti = small > 0.63 && tunnels > 0.46;
  if (!cheese && !spaghetti) return false;
  if (y < 11 && chambers > 0.9 && tunnels > 0.5) return "lava";
  return true;
}

export function oreBlock(seed, x, y, z, base) {
  if (base !== 5 && base !== 8) return base;
  const ore = hash3(x, y, z, seed + 200);
  const cx = x >> 1, cy = y >> 1, cz = z >> 1;
  const cell = hash3(cx, cy, cz, seed + 201);
  if (y < 16 && ore > 0.97 && cell > 0.5) return 7;    // lumenite (deep)
  if (y < 36 && ore > 0.95) return 23;                 // iron
  if (y < 52 && ore > 0.94 && cell > 0.4) return 18;   // coal
  if (y < 44 && ore > 0.988) return 7;                 // sparse shallow lumenite
  return base;
}

/* ------------------------------------------------------------------ */
/* Villages                                                           */
/* ------------------------------------------------------------------ */

function villageCenter(seed, cellX, cellZ, cell = 96) {
  const r = hash3(cellX, 0, cellZ, seed + 4400);
  if (r < 0.82) return null;
  const x = cellX * cell + 24 + ((hash3(cellX, 1, cellZ, seed + 4400) * (cell - 48)) | 0);
  const z = cellZ * cell + 24 + ((hash3(cellX, 2, cellZ, seed + 4400) * (cell - 48)) | 0);
  return { x, z, cellX, cellZ };
}

export function nearestVillage(seed, x, z, worldH, sea) {
  const cell = 96;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  let best = null, bestD = Infinity;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = villageCenter(seed, cx + dx, cz + dz, cell);
    if (!c) continue;
    const b = blendedBiome(seed, c.x, c.z);
    if (!b.structures.village || hash3(c.cellX, 4, c.cellZ, seed + 4400) > b.structures.village) continue;
    const h = terrainHeight(seed, c.x, c.z, worldH, sea);
    if (h < sea - 1 || h > 62) continue;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < bestD) { bestD = d; best = { ...c, y: h, biome: b, radius: 26 }; }
  }
  return best && bestD < best.radius + 12 ? best : null;
}

const VILLAGE_SITES = [
  { x: -13, z: -11, w: 7, d: 6 }, { x: 12, z: -10, w: 7, d: 6 },
  { x: -12, z: 12, w: 6, d: 7 }, { x: 13, z: 13, w: 6, d: 7 },
];

function applyVillageColumn(seed, v, x, z, worldH, sea, blocks, h) {
  const lx = x - v.x, lz = z - v.z;
  const ax = Math.abs(lx), az = Math.abs(lz);
  const road = (ax < 2 && az < v.radius) || (az < 2 && ax < v.radius);
  if (road && h + 1 < worldH) blocks[h + 1] = 60;

  for (let i = 0; i < VILLAGE_SITES.length; i++) {
    const st = VILLAGE_SITES[i];
    const rx = x - (v.x + st.x), rz = z - (v.z + st.z);
    const halfW = (st.w / 2) | 0, halfD = (st.d / 2) | 0;
    if (Math.abs(rx) > halfW || Math.abs(rz) > halfD) continue;
    const fy = terrainHeight(seed, v.x + st.x, v.z + st.z, worldH, sea) + 1;
    for (let y = Math.max(1, fy - 1); y <= Math.min(worldH - 1, fy + 4); y++) {
      if (y < fy) blocks[y] = 1;
      else if (y === fy) blocks[y] = 11;
      else {
        const edge = Math.abs(rx) === halfW || Math.abs(rz) === halfD;
        if (edge && y <= fy + 3) {
          const door = (y === fy + 2 && ((Math.abs(rx) === halfW && Math.abs(rz) <= 1) || (Math.abs(rz) === halfD && Math.abs(rx) <= 1)));
          blocks[y] = door ? 12 : 3;
        } else if (y === fy + 4) blocks[y] = 13;
        else if (i === 0 && y === fy + 1 && rx === 0 && rz === 0) blocks[y] = 15;
        else if (i === 1 && y === fy + 1 && rx === 0 && rz === 0) blocks[y] = 19;
        else if (blocks[y] !== 15 && blocks[y] !== 19) blocks[y] = 0;
      }
    }
    return;
  }
  if (lx > -24 && lx < -15 && lz > 6 && lz < 18 && h + 1 < worldH) blocks[h + 1] = Math.abs(lx + 19) < 1 ? 10 : 22;
  if (Math.hypot(lx, lz) < 3 && v.y + 1 < worldH) blocks[v.y + 1] = 17;
  if (road && h + 2 < worldH && ((ax === 1 && az % 12 === 0) || (az === 1 && ax % 12 === 0))) blocks[h + 2] = 20;
  if (road && h + 1 < worldH && ((ax === 1 && az % 12 === 0) || (az === 1 && ax % 12 === 0))) blocks[h + 1] = 3;
}

/* ------------------------------------------------------------------ */
/* Trees & vegetation (MC-style)                                      */
/* ------------------------------------------------------------------ */

function treeAnchor(seed, x, z) {
  return hash3(x, 99, z, seed + 300);
}

function treeType(seed, x, z, biome) {
  const r = treeAnchor(seed, x, z);
  if (biome.key === "snow") return "spruce";
  if (biome.key === "desert") return r < 0.5 ? "cactus" : "bush";
  if (biome.key === "swamp") return "swamp";
  return "oak";
}

function applyTreeColumn(seed, x, z, worldH, sea, blocks, h) {
  for (let az = z - 3; az <= z + 3; az++) for (let ax = x - 3; ax <= x + 3; ax++) {
    const chance = treeAnchor(seed, ax, az);
    if (chance < 0.93) continue;
    const ab = blendedBiome(seed, ax, az);
    if (chance > 1 - ab.treeDensity) {
      const ah = terrainHeight(seed, ax, az, worldH, sea);
      if (ah <= sea + 1) continue;
      const ttype = treeType(seed, ax, az, ab);

      if (ttype === "cactus") {
        const hgt = 2 + ((chance * 7) | 0) % 3;
        if (x === ax && z === az) {
          for (let y = ah + 1; y <= Math.min(worldH - 1, ah + hgt); y++) blocks[y] = 62;
        }
      } else if (ttype === "bush") {
        if (x === ax && z === az && h + 1 < worldH && blocks[h + 1] === 0) blocks[h + 1] = 63;
      } else if (ttype === "spruce") {
        const th = 5 + ((chance * 13) | 0) % 4;
        const top = ah + th;
        if (x === ax && z === az) {
          for (let y = ah + 1; y <= Math.min(worldH - 1, top); y++) blocks[y] = 67;
        }
        // cone layers: radius grows downwards
        for (let y = Math.max(1, top - 3); y <= Math.min(worldH - 1, top + 1); y++) {
          const dy = y - top;
          const rad = Math.max(1, 1 + Math.floor((top - y) / 2));
          const md = Math.abs(x - ax) + Math.abs(z - az) + Math.abs(dy);
          if (md <= rad && blocks[y] === 0) blocks[y] = 68;
        }
      } else if (ttype === "swamp") {
        const th = 4 + ((chance * 9) | 0) % 3;
        const top = ah + th;
        if (x === ax && z === az) {
          for (let y = ah + 1; y <= Math.min(worldH - 1, top); y++) blocks[y] = 3;
        }
        for (let y = Math.max(1, top - 1); y <= Math.min(worldH - 1, top + 1); y++) {
          const dy = y - top;
          const md = Math.abs(x - ax) + Math.abs(z - az) + Math.abs(dy);
          if (dy >= -1 && dy <= 1 && md <= 3 && blocks[y] === 0) blocks[y] = 4;
        }
      } else {
        // oak: 4-6 trunk, classic round canopy
        const th = 4 + ((chance * 19) | 0) % 3;
        const top = ah + th;
        if (x === ax && z === az) {
          for (let y = ah + 1; y <= Math.min(worldH - 1, top); y++) blocks[y] = 3;
        }
        for (let y = Math.max(1, top - 2); y <= Math.min(worldH - 1, top + 2); y++) {
          const dy = y - top;
          const dx = x - ax, dz = z - az;
          const ad = Math.abs(dx), bd = Math.abs(dz);
          let inLeaf = false;
          if (dy === 2) inLeaf = ad + bd <= 1;                       // cap diamond
          else if (dy === 1) inLeaf = ad <= 2 && bd <= 2 && !(ad === 2 && bd === 2); // ring
          else if (dy === 0) inLeaf = ad <= 2 && bd <= 2;            // full 5x5
          else if (dy === -1) inLeaf = ad <= 2 && bd <= 2;
          else if (dy === -2) inLeaf = ad <= 1 && bd <= 1;           // base 3x3
          if (inLeaf && blocks[y] === 0 && !(x === ax && z === az && y <= top)) blocks[y] = 4;
        }
      }
    }
  }
}

function vegetationBlock(seed, x, y, z, h, sea, biome) {
  if (y !== h + 1 || h <= sea + 1 || h + 1 >= 96) return 0;
  const r = hash3(x, 33, z, seed + 345);
  if (r > 1 - biome.flowerDensity) {
    if (biome.key === "desert") return 63;
    if (biome.key === "snow") return 27;
    if (biome.key === "swamp") return 65;
    return r < 0.6 ? 28 : 65; // poppy or dandelion
  }
  if (r > 1 - biome.vegetation * 0.1) {
    if (biome.key === "desert") return 63;
    if (biome.key === "snow") return 0;
    if (biome.key === "swamp") return 64;
    return r > 1 - biome.vegetation * 0.045 ? 64 : 27;
  }
  return 0;
}

function boulderBlock(seed, x, y, z, worldH, sea) {
  for (let bz = z - 2; bz <= z + 2; bz++) for (let bx = x - 2; bx <= x + 2; bx++) {
    const r = hash3(bx, 61, bz, seed + 420);
    if (r <= 0.993) continue;
    const bh = terrainHeight(seed, bx, bz, worldH, sea);
    if (bh <= sea + 2) continue;
    const rad = 1 + ((r * 11) | 0) % 2;
    const dx = x - bx, dz = z - bz;
    const dy = y - (bh + 1);
    if (dy >= 0 && dy <= rad && dx * dx + dz * dz + dy * dy <= rad * rad + 0.8) return r > 0.9965 ? 6 : 5;
  }
  return 0;
}

/* ------------------------------------------------------------------ */
/* Buried "signal ruin" chamber                                       */
/* ------------------------------------------------------------------ */

function ruinRoofY(seed, x, z) {
  const cell = 48;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  const r = hash3(cx, 12, cz, seed + 6100);
  if (r > 0.03) return -1;
  const ox = cx * cell + ((hash3(cx, 13, cz, seed + 6100) * 30) | 0);
  const oz = cz * cell + ((hash3(cx, 14, cz, seed + 6100) * 30) | 0);
  const lx = x - ox, lz = z - oz;
  if (Math.abs(lx) > 3 || Math.abs(lz) > 3) return -1;
  return 9 + ((hash3(cx, 15, cz, seed + 6100) * 6) | 0);
}

function ruinBlockAt(seed, x, y, z, roofY) {
  const cell = 48;
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  const ox = cx * cell + ((hash3(cx, 13, cz, seed + 6100) * 30) | 0);
  const oz = cz * cell + ((hash3(cx, 14, cz, seed + 6100) * 30) | 0);
  const lx = x - ox, lz = z - oz;
  if (Math.abs(lx) > 3 || Math.abs(lz) > 3) return 0;
  if (y === roofY) return 5;
  if (y === roofY - 1 && (Math.abs(lx) === 3 || Math.abs(lz) === 3) && y >= 4) return 8;
  if (y === roofY - 1 && Math.abs(lx) <= 2 && Math.abs(lz) <= 2) {
    return (lx === 0 && lz === 0) ? 17 : 0;
  }
  if (y === roofY - 2 && (Math.abs(lx) === 3 || Math.abs(lz) === 3) && y >= 4) return 8;
  return 0;
}

/* ------------------------------------------------------------------ */
/* Full column                                                        */
/* ------------------------------------------------------------------ */

export function column(seed, x, z, worldH = 96, sea = 44) {
  const biome = blendedBiome(seed, x, z);
  const h = terrainHeight(seed, x, z, worldH, sea);
  const blocks = new Uint8Array(worldH);
  const deep = (biome.key === "desert" ? 4 : 3);

  for (let y = 0; y < worldH; y++) {
    let id = 0;
    if (y === 0) id = 8;
    else if (y > h) {
      if (y <= sea) id = biome.key === "snow" && y === sea ? 26 : 10;
    } else if (y < 3) {
      id = 8;
    } else {
      const cv = caveOpen(seed, x, y, z, h, sea);
      if (cv) {
        if (cv === "lava") id = 24;
        else if (y < 9 && hash3(x, y, z, seed + 777) > 0.988) id = 24;
        else id = 0;
      } else if (y === h) {
        id = surfaceBlock(seed, x, z, h, sea);
      } else if (y >= h - deep) {
        id = subSurfaceBlock(seed, x, z, h, sea, biome);
      } else {
        id = y < 26 ? 5 : (hash3(x, y, z, seed) > 0.84 ? 6 : biome.stone);
        if (id === 5 || id === 8) id = oreBlock(seed, x, y, z, id);
        if (id === 1 && hash3(x, y, z, seed + 4) > 0.93) id = 22;
      }
    }
    blocks[y] = id;
  }

  // villages
  const v = nearestVillage(seed, x, z, worldH, sea);
  if (v) applyVillageColumn(seed, v, x, z, worldH, sea, blocks, h);
  else {
    const roof = ruinRoofY(seed, x, z);
    if (roof >= 0) {
      for (let y = Math.max(3, roof - 2); y <= roof; y++) {
        const rb = ruinBlockAt(seed, x, y, z, roof);
        if (rb) blocks[y] = rb;
      }
    }
  }

  // vegetation
  if (h > sea + 1 && h + 1 < worldH) {
    const vb = vegetationBlock(seed, x, h + 1, z, h, sea, biome);
    if (vb) blocks[h + 1] = vb;
  }

  // trees
  if (h > sea) applyTreeColumn(seed, x, z, worldH, sea, blocks, h);

  // boulders
  if (h > sea + 1) {
    const bb = boulderBlock(seed, x, h + 1, z, worldH, sea);
    if (bb) blocks[h + 1] = bb;
  }

  return { blocks, height: h, biome };
}

export function villageSpawnPoints(seed, cx, cz, cs, worldH, sea) {
  const out = [];
  const ox = cx * cs, oz = cz * cs;
  for (let z = oz; z < oz + cs; z += 4) for (let x = ox; x < ox + cs; x += 4) {
    const v = nearestVillage(seed, x, z, worldH, sea);
    if (!v) continue;
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < 20 && hash3(x, 5, z, seed + 5500) > 0.9) out.push({ x: x + 0.5, y: terrainHeight(seed, x, z, worldH, sea) + 1.05, z: z + 0.5, village: `${v.x},${v.z}` });
  }
  return out;
}

/** Clears the worldgen caches (used when starting a new world). */
export function resetWorldGenCaches() {
  climateCache.clear();
  heightCache.clear();
}
