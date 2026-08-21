/**
 * Node smoke test: verifies worldgen determinism, terrain sanity, caves,
 * ores, trees, lighting and meshing without a browser.
 *
 * Run: node test/smoke.mjs
 */

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

// ---------- minimal DOM stubs ----------
function makeCtx() {
  return {
    createImageData(w, h) {
      return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData() {},
    drawImage() {},
    fillRect() {},
    fillStyle: "",
    imageSmoothingEnabled: false,
  };
}
function makeCanvas() {
  return {
    width: 0,
    height: 0,
    getContext: () => makeCtx(),
    toDataURL: () => "data:image/png;base64,x",
  };
}
globalThis.document = {
  createElement: () => makeCanvas(),
};
globalThis.localStorage = {
  _s: {},
  getItem(k) { return this._s[k] ?? null; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; },
};
globalThis.performance = globalThis.performance || { now: () => Date.now() };

// ---------- imports ----------
const THREE = await import("../js/three.module.js");
const { buildAtlas, atlasUVs, itemColor } = await import("../js/textures.js");
const { World, CS, SEA, WORLD_H } = await import("../js/world.js");
const { column, terrainHeight, blendedBiome, resetWorldGenCaches } = await import("../js/generation.js");
const { BLOCKS } = await import("../js/blocks.js");

function hash(n) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

let failures = 0;
function check(name, cond, extra = "") {
  if (cond) console.log("  PASS " + name);
  else {
    failures++;
    console.error("  FAIL " + name + (extra ? " :: " + extra : ""));
  }
}

// ---------- atlas ----------
const atlas = buildAtlas();
check("atlas builds (256x64 MC)", atlas.width === 256 && atlas.height === 64, `${atlas.width}x${atlas.height}`);

// ---------- determinism ----------
resetWorldGenCaches();
const seed = 123456789;
const a1 = column(seed, 10, 20);
resetWorldGenCaches();
const a2 = column(seed, 10, 20);
check("column deterministic", a1.blocks.join(",") === a2.blocks.join(","));
check("column height sane", a1.height >= 4 && a1.height <= WORLD_H - 8, `h=${a1.height}`);

// ---------- terrain sanity across region ----------
resetWorldGenCaches();
const heights = [];
const surfaces = new Set();
const blockCounts = new Map();
for (let z = -40; z <= 40; z += 4) {
  for (let x = -40; x <= 40; x += 4) {
    const h = terrainHeight(seed, x, z);
    heights.push(h);
    const col = column(seed, x, z);
    surfaces.add(col.blocks[h]);
    for (const id of col.blocks) blockCounts.set(id, (blockCounts.get(id) || 0) + 1);
  }
}
check("heights within world", heights.every((h) => h >= 4 && h <= WORLD_H - 8));
console.log("  info heights min/max:", Math.min(...heights), Math.max(...heights));
console.log("  info surface blocks:", [...surfaces]);
console.log("  info counts:", [...blockCounts.entries()].filter(([, n]) => n > 200).map(([k, n]) => `${k}:${n}`).join(" "));

check("grass/sand surface present", [...surfaces].some((s) => s === 2 || s === 9));
check("stone present", (blockCounts.get(5) || 0) > 2000);

// oceans: scan a wider area for water columns (sea level 44)
let foundWater = false;
for (let i = 0; i < 400 && !foundWater; i++) {
  const wx = ((hash(i * 13) * 1600) | 0) - 800;
  const wz = ((hash(i * 29 + 7) * 1600) | 0) - 800;
  const h = terrainHeight(seed, wx, wz);
  if (h < SEA) foundWater = true;
}
check("oceans exist (water below sea level)", foundWater);
check("caves present (air below surface in stone)", (blockCounts.get(0) || 0) > 2000);
check("some ore veins (coal/copper/lumenite)", ((blockCounts.get(18) || 0) + (blockCounts.get(23) || 0) + (blockCounts.get(7) || 0)) > 10);
check("trees/plants generated somewhere", ((blockCounts.get(3) || 0) + (blockCounts.get(67) || 0) + (blockCounts.get(4) || 0) + (blockCounts.get(68) || 0)) > 30);

// ---------- chunk generation + lighting + mesh ----------
resetWorldGenCaches();
const scene = new THREE.Scene();
const world = new World(scene, {}, seed);
world.viewDist = 3;

for (let cz = -1; cz <= 1; cz++) {
  for (let cx = -1; cx <= 1; cx++) {
    world.getChunk(cx, cz, true);
  }
}
// stream() keeps processing the queue (including cross-chunk light rebuilds)
// until it stabilizes within the time budget
for (let i = 0; i < 40; i++) world.stream(0, 0, 60);
let chunkCount = 0;
for (const c of world.chunks.values()) {
  if (!c.generated) continue;
  chunkCount++;
  if (Math.abs(c.cx) <= 1 && Math.abs(c.cz) <= 1) {
    check(`chunk (${c.cx},${c.cz}) meshed`, !c.dirty && (c.mesh || c.tmesh));
  }
}
check("at least 9 chunks generated", chunkCount >= 9, `got ${chunkCount}`);

// light sanity: top of surface should be bright
const sx = 2, sz = 2;
const sy = world.surfaceY(sx, sz);
const topLight = world.getLight(sx, sy + 1, sz);
check("surface light bright", topLight >= 12, `light=${topLight}`);

// place a torch and verify block light propagates + crosses chunk borders
const tx = 8, ty = world.surfaceY(8, 8) + 1, tz = 8;
world.setBlock(tx, ty, tz, 20); // torchglow (emits)
world.stream(8, 8, 40);
const torchLight = world.getLight(tx, ty, tz);
const nearLight = world.getLight(tx + 2, ty, tz);
check("torch emits light", torchLight >= 14, `light=${torchLight}`);
check("torch light reaches 2 blocks", nearLight >= 6, `light=${nearLight}`);

// border crossing: place torch in chunk (-1,-1) at its far corner and read from chunk (0,0)
const btx = -1, bty = world.surfaceY(-1, -1) + 1, btz = -1;
world.setBlock(btx, bty, btz, 20);
world.stream(0, 0, 40);
const crossLight = world.getLight(btx + 1, bty, btz); // now in chunk (0,0)
check("light crosses chunk border", crossLight >= 8, `light=${crossLight}`);

// edits persist into regenerated chunk
const ex = 5, ey = world.surfaceY(5, 5) + 1, ez = 5;
world.setBlock(ex, ey, ez, 13);
const { cx, cz, lx, lz } = world.worldToLocal(ex, ez);
const c2 = world.getChunk(cx, cz);
check("edit stored in chunk", c2.voxels[ex - cx * CS + (ez - cz * CS) * CS + ey * CS * CS] === 13);

// raycast: skip origin cell, find the ground below
const origin = { x: 0.5, y: 60, z: 0.5 };
const dir = { x: 0, y: -1, z: 0 };
const hit = world.raycast(origin, dir, 60);
check("raycast finds ground", !!hit && hit.y < 60 && hit.y > 4, JSON.stringify(hit));
// raycast from inside a solid cell should not return dist 0 at the origin
const inside = world.raycast({ x: 5.5, y: 5, z: 5.5 }, { x: 1, y: 0, z: 0 }, 20);
check("raycast skips origin cell", !inside || inside.dist > 0.01, JSON.stringify(inside));

// determinism across two worlds (compare against a world with NO edits)
resetWorldGenCaches();
const worldB = new World(new THREE.Scene(), {}, seed);
const cA = world.getChunk(0, 0);
const cB = worldB.getChunk(0, 0, true);
worldB.generateChunk(cB);
// count differing cells — should equal the number of edits inside chunk (0,0)
let diff = 0;
for (let i = 0; i < cA.voxels.length; i++) if (cA.voxels[i] !== cB.voxels[i]) diff++;
let editsInChunk = 0;
for (const [k] of world.edits) {
  const [ex2, ey2, ez2] = k.split(",").map(Number);
  if (Math.floor(ex2 / 16) === 0 && Math.floor(ez2 / 16) === 0) editsInChunk++;
}
check("chunk identical across worlds (minus edits)", diff === editsInChunk, `diff=${diff} edits=${editsInChunk}`);

// item colors exist for new blocks
check("itemColor for new blocks", !!itemColor(60) && !!itemColor(68));

console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
