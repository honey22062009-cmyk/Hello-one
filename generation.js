import { fbm2, fbm3, hash3 } from "./noise.js";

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
    temp: 0.58, humidity: 0.52, vegetation: 0.45, treeDensity: 0.012, flowerDensity: 0.035,
    terrain: { base: 34, amp: 12, mountain: 4, detail: 3 }, structures: { village: 0.62 }, mobs: { passive: ["clayback", "gleamoth"], hostile: ["nightwisp"] }, sky: 0x88bce0,
  },
  forest: {
    id: 1, key: "forest", name: "Canopy Forest", surface: 2, subsurface: 1, stone: 5,
    temp: 0.55, humidity: 0.75, vegetation: 0.9, treeDensity: 0.045, flowerDensity: 0.025,
    terrain: { base: 36, amp: 13, mountain: 5, detail: 4 }, structures: { village: 0.24 }, mobs: { passive: ["gleamoth", "clayback"], hostile: ["nightwisp"] }, sky: 0x7eb9db,
  },
  desert: {
    id: 2, key: "desert", name: "Sand Flats", surface: 9, subsurface: 9, stone: 5,
    temp: 0.92, humidity: 0.16, vegetation: 0.06, treeDensity: 0.003, flowerDensity: 0.002,
    terrain: { base: 35, amp: 9, mountain: 3, detail: 4 }, structures: { village: 0.46 }, mobs: { passive: ["clayback"], hostile: ["hollowbit"] }, sky: 0xa8c9e8,
  },
  mountains: {
    id: 3, key: "mountains", name: "Ridge Peaks", surface: 5, subsurface: 5, stone: 5,
    temp: 0.36, humidity: 0.44, vegetation: 0.12, treeDensity: 0.008, flowerDensity: 0.004,
    terrain: { base: 40, amp: 18, mountain: 26, detail: 6 }, structures: { village: 0.08 }, mobs: { passive: ["clayback"], hostile: ["hollowbit", "nightwisp"] }, sky: 0x8db6d6,
  },
  snow: {
    id: 4, key: "snow", name: "Frost Fields", surface: 25, subsurface: 1, stone: 5,
    temp: 0.08, humidity: 0.55, vegetation: 0.18, treeDensity: 0.014, flowerDensity: 0.001,
    terrain: { base: 37, amp: 13, mountain: 12, detail: 3 }, structures: { village: 0.24 }, mobs: { passive: ["clayback"], hostile: ["nightwisp"] }, sky: 0x9ec7e6,
  },
  swamp: {
    id: 5, key: "swamp", name: "Root Marsh", surface: 22, subsurface: 1, stone: 5,
    temp: 0.66, humidity: 0.92, vegetation: 0.75, treeDensity: 0.02, flowerDensity: 0.018,
    terrain: { base: 33, amp: 5, mountain: 2, detail: 2 }, structures: { village: 0.1 }, mobs: { passive: ["gleamoth"], hostile: ["hollowbit"] }, sky: 0x7599a8,
  },
};

const BIOME_LIST = Object.values(BIOMES);

export function climate(seed, x, z) {
  const wx = fbm2(x * 0.003, z * 0.003, seed + 1001, 3) - 0.5;
  const wz = fbm2(x * 0.003, z * 0.003, seed + 1002, 3) - 0.5;
  const temp = fbm2((x + wx * 90) * 0.0045, (z + wz * 90) * 0.0045, seed + 40, 4);
  const humidity = fbm2((x - wx * 70) * 0.0048, (z + wz * 70) * 0.0048, seed + 55, 4);
  const mountain = fbm2((x + wx * 110) * 0.006, (z - wz * 110) * 0.006, seed + 73, 4);
  return { temp, humidity, mountain };
}

export function sampleBiome(seed, x, z) {
  const c = climate(seed, x, z);
  let key = "plains";
  if (c.mountain > 0.72) key = "mountains";
  else if (c.temp < 0.24) key = "snow";
  else if (c.temp > 0.67 && c.humidity < 0.34) key = "desert";
  else if (c.humidity > 0.78 && c.mountain < 0.58) key = "swamp";
  else if (c.humidity > 0.58) key = "forest";
  return { ...BIOMES[key], climate: c };
}

export function blendedBiome(seed, x, z) {
  // Weighted 3x3 neighborhood gives soft boundaries without storing a large biome map.
  const weights = new Map();
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const b = sampleBiome(seed, x + dx * 24, z + dz * 24);
    const w = dx === 0 && dz === 0 ? 4 : dx === 0 || dz === 0 ? 2 : 1;
    weights.set(b.key, (weights.get(b.key) || 0) + w);
  }
  let best = "plains", bw = -1;
  for (const [k, w] of weights) if (w > bw) { best = k; bw = w; }
  return BIOMES[best];
}

export function terrainHeight(seed, x, z, worldH = 80, sea = 36) {
  const b = blendedBiome(seed, x, z);
  const warpX = (fbm2(x * 0.006, z * 0.006, seed + 801, 3) - 0.5) * 55;
  const warpZ = (fbm2(x * 0.006, z * 0.006, seed + 802, 3) - 0.5) * 55;
  const cont = fbm2((x + warpX) * 0.0042, (z + warpZ) * 0.0042, seed + 1, 5);
  const erosion = fbm2((x - warpX) * 0.011, (z + warpZ) * 0.011, seed + 2, 4);
  const ridge = 1 - Math.abs(fbm2((x + warpX) * 0.008, (z - warpZ) * 0.008, seed + 3, 4) - 0.5) * 2;
  const detail = fbm2(x * 0.035, z * 0.035, seed + 4, 3) - 0.5;
  const t = b.terrain;
  let h = t.base + (cont - 0.45) * t.amp + ridge * t.mountain - erosion * 5 + detail * t.detail;
  if (b.key === "swamp") h = Math.min(h, sea + 2 + detail * 2);
  if (b.key === "desert") h += Math.sin(x * 0.045 + z * 0.02) * 1.5;
  return Math.max(5, Math.min(worldH - 8, h | 0));
}

export function caveOpen(seed, x, y, z, surfaceY, sea) {
  if (y <= 3 || y >= surfaceY - 1) return false;
  const small = fbm3(x * 0.065, y * 0.075, z * 0.065, seed + 70, 3);
  const tunnels = fbm3(x * 0.026, y * 0.04, z * 0.026, seed + 88, 3);
  const chambers = fbm3(x * 0.014, y * 0.02, z * 0.014, seed + 91, 2);
  const deepBoost = y < 18 ? 0.04 : 0;
  return (small > 0.65 && tunnels > 0.45) || chambers > 0.78 - deepBoost;
}

export function oreBlock(seed, x, y, z, base) {
  if (base !== 5 && base !== 8) return base;
  const ore = hash3(x, y, z, seed + 200);
  if (y < 16 && ore > 0.986) return 7;       // diamond/lumen style
  if (y < 30 && ore > 0.975) return 18;      // coal
  if (y < 36 && ore > 0.962) return 23;      // copper/iron-like seam
  return base;
}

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
    if (h < sea - 1 || h > 54) continue;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < bestD) { bestD = d; best = { ...c, y: h, biome: b, radius: 24 }; }
  }
  return best && bestD < best.radius + 12 ? best : null;
}

export function villageBlock(seed, x, y, z, worldH, sea) {
  const v = nearestVillage(seed, x, z, worldH, sea);
  if (!v) return 0;
  const lx = x - v.x, lz = z - v.z;
  const ax = Math.abs(lx), az = Math.abs(lz);
  const ground = terrainHeight(seed, x, z, worldH, sea);
  const road = (ax < 2 && az < v.radius) || (az < 2 && ax < v.radius);
  if (road && y === ground + 1) return 9;

  // Four deterministic simple houses around roads.
  const sites = [
    { x: -12, z: -10, w: 7, d: 6 }, { x: 11, z: -9, w: 7, d: 6 },
    { x: -11, z: 11, w: 6, d: 7 }, { x: 12, z: 12, w: 6, d: 7 },
  ];
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    const rx = x - (v.x + s.x), rz = z - (v.z + s.z);
    const halfW = (s.w / 2) | 0, halfD = (s.d / 2) | 0;
    if (Math.abs(rx) <= halfW && Math.abs(rz) <= halfD) {
      const fy = terrainHeight(seed, v.x + s.x, v.z + s.z, worldH, sea) + 1;
      if (y < fy) return 1;
      if (y === fy) return 11;
      const edge = Math.abs(rx) === halfW || Math.abs(rz) === halfD;
      if (edge && y > fy && y <= fy + 3) {
        if (y === fy + 2 && ((Math.abs(rx) === halfW && Math.abs(rz) <= 1) || (Math.abs(rz) === halfD && Math.abs(rx) <= 1))) return 12;
        return 3;
      }
      if (y === fy + 4) return 13;
      if (i === 0 && y === fy + 1 && rx === 0 && rz === 0) return 15;
      if (i === 1 && y === fy + 1 && rx === 0 && rz === 0) return 19;
      return 0;
    }
  }
  // Farms: water center with tilled-looking rootmat/flowers.
  if (lx > -22 && lx < -15 && lz > 5 && lz < 17 && y === ground + 1) return Math.abs(lx + 18) < 1 ? 10 : 22;
  if (Math.hypot(lx, lz) < 3 && y === v.y + 1) return 17;
  return 0;
}

export function featureBlock(seed, x, y, z, ctx) {
  const biome = ctx.biome;
  const h = ctx.height;
  // structures override vegetation, but do not fill air below roads/buildings unless asked.
  const vb = villageBlock(seed, x, y, z, ctx.worldH, ctx.sea);
  if (vb) return vb;

  // Cross-chunk deterministic trees: scan nearby possible anchors.
  for (let az = z - 3; az <= z + 3; az++) for (let ax = x - 3; ax <= x + 3; ax++) {
    const ah = terrainHeight(seed, ax, az, ctx.worldH, ctx.sea);
    const ab = blendedBiome(seed, ax, az);
    if (ah <= ctx.sea + 1 || (ab.surface !== 2 && ab.key !== "snow" && ab.key !== "swamp")) continue;
    const chance = hash3(ax, 99, az, seed + 300);
    if (chance > 1 - ab.treeDensity) {
      const th = 4 + ((chance * 19) | 0) % 3;
      if (x === ax && z === az && y > ah && y <= ah + th) return 3;
      const dy = y - (ah + th);
      const md = Math.abs(x - ax) + Math.abs(z - az) + Math.abs(dy);
      if (dy >= -2 && dy <= 2 && md <= 4) return ab.key === "snow" ? 4 : 4;
    }
  }

  // Surface vegetation on exact column.
  if (y === h + 1 && h > ctx.sea + 1) {
    const r = hash3(x, 33, z, seed + 345);
    if (r > 1 - biome.flowerDensity) return 28;
    if (r > 1 - biome.vegetation * 0.08) return 27;
  }

  // Boulders cross chunk boundaries.
  for (let bz = z - 2; bz <= z + 2; bz++) for (let bx = x - 2; bx <= x + 2; bx++) {
    const bh = terrainHeight(seed, bx, bz, ctx.worldH, ctx.sea);
    const r = hash3(bx, 61, bz, seed + 420);
    if (bh > ctx.sea + 2 && r > 0.994) {
      const rad = 1 + ((r * 11) | 0) % 2;
      const dx = x - bx, dz = z - bz, dy = y - (bh + 1);
      if (dy >= 0 && dy <= rad && dx * dx + dz * dz + dy * dy <= rad * rad + 0.8) return r > 0.997 ? 6 : 5;
    }
  }
  return 0;
}

export function column(seed, x, z, worldH = 80, sea = 36) {
  const biome = blendedBiome(seed, x, z);
  const h = terrainHeight(seed, x, z, worldH, sea);
  const blocks = new Uint8Array(worldH);

  // Stage 1: Terrain Blocks + Caves + Ores. This is intentionally column-local
  // and O(world height); expensive cross-feature checks are done once below.
  for (let y = 0; y < worldH; y++) {
    let id = 0;
    if (y === 0) id = 8;
    else if (y > h) {
      if (y <= sea) id = biome.key === "snow" && y === sea ? 26 : 10;
    } else if (caveOpen(seed, x, y, z, h, sea)) {
      id = y < 9 && hash3(x, y, z, seed + 777) > 0.986 ? 24 : (y < sea - 3 && hash3(x, y, z, seed + 778) > 0.992 ? 10 : 0);
    } else if (y === h) {
      id = h <= sea + 1 ? 9 : biome.surface;
    } else if (y >= h - 3) {
      id = biome.subsurface;
    } else if (y < 6) {
      id = 8;
    } else {
      id = y < 24 ? 5 : (hash3(x, y, z, seed) > 0.84 ? 6 : biome.stone);
      if (id === 5 || id === 8) id = oreBlock(seed, x, y, z, id);
      if (id === 1 && hash3(x, y, z, seed + 4) > 0.94) id = 22;
    }
    blocks[y] = id;
  }

  // Stage 2: Structures. Resolve the village once per column; the earlier
  // implementation queried the village solver for every Y value and froze boot.
  applyVillageColumn(seed, x, z, worldH, sea, blocks, h);

  // Stage 3: Vegetation/decorations. Cross-chunk deterministic features are
  // produced by scanning nearby possible anchors once per column.
  if (h > sea + 1) {
    const r = hash3(x, 33, z, seed + 345);
    if (r > 1 - biome.flowerDensity) blocks[Math.min(worldH - 1, h + 1)] = 28;
    else if (r > 1 - biome.vegetation * 0.08) blocks[Math.min(worldH - 1, h + 1)] = 27;
  }

  // Cross-chunk trees.
  for (let az = z - 3; az <= z + 3; az++) for (let ax = x - 3; ax <= x + 3; ax++) {
    const chance = hash3(ax, 99, az, seed + 300);
    if (chance < 0.94) continue; // cheap rejection before noise sampling
    const ab = blendedBiome(seed, ax, az);
    if (chance <= 1 - ab.treeDensity) continue;
    const ah = terrainHeight(seed, ax, az, worldH, sea);
    if (ah <= sea + 1 || (ab.surface !== 2 && ab.key !== "snow" && ab.key !== "swamp")) continue;
    const th = 4 + ((chance * 19) | 0) % 3;
    if (x === ax && z === az) {
      for (let y = ah + 1; y <= Math.min(worldH - 1, ah + th); y++) blocks[y] = 3;
    }
    const top = ah + th;
    for (let y = Math.max(1, top - 2); y <= Math.min(worldH - 1, top + 2); y++) {
      const dy = y - top;
      const md = Math.abs(x - ax) + Math.abs(z - az) + Math.abs(dy);
      if (md <= 4 && blocks[y] === 0) blocks[y] = 4;
    }
  }

  // Cross-chunk boulders.
  for (let bz = z - 2; bz <= z + 2; bz++) for (let bx = x - 2; bx <= x + 2; bx++) {
    const r = hash3(bx, 61, bz, seed + 420);
    if (r <= 0.994) continue;
    const bh = terrainHeight(seed, bx, bz, worldH, sea);
    if (bh <= sea + 2) continue;
    const rad = 1 + ((r * 11) | 0) % 2;
    const dx = x - bx, dz = z - bz;
    for (let y = bh + 1; y <= Math.min(worldH - 1, bh + 1 + rad); y++) {
      const dy = y - (bh + 1);
      if (dx * dx + dz * dz + dy * dy <= rad * rad + 0.8 && blocks[y] === 0) blocks[y] = r > 0.997 ? 6 : 5;
    }
  }

  return { blocks, height: h, biome };
}

function applyVillageColumn(seed, x, z, worldH, sea, blocks, h) {
  const v = nearestVillage(seed, x, z, worldH, sea);
  if (!v) return;
  const lx = x - v.x, lz = z - v.z;
  const ax = Math.abs(lx), az = Math.abs(lz);
  const road = (ax < 2 && az < v.radius) || (az < 2 && ax < v.radius);
  if (road && h + 1 < worldH) blocks[h + 1] = 9;
  const sites = [
    { x: -12, z: -10, w: 7, d: 6 }, { x: 11, z: -9, w: 7, d: 6 },
    { x: -11, z: 11, w: 6, d: 7 }, { x: 12, z: 12, w: 6, d: 7 },
  ];
  for (let i = 0; i < sites.length; i++) {
    const st = sites[i];
    const rx = x - (v.x + st.x), rz = z - (v.z + st.z);
    const halfW = (st.w / 2) | 0, halfD = (st.d / 2) | 0;
    if (Math.abs(rx) > halfW || Math.abs(rz) > halfD) continue;
    const fy = terrainHeight(seed, v.x + st.x, v.z + st.z, worldH, sea) + 1;
    for (let y = Math.max(1, fy - 1); y <= Math.min(worldH - 1, fy + 4); y++) {
      if (y < fy) blocks[y] = 1;
      else if (y === fy) blocks[y] = 11;
      else {
        const edge = Math.abs(rx) === halfW || Math.abs(rz) === halfD;
        if (edge && y <= fy + 3) blocks[y] = (y === fy + 2 && ((Math.abs(rx) === halfW && Math.abs(rz) <= 1) || (Math.abs(rz) === halfD && Math.abs(rx) <= 1))) ? 12 : 3;
        else if (y === fy + 4) blocks[y] = 13;
        else if (i === 0 && y === fy + 1 && rx === 0 && rz === 0) blocks[y] = 15;
        else if (i === 1 && y === fy + 1 && rx === 0 && rz === 0) blocks[y] = 19;
        else if (blocks[y] !== 15 && blocks[y] !== 19) blocks[y] = 0;
      }
    }
    return;
  }
  if (lx > -22 && lx < -15 && lz > 5 && lz < 17 && h + 1 < worldH) blocks[h + 1] = Math.abs(lx + 18) < 1 ? 10 : 22;
  if (Math.hypot(lx, lz) < 3 && v.y + 1 < worldH) blocks[v.y + 1] = 17;
}

export function villageSpawnPoints(seed, cx, cz, cs, worldH, sea) {
  const out = [];
  const ox = cx * cs, oz = cz * cs;
  for (let z = oz; z < oz + cs; z += 4) for (let x = ox; x < ox + cs; x += 4) {
    const v = nearestVillage(seed, x, z, worldH, sea);
    if (!v) continue;
    const d = Math.hypot(x - v.x, z - v.z);
    if (d < 18 && hash3(x, 5, z, seed + 5500) > 0.92) out.push({ x: x + 0.5, y: terrainHeight(seed, x, z, worldH, sea) + 1.05, z: z + 0.5, village: `${v.x},${v.z}` });
  }
  return out;
}
