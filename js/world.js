import * as THREE from "three";
import { BLOCKS, isSolid, isOpaque, isFluid, tileFor, emitOf } from "./blocks.js";
import { CHUNK_STATE, worldToChunk, chunkToWorld, terrainHeight, column, villageSpawnPoints } from "./generation.js";
import { atlasUVs, ATLAS_SIZE } from "./textures.js";

export const CS = 16;
export const WORLD_H = 80;
export const SEA = 36;

const FACES = [
  { d: [1, 0, 0], n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },  // +X
  { d: [-1, 0, 0], n: [-1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, // -X
  { d: [0, 1, 0], n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },   // +Y
  { d: [0, -1, 0], n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },  // -Y
  { d: [0, 0, 1], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },   // +Z
  { d: [0, 0, -1], n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },  // -Z
];

function idx(x, y, z) {
  return x + z * CS + y * CS * CS;
}

export class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.voxels = new Uint8Array(CS * WORLD_H * CS);
    this.light = new Uint8Array(CS * WORLD_H * CS); // high nibble sky, low nibble block light
    this.height = new Uint8Array(CS * CS);
    this.biome = new Uint8Array(CS * CS);
    this.entities = [];
    this.dirty = true;
    this.mesh = null;
    this.tmesh = null;
    this.generated = false;
    this.modified = false;
    this.state = CHUNK_STATE.UNLOADED;
    this.genTicket = 0;
  }
}

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) + 9871;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class World {
  constructor(scene, atlasTex, seed) {
    this.scene = scene;
    this.seed = seed | 0;
    this.chunks = new Map();
    this.edits = new Map();
    this.queue = [];
    this.fluidQueue = [];
    this.spawnQueue = [];
    this.viewDist = 5;
    this.maxBuildPerFrame = 2;
    this.buildBudgetMs = 9;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.mat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      side: THREE.FrontSide,
      toneMapped: true,
    });
    this.tmat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.DoubleSide,
      alphaTest: 0.06,
      toneMapped: true,
    });

    this._highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.005, 1.005, 1.005)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    );
    this._highlight.visible = false;
    scene.add(this._highlight);
  }

  key(cx, cz) {
    return cx + "," + cz;
  }

  getChunk(cx, cz, create = false) {
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (!c && create) {
      c = new Chunk(cx, cz);
      c.state = CHUNK_STATE.QUEUED;
      this.chunks.set(k, c);
    }
    return c || null;
  }

  worldToLocal(x, z) {
    return worldToChunk(x, z, CS);
  }

  chunkOrigin(cx, cz) {
    return chunkToWorld(cx, cz, 0, 0, CS);
  }

  getBlock(x, y, z) {
    if (y < 0 || y >= WORLD_H) return 0;
    const { cx, cz, lx, lz } = this.worldToLocal(x, z);
    const c = this.getChunk(cx, cz);
    if (!c || !c.generated) return 0;
    return c.voxels[idx(lx, y, lz)];
  }

  /** Combined light level 0..15 at a world position (cross-chunk safe). */
  getLight(x, y, z) {
    if (y < 0 || y >= WORLD_H) return 15;
    const { cx, cz, lx, lz } = this.worldToLocal(x, z);
    const c = this.getChunk(cx, cz);
    if (!c || !c.generated) return 15;
    const v = c.light[idx(lx, y, lz)];
    return Math.max(v & 15, v >> 4);
  }

  setBlock(x, y, z, id, record = true) {
    if (y < 0 || y >= WORLD_H) return false;
    const { cx, cz, lx, lz } = this.worldToLocal(x, z);
    const c = this.getChunk(cx, cz, true);
    if (!c.generated) this.generateChunk(c);
    const old = c.voxels[idx(lx, y, lz)];
    if (old === id) return false;
    c.voxels[idx(lx, y, lz)] = id;
    c.dirty = true;
    c.modified = true;
    c.state = CHUNK_STATE.DIRTY;
    if (isFluid(id)) this.queueFluid(x, y, z);
    if (emitOf(old) || emitOf(id)) {
      const ccx = cx, ccz = cz;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const n = this.getChunk(ccx + dx, ccz + dz);
        if (n) { n.dirty = true; n.state = CHUNK_STATE.DIRTY; }
      }
    }
    if (lx === 0) {
      const n = this.getChunk(cx - 1, cz);
      if (n) { n.dirty = true; n.state = CHUNK_STATE.DIRTY; }
    }
    if (lx === CS - 1) {
      const n = this.getChunk(cx + 1, cz);
      if (n) { n.dirty = true; n.state = CHUNK_STATE.DIRTY; }
    }
    if (lz === 0) {
      const n = this.getChunk(cx, cz - 1);
      if (n) { n.dirty = true; n.state = CHUNK_STATE.DIRTY; }
    }
    if (lz === CS - 1) {
      const n = this.getChunk(cx, cz + 1);
      if (n) { n.dirty = true; n.state = CHUNK_STATE.DIRTY; }
    }
    if (record) this.edits.set(x + "," + y + "," + z, id);
    return true;
  }

  heightAt(x, z) {
    return terrainHeight(this.seed, x, z, WORLD_H, SEA);
  }

  generateChunk(chunk) {
    chunk.state = CHUNK_STATE.GENERATING;
    const { cx, cz, voxels } = chunk;
    const ox = cx * CS;
    const oz = cz * CS;
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const x = ox + lx;
        const z = oz + lz;
        const col = column(this.seed, x, z, WORLD_H, SEA);
        chunk.height[lx + lz * CS] = col.height;
        chunk.biome[lx + lz * CS] = col.biome.id;
        for (let y = 0; y < WORLD_H; y++) voxels[idx(lx, y, lz)] = col.blocks[y];
      }
    }

    // apply saved/player edits after deterministic terrain generation
    const x0 = ox;
    const z0 = oz;
    for (const [k, id] of this.edits) {
      const p = k.split(",");
      const x = +p[0];
      const y = +p[1];
      const z = +p[2];
      if (x >= x0 && x < x0 + CS && z >= z0 && z < z0 + CS && y >= 0 && y < WORLD_H) {
        voxels[idx(x - x0, y, z - z0)] = id;
      }
    }

    chunk.entities = villageSpawnPoints(this.seed, cx, cz, CS, WORLD_H, SEA);
    this.computeLighting(chunk);
    chunk.generated = true;
    chunk.state = CHUNK_STATE.GENERATED;
    chunk.dirty = true;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = this.getChunk(chunk.cx + dx, chunk.cz + dz);
      if (n && n.generated) n.dirty = true;
    }
  }

  /**
   * Sky light is computed top-down per column; block light uses a
   * world-coordinate BFS so torch glow crosses chunk borders seamlessly.
   */
  computeLighting(chunk) {
    chunk.light.fill(0);
    const q = [];
    const lx0 = chunk.cx * CS;
    const lz0 = chunk.cz * CS;

    // --- sky light (high nibble) ---
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        let sky = 15;
        for (let y = WORLD_H - 1; y >= 0; y--) {
          const id = chunk.voxels[idx(lx, y, lz)];
          if (isOpaque(id)) sky = 0;
          else if (sky > 0 && isFluid(id)) sky = Math.max(0, sky - 1);
          const i = idx(lx, y, lz);
          chunk.light[i] = (sky << 4) | (chunk.light[i] & 15);
        }
      }
    }

    // --- block light (low nibble), world-coordinate BFS ---
    for (let lz = 0; lz < CS; lz++) {
      for (let ly = 0; ly < WORLD_H; ly++) {
        for (let lx = 0; lx < CS; lx++) {
          const e = Math.min(15, Math.round(emitOf(chunk.voxels[idx(lx, ly, lz)]) * 15));
          if (e > 0) {
            const i = idx(lx, ly, lz);
            chunk.light[i] = (chunk.light[i] & 0xf0) | e;
            q.push([lx0 + lx, ly, lz0 + lz, e]);
          }
        }
      }
    }

    // seed from neighbouring chunks' block light near the border
    const neighbors = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
    ];
    for (const [dx, dz] of neighbors) {
      const n = this.getChunk(chunk.cx + dx, chunk.cz + dz);
      if (!n || !n.generated) continue;
      const nx0 = n.cx * CS, nz0 = n.cz * CS;
      const bx = dx === 1 ? 0 : dx === -1 ? CS - 1 : -1; // border line in neighbor
      const bz = dz === 1 ? 0 : dz === -1 ? CS - 1 : -1;
      const minX = bx >= 0 ? bx : 0, maxX = bx >= 0 ? bx : CS - 1;
      const minZ = bz >= 0 ? bz : 0, maxZ = bz >= 0 ? bz : CS - 1;
      for (let lz = minZ; lz <= maxZ; lz++) {
        for (let lx = minX; lx <= maxX; lx++) {
          for (let ly = 0; ly < WORLD_H; ly++) {
            const bl = n.light[idx(lx, ly, lz)] & 15;
            if (bl > 1) q.push([nx0 + lx, ly, nz0 + lz, bl]);
          }
        }
      }
    }

    let head = 0;
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    while (head < q.length) {
      const [x, y, z, lv] = q[head++];
      if (lv <= 1) continue;
      for (let d = 0; d < 6; d++) {
        const nx = x + dirs[d][0];
        const ny = y + dirs[d][1];
        const nz = z + dirs[d][2];
        if (ny < 0 || ny >= WORLD_H) continue;
        const id = this.getBlock(nx, ny, nz);
        if (isOpaque(id)) continue;
        const nl = lv - 1;
        const r = this.worldToLocal(nx, nz);
        if (r.cx === chunk.cx && r.cz === chunk.cz) {
          const bi = idx(r.lx, ny, r.lz);
          if ((chunk.light[bi] & 15) < nl) {
            chunk.light[bi] = (chunk.light[bi] & 0xf0) | nl;
            q.push([nx, ny, nz, nl]);
          }
        } else {
          const nc = this.getChunk(r.cx, r.cz);
          if (nc && nc.generated) {
            const bi = idx(r.lx, ny, r.lz);
            if ((nc.light[bi] & 15) < nl) {
              nc.light[bi] = (nc.light[bi] & 0xf0) | nl;
              nc.dirty = true;
              q.push([nx, ny, nz, nl]);
            }
          }
        }
      }
    }
  }

  queueFluid(x, y, z) {
    this.fluidQueue.push({ x, y, z, t: 0 });
  }

  tickFluids(dt, budget = 26) {
    let n = 0;
    while (this.fluidQueue.length && n++ < budget) {
      const f = this.fluidQueue.shift();
      const id = this.getBlock(f.x, f.y, f.z);
      if (!isFluid(id)) continue;
      const dirs = [[0,-1,0], [1,0,0], [-1,0,0], [0,0,1], [0,0,-1]];
      let settled = true;
      for (const [dx, dy, dz] of dirs) {
        const x = f.x + dx, y = f.y + dy, z = f.z + dz;
        if (y < 1 || y >= WORLD_H) continue;
        const target = this.getBlock(x, y, z);
        if (target === 0) {
          this.setBlock(x, y, z, id, false);
          this.edits.set(x + "," + y + "," + z, id);
          if (dy < 0 || Math.random() < 0.4) this.queueFluid(x, y, z);
          settled = false;
          break;
        }
      }
      if (settled && Math.random() < 0.05) this.queueFluid(f.x, f.y, f.z);
    }
  }

  neighbor(x, y, z) {
    if (y < 0 || y >= WORLD_H) return 0;
    return this.getBlock(x, y, z);
  }

  surfaceY(x, z) {
    for (let y = WORLD_H - 1; y > 0; y--) {
      if (isSolid(this.getBlock(x, y, z))) return y;
    }
    return this.heightAt(x, z);
  }

  buildMesh(chunk) {
    this.computeLighting(chunk);
    const pos = [];
    const nrm = [];
    const uv = [];
    const col = [];
    const tpos = [];
    const tnrm = [];
    const tuv = [];
    const tcol = [];

    const ox = chunk.cx * CS;
    const oz = chunk.cz * CS;

    const opaqueAt = (x, y, z) => {
      if (y < 0 || y >= WORLD_H) return true;
      return isOpaque(this.neighbor(x, y, z));
    };

    // smooth-ish light sample averaged over the 4 in-plane corners of a face
    const faceLight = (wx, wy, wz, face, lv) => {
      const u = face.u, v = face.v;
      let sum = 0;
      let cnt = 0;
      for (let du = 0; du < 2; du++) {
        for (let dv = 0; dv < 2; dv++) {
          const x = wx + u[0] * du + v[0] * dv;
          const y = wy + u[1] * du + v[1] * dv;
          const z = wz + u[2] * du + v[2] * dv;
          if (y < 0 || y >= WORLD_H) { sum += 15; cnt++; continue; }
          const r = this.worldToLocal(x, z);
          const c = this.getChunk(r.cx, r.cz);
          if (c && c.generated) {
            const li = c.light[idx(r.lx, y, r.lz)];
            sum += Math.max(li & 15, li >> 4);
          } else sum += 15;
          cnt++;
        }
      }
      return Math.max(lv, sum / cnt);
    };

    // classic 3-point ambient occlusion: sample the cells in the face plane
    const cornerAO = (wx, wy, wz, face, du, dv) => {
      const u = face.u, v = face.v;
      const su = du ? 1 : -1;
      const sv = dv ? 1 : -1;
      const bx = wx + face.d[0], by = wy + face.d[1], bz = wz + face.d[2];
      const s1 = opaqueAt(bx + u[0] * su, by + u[1] * su, bz + u[2] * su);
      const s2 = opaqueAt(bx + v[0] * sv, by + v[1] * sv, bz + v[2] * sv);
      const c3 = opaqueAt(bx + u[0] * su + v[0] * sv, by + u[1] * su + v[1] * sv, bz + u[2] * su + v[2] * sv);
      if (s1 && s2) return 0.16;
      const n = (s1 ? 1 : 0) + (s2 ? 1 : 0) + (c3 ? 1 : 0);
      return Math.max(0.14, 1 - n * 0.32);
    };

    for (let y = 0; y < WORLD_H; y++) {
      for (let lz = 0; lz < CS; lz++) {
        for (let lx = 0; lx < CS; lx++) {
          const id = chunk.voxels[idx(lx, y, lz)];
          if (!id) continue;
          const def = BLOCKS[id];
          if (!def) continue;
          const wx = ox + lx;
          const wz = oz + lz;
          const trans = !!def.transparent || !!def.fluid;
          const tint = 0.93 + hash3(wx, y, wz) * 0.14;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.d[0];
            const ny = y + face.d[1];
            const nz = wz + face.d[2];
            const nid = this.neighbor(nx, ny, nz);
            const nd = BLOCKS[nid];
            const hide =
              nid !== 0 &&
              nd &&
              (nd.opaque || (nd.fluid && def.fluid) || (nd.transparent && def.transparent && nid === id));
            if (hide && !def.plant) continue;
            if (def.plant && f < 4) continue;

            const tile = tileFor(id, f);
            const tu = atlasUVs(tile);
            const shade = 0.92 - f * 0.05;
            const emit = emitOf(id);
            const lv = Math.max(chunk.light[idx(lx, y, lz)] & 15, chunk.light[idx(lx, y, lz)] >> 4);
            const lit = faceLight(wx, y, wz, face, lv) / 15;
            const eboost = emit > 0 ? 0.32 + emit * 0.45 : 0;

            // base daylight blend + block glow + shade + AO
            const base = 0.34 + lit * 0.5;
            const cr = Math.min(1.15, (base + eboost) * 0.94 + 0.05);
            const cg = Math.min(1.15, (base + eboost * 0.92) * 0.97 + 0.05);
            const cb = Math.min(1.15, (base + eboost * 0.84) * 1.0 + 0.05);

            const corners = faceCorners(f);
            const destP = trans ? tpos : pos;
            const destN = trans ? tnrm : nrm;
            const destU = trans ? tuv : uv;
            const destC = trans ? tcol : col;
            const uvs = [
              [tu.u, tu.v],
              [tu.u + tu.w, tu.v],
              [tu.u + tu.w, tu.v + tu.h],
              [tu.u, tu.v + tu.h],
            ];
            const order = [0, 2, 1, 0, 3, 2];
            for (const i of order) {
              const c = corners[i];
              const du = i === 1 || i === 2 ? 1 : 0;
              const dv = i === 2 || i === 3 ? 1 : 0;
              const ao = trans ? 1 : cornerAO(wx, y, wz, face, du, dv);
              destP.push(wx + c[0], y + c[1], wz + c[2]);
              destN.push(face.n[0], face.n[1], face.n[2]);
              destU.push(uvs[i][0], 1 - uvs[i][1]);
              destC.push(cr * ao * tint * shade, cg * ao * tint * shade, cb * ao * tint * shade);
            }
          }
        }
      }
    }

    if (chunk.mesh) {
      this.group.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
      chunk.mesh = null;
    }
    if (chunk.tmesh) {
      this.group.remove(chunk.tmesh);
      chunk.tmesh.geometry.dispose();
      chunk.tmesh = null;
    }

    if (pos.length) {
      const g = makeGeo(pos, nrm, uv, col);
      chunk.mesh = new THREE.Mesh(g, this.mat);
      chunk.mesh.castShadow = true;
      chunk.mesh.receiveShadow = true;
      chunk.mesh.matrixAutoUpdate = false;
      chunk.mesh.updateMatrix();
      this.group.add(chunk.mesh);
    }
    if (tpos.length) {
      const g = makeGeo(tpos, tnrm, tuv, tcol);
      chunk.tmesh = new THREE.Mesh(g, this.tmat);
      chunk.tmesh.receiveShadow = true;
      chunk.tmesh.matrixAutoUpdate = false;
      chunk.tmesh.updateMatrix();
      this.group.add(chunk.tmesh);
    }
    chunk.dirty = false;
    chunk.state = CHUNK_STATE.LOADED;
  }

  stream(px, pz, budgetMs = this.buildBudgetMs) {
    const ccx = Math.floor(px / CS);
    const ccz = Math.floor(pz / CS);
    const d = this.viewDist;

    for (let dz = -d; dz <= d; dz++) {
      for (let dx = -d; dx <= d; dx++) {
        if (dx * dx + dz * dz > d * d + 2) continue;
        const cx = ccx + dx;
        const cz = ccz + dz;
        const c = this.getChunk(cx, cz, true);
        if (!c.generated || c.dirty) this.queue.push(c);
      }
    }

    // unique queue, nearest first
    const seen = new Set();
    this.queue = this.queue.filter((c) => {
      const k = this.key(c.cx, c.cz);
      if (seen.has(k)) return false;
      seen.add(k);
      return !c.generated || c.dirty;
    });
    this.queue.sort((a, b) => {
      const da = (a.cx - ccx) ** 2 + (a.cz - ccz) ** 2;
      const db = (b.cx - ccx) ** 2 + (b.cz - ccz) ** 2;
      return da - db;
    });

    const t0 = performance.now();
    let built = 0;
    while (this.queue.length && built < this.maxBuildPerFrame && performance.now() - t0 < budgetMs) {
      const c = this.queue.shift();
      if (!c.generated) this.generateChunk(c);
      if (c.dirty) {
        this.buildMesh(c);
        built++;
      }
    }

    // unload far
    const drop = d + 2;
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.cx - ccx) > drop || Math.abs(c.cz - ccz) > drop) {
        if (c.mesh) {
          this.group.remove(c.mesh);
          c.mesh.geometry.dispose();
        }
        if (c.tmesh) {
          this.group.remove(c.tmesh);
          c.tmesh.geometry.dispose();
        }
        this.chunks.delete(k);
      }
    }
  }

  highlight(x, y, z, on) {
    if (!on) {
      this._highlight.visible = false;
      return;
    }
    this._highlight.position.set(x + 0.5, y + 0.5, z + 0.5);
    this._highlight.visible = true;
  }

  raycast(origin, dir, maxDist = 6) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;
    const tDeltaX = dir.x === 0 ? Infinity : Math.abs(1 / dir.x);
    const tDeltaY = dir.y === 0 ? Infinity : Math.abs(1 / dir.y);
    const tDeltaZ = dir.z === 0 ? Infinity : Math.abs(1 / dir.z);
    const frac = (v, s) => (s > 0 ? 1 - (v - Math.floor(v)) : v - Math.floor(v));
    let tMaxX = tDeltaX * frac(origin.x, stepX);
    let tMaxY = tDeltaY * frac(origin.y, stepY);
    let tMaxZ = tDeltaZ * frac(origin.z, stepZ);
    let face = -1;
    let dist = 0;

    // If the origin cell is solid (e.g. standing inside a leaf), step past it
    // so the block under your feet isn't "aimed at" at distance 0.
    const originSolid = y >= 0 && y < WORLD_H && isSolid(this.getBlock(x, y, z));
    if (originSolid) {
      if (tMaxX < tMaxY && tMaxX < tMaxZ) { x += stepX; dist = tMaxX; tMaxX += tDeltaX; face = stepX > 0 ? 1 : 0; }
      else if (tMaxY < tMaxZ) { y += stepY; dist = tMaxY; tMaxY += tDeltaY; face = stepY > 0 ? 3 : 2; }
      else { z += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; face = stepZ > 0 ? 5 : 4; }
    }

    for (let i = 0; i < maxDist * 3 + 4; i++) {
      if (y >= 0 && y < WORLD_H) {
        const id = this.getBlock(x, y, z);
        if (id && isSolid(id)) {
          return { x, y, z, id, face, dist };
        }
      }
      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          x += stepX;
          dist = tMaxX;
          tMaxX += tDeltaX;
          face = stepX > 0 ? 1 : 0;
        } else {
          z += stepZ;
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          face = stepZ > 0 ? 5 : 4;
        }
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        dist = tMaxY;
        tMaxY += tDeltaY;
        face = stepY > 0 ? 3 : 2;
      } else {
        z += stepZ;
        dist = tMaxZ;
        tMaxZ += tDeltaZ;
        face = stepZ > 0 ? 5 : 4;
      }
      if (dist > maxDist) break;
    }
    return null;
  }

  placeAgainst(hit, id) {
    if (!hit) return false;
    const f = FACES[hit.face] || FACES[0];
    const x = hit.x + (hit.face >= 0 ? f.d[0] : 0);
    const y = hit.y + (hit.face >= 0 ? f.d[1] : 0);
    const z = hit.z + (hit.face >= 0 ? f.d[2] : 0);
    if (y < 0 || y >= WORLD_H) return false;
    if (this.getBlock(x, y, z)) return false;
    this.setBlock(x, y, z, id);
    return { x, y, z };
  }
}

function faceCorners(f) {
  // unit cube corners for each face, CCW outward
  switch (f) {
    case 0: return [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]];
    case 1: return [[0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]];
    case 2: return [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]];
    case 3: return [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]];
    case 4: return [[1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1]];
    default: return [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
  }
}

function makeGeo(pos, nrm, uv, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
