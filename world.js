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

export class World {
  constructor(scene, atlasTex, seed) {
    this.scene = scene;
    this.seed = seed | 0;
    this.chunks = new Map();
    this.edits = new Map();
    this.queue = [];
    this.fluidQueue = [];
    this.spawnQueue = [];
    this.viewDist = 4;
    this.maxBuildPerFrame = 1;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.mat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      side: THREE.FrontSide,
    });
    this.tmat = new THREE.MeshLambertMaterial({
      map: atlasTex,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
      side: THREE.DoubleSide,
      alphaTest: 0.08,
    });

    this._highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
      new THREE.LineBasicMaterial({ color: 0xe8c56b, transparent: true, opacity: 0.85 })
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

  computeLighting(chunk) {
    chunk.light.fill(0);
    const q = [];
    for (let lx = 0; lx < CS; lx++) {
      for (let lz = 0; lz < CS; lz++) {
        let sky = 15;
        for (let y = WORLD_H - 1; y >= 0; y--) {
          const id = chunk.voxels[idx(lx, y, lz)];
          if (isOpaque(id)) sky = 0;
          else if (sky > 0 && isFluid(id)) sky = Math.max(0, sky - 1);
          const i = idx(lx, y, lz);
          chunk.light[i] = (sky << 4) | (chunk.light[i] & 15);
          const e = Math.min(15, Math.round(emitOf(id) * 15));
          if (e > 0) {
            chunk.light[i] = (chunk.light[i] & 0xf0) | e;
            q.push([lx, y, lz, e]);
          }
        }
      }
    }
    let head = 0;
    while (head < q.length && head < 5000) {
      const [lx, y, lz, lv] = q[head++];
      if (lv <= 1) continue;
      for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
        const nx = lx + dx, ny = y + dy, nz = lz + dz;
        if (nx < 0 || nz < 0 || nx >= CS || nz >= CS || ny < 0 || ny >= WORLD_H) continue;
        const bi = idx(nx, ny, nz);
        if (isOpaque(chunk.voxels[bi])) continue;
        const nl = lv - 1;
        if ((chunk.light[bi] & 15) < nl) {
          chunk.light[bi] = (chunk.light[bi] & 0xf0) | nl;
          q.push([nx, ny, nz, nl]);
        }
      }
    }
  }

  queueFluid(x, y, z) {
    this.fluidQueue.push({ x, y, z, t: 0 });
  }

  tickFluids(dt, budget = 18) {
    let n = 0;
    while (this.fluidQueue.length && n++ < budget) {
      const f = this.fluidQueue.shift();
      const id = this.getBlock(f.x, f.y, f.z);
      if (!isFluid(id)) continue;
      const dirs = [[0,-1,0], [1,0,0], [-1,0,0], [0,0,1], [0,0,-1]];
      for (const [dx, dy, dz] of dirs) {
        const x = f.x + dx, y = f.y + dy, z = f.z + dz;
        if (y < 1 || y >= WORLD_H) continue;
        if (this.getBlock(x, y, z) === 0) {
          this.setBlock(x, y, z, id, false);
          this.edits.set(x + "," + y + "," + z, id);
          if (dy < 0 || Math.random() < 0.35) this.queueFluid(x, y, z);
          break;
        }
      }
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

    const aoAt = (x, y, z) => {
      let s = 0;
      let n = 0;
      for (let dy = 0; dy <= 1; dy++) {
        for (let dz = 0; dz <= 1; dz++) {
          for (let dx = 0; dx <= 1; dx++) {
            if (isOpaque(this.neighbor(x + dx - 1, y + dy - 1, z + dz - 1))) s++;
            n++;
          }
        }
      }
      return 1 - (s / n) * 0.55;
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
            const shade = 1 - f * 0.015;
            const emit = emitOf(id);
            const ao = trans ? 1 : aoAt(wx + (face.d[0] > 0 ? 1 : 0), y + (face.d[1] > 0 ? 1 : 0), wz + (face.d[2] > 0 ? 1 : 0));
            const lv = chunk.light[idx(lx, y, lz)];
            const lit = Math.max(0.18, Math.max(lv & 15, lv >> 4) / 15);
            const cr = (0.48 + lit * 0.42 + emit * 0.4) * shade * ao;
            const cg = (0.5 + lit * 0.42 + emit * 0.35) * shade * ao;
            const cb = (0.5 + lit * 0.38 + emit * 0.3) * shade * ao;

            // quad from origin of voxel, face offset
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
            // faceCorners are listed clockwise from outside in screen space; reverse
            // the triangle winding so FrontSide culling shows block faces from the
            // outside instead of making terrain appear invisible/transparent.
            const order = [0, 2, 1, 0, 3, 2];
            for (const i of order) {
              const c = corners[i];
              destP.push(wx + c[0], y + c[1], wz + c[2]);
              destN.push(face.n[0], face.n[1], face.n[2]);
              destU.push(uvs[i][0], 1 - uvs[i][1]);
              destC.push(cr, cg, cb);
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

  stream(px, pz) {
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

    let built = 0;
    while (this.queue.length && built < this.maxBuildPerFrame) {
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
