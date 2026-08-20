import * as THREE from "three";
import { isSolid } from "./blocks.js";
import { blendedBiome } from "./generation.js";

const KINDS = {
  gleamoth: { name: "Gleamoth", hp: 6, speed: 2.6, hostile: false, fly: true, dmg: 0, drop: [33, 1], color: 0x7ef0d0, accent: 0xe8fff7, scale: [0.45, 0.2, 0.55] },
  clayback: { name: "Clayback", hp: 10, speed: 1.55, hostile: false, fly: false, dmg: 0, drop: [6, 2], color: 0xc45a32, accent: 0x7c3c24, scale: [0.9, 0.55, 0.7] },
  hollowbit: { name: "Hollowbit", hp: 12, speed: 3.15, hostile: true, fly: false, dmg: 3, drop: [34, 1], color: 0x3a322c, accent: 0xd8c38a, scale: [0.7, 0.45, 1.1] },
  nightwisp: { name: "Nightwisp", hp: 8, speed: 2.8, hostile: true, fly: true, dmg: 2, drop: [33, 2], color: 0x8a4cff, accent: 0xdac8ff, scale: [0.35, 0.35, 0.35] },
  villager: { name: "Settler", hp: 20, speed: 1.35, hostile: false, fly: false, dmg: 0, drop: [30, 1], color: 0x8b6b4a, accent: 0xd0aa72, scale: [0.55, 1.15, 0.35], villager: true },
};

function disposeObject(obj) {
  obj.traverse?.((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
      else o.material.dispose();
    }
  });
}

function tintObject(obj, hurt, base) {
  obj.traverse?.((o) => {
    if (o.isMesh && o.material?.color) o.material.color.setHex(hurt > 0 ? 0xff6655 : (o.userData.baseColor || base));
  });
}

export class EntityWorld {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.drops = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    this.spawnCd = 0;
  }

  makePart(group, geo, color, x, y, z, name = "part", emissive = 0) {
    const mat = new THREE.MeshLambertMaterial({
      color,
      emissive: emissive ? color : 0x000000,
      emissiveIntensity: emissive,
    });
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.userData.baseColor = color;
    m.castShadow = true;
    m.receiveShadow = true;
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }

  makeMobMesh(kind, def) {
    const g = new THREE.Group();
    if (kind === "villager") {
      this.makePart(g, new THREE.BoxGeometry(0.42, 0.42, 0.42), 0xc48c6a, 0, 1.25, 0, "head");
      this.makePart(g, new THREE.BoxGeometry(0.52, 0.62, 0.32), def.color, 0, 0.75, 0, "body");
      this.makePart(g, new THREE.BoxGeometry(0.16, 0.5, 0.16), 0xc48c6a, -0.34, 0.78, 0, "armL");
      this.makePart(g, new THREE.BoxGeometry(0.16, 0.5, 0.16), 0xc48c6a, 0.34, 0.78, 0, "armR");
      this.makePart(g, new THREE.BoxGeometry(0.18, 0.55, 0.18), 0x433329, -0.14, 0.25, 0, "leg");
      this.makePart(g, new THREE.BoxGeometry(0.18, 0.55, 0.18), 0x433329, 0.14, 0.25, 0, "leg");
      this.makePart(g, new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x16110e, -0.09, 1.3, -0.23, "eye");
      this.makePart(g, new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x16110e, 0.09, 1.3, -0.23, "eye");
    } else if (kind === "gleamoth") {
      this.makePart(g, new THREE.BoxGeometry(0.28, 0.18, 0.46), def.color, 0, 0.05, 0, "body", 0.25);
      this.makePart(g, new THREE.BoxGeometry(0.52, 0.04, 0.34), def.accent, -0.34, 0.08, 0, "wingL", 0.35);
      this.makePart(g, new THREE.BoxGeometry(0.52, 0.04, 0.34), def.accent, 0.34, 0.08, 0, "wingR", 0.35);
      this.makePart(g, new THREE.BoxGeometry(0.16, 0.12, 0.12), 0x1d5954, 0, 0.08, -0.28, "head", 0.2);
    } else if (kind === "nightwisp") {
      this.makePart(g, new THREE.BoxGeometry(0.42, 0.42, 0.42), def.color, 0, 0.22, 0, "core", 0.65);
      this.makePart(g, new THREE.BoxGeometry(0.18, 0.18, 0.18), def.accent, -0.11, 0.28, -0.22, "eyeL", 0.9);
      this.makePart(g, new THREE.BoxGeometry(0.18, 0.18, 0.18), def.accent, 0.11, 0.28, -0.22, "eyeR", 0.9);
      this.makePart(g, new THREE.BoxGeometry(0.14, 0.56, 0.14), 0x5a32aa, -0.22, -0.14, 0.05, "tailL", 0.45);
      this.makePart(g, new THREE.BoxGeometry(0.14, 0.56, 0.14), 0x5a32aa, 0.22, -0.14, 0.05, "tailR", 0.45);
    } else if (kind === "hollowbit") {
      this.makePart(g, new THREE.BoxGeometry(0.62, 0.42, 0.88), def.color, 0, 0.42, 0, "body");
      this.makePart(g, new THREE.BoxGeometry(0.46, 0.34, 0.36), 0x2a241f, 0, 0.55, -0.58, "head");
      this.makePart(g, new THREE.BoxGeometry(0.12, 0.12, 0.08), def.accent, -0.13, 0.61, -0.78, "eyeL", 0.25);
      this.makePart(g, new THREE.BoxGeometry(0.12, 0.12, 0.08), def.accent, 0.13, 0.61, -0.78, "eyeR", 0.25);
      for (const x of [-0.24, 0.24]) for (const z of [-0.28, 0.26]) this.makePart(g, new THREE.BoxGeometry(0.16, 0.48, 0.16), 0x231f1b, x, 0.04, z, "leg");
    } else {
      this.makePart(g, new THREE.BoxGeometry(0.9, 0.48, 0.68), def.color, 0, 0.42, 0, "body");
      this.makePart(g, new THREE.BoxGeometry(0.48, 0.38, 0.42), 0xd0804d, 0, 0.62, -0.5, "head");
      this.makePart(g, new THREE.BoxGeometry(0.7, 0.16, 0.54), def.accent, 0, 0.76, 0.08, "shell");
      for (const x of [-0.28, 0.28]) for (const z of [-0.22, 0.22]) this.makePart(g, new THREE.BoxGeometry(0.18, 0.38, 0.18), 0x7a3924, x, 0.1, z, "leg");
    }
    return g;
  }

  spawn(kind, x, y, z) {
    const def = KINDS[kind];
    if (!def) return;
    const mesh = this.makeMobMesh(kind, def);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.list.push({ kind, def, mesh, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), hp: def.hp, hurt: 0, ai: Math.random() * Math.PI * 2, cd: 0, state: def.villager ? "IDLE" : "IDLE", scheduleT: 0, home: def.villager ? new THREE.Vector3(x, y, z) : null, profession: def.villager ? (Math.random() > 0.5 ? "farmer" : "mason") : null });
  }

  dropItem(id, n, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), new THREE.MeshLambertMaterial({ color: 0xe8c56b }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(x + 0.5, y + 0.4, z + 0.5);
    this.group.add(mesh);
    this.drops.push({ id, n, mesh, pos: mesh.position, age: 0, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2) });
  }

  hit(player, dir, damage) {
    let best = null;
    let bestD = 4.6;
    const origin = player.camera.position;
    for (const e of this.list) {
      const center = e.pos.clone().add(new THREE.Vector3(0, e.def.fly ? 0.15 : 0.55, 0));
      const to = center.sub(origin);
      const dist = to.length();
      if (dist > 4.8) continue;
      to.normalize();
      if (to.dot(dir) < 0.62) continue;
      if (dist < bestD) { best = e; bestD = dist; }
    }
    if (!best) return null;
    best.hp -= damage;
    best.hurt = 0.22;
    best.vel.addScaledVector(dir, 6);
    best.vel.y += 3;
    if (best.hp <= 0) {
      this.dropItem(best.def.drop[0], best.def.drop[1], best.pos.x, best.pos.y, best.pos.z);
      this.group.remove(best.mesh);
      disposeObject(best.mesh);
      this.list.splice(this.list.indexOf(best), 1);
      return { killed: best.def.name };
    }
    return { hit: best.def.name };
  }

  maintain(player, dayT, dt) {
    this.spawnCd -= dt;
    if (this.spawnCd > 0) return;
    this.spawnCd = 2.2;
    const night = dayT < 0.22 || dayT > 0.78;
    const px = player.pos.x;
    const pz = player.pos.z;

    this.list = this.list.filter((e) => {
      const d = Math.hypot(e.pos.x - px, e.pos.z - pz);
      if (d > 72) { this.group.remove(e.mesh); disposeObject(e.mesh); return false; }
      return true;
    });

    // Village residents are persistent-enough generated spawn points; spawn lazily near player.
    let villagers = this.list.filter((e) => e.kind === "villager").length;
    if (villagers < 8) {
      const ccx = Math.floor(px / 16), ccz = Math.floor(pz / 16);
      for (let dz = -2; dz <= 2 && villagers < 8; dz++) for (let dx = -2; dx <= 2 && villagers < 8; dx++) {
        const c = this.world.getChunk(ccx + dx, ccz + dz);
        if (!c || !c.entities) continue;
        for (const sp of c.entities) {
          if (villagers >= 8) break;
          const exists = this.list.some((e) => e.kind === "villager" && e.pos.distanceToSquared(new THREE.Vector3(sp.x, sp.y, sp.z)) < 9);
          if (!exists && Math.hypot(sp.x - px, sp.z - pz) < 46) { this.spawn("villager", sp.x, sp.y, sp.z); villagers++; }
        }
      }
    }

    const activeMobs = this.list.filter((e) => e.kind !== "villager").length;
    if (activeMobs > 16) return;
    const ang = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 16;
    const x = px + Math.cos(ang) * dist;
    const z = pz + Math.sin(ang) * dist;
    const sx = Math.floor(x);
    const sz = Math.floor(z);
    if (!this.world.getChunk(Math.floor(sx / 16), Math.floor(sz / 16))) return;
    const sy = this.world.surfaceY(sx, sz);
    const biome = blendedBiome(this.world.seed, sx, sz);
    const light = this.world.getLight(sx, sy + 1, sz);
    const under = player.pos.y < 28 || sy < 28;
    const hostile = under || night || light < 7;
    const table = hostile ? (biome.mobs?.hostile || ["hollowbit"]) : (biome.mobs?.passive || ["clayback"]);
    const kind = table[(Math.random() * table.length) | 0];
    const y = KINDS[kind].fly ? sy + 3 + Math.random() * 4 : sy + 1.1;
    if (isSolid(this.world.getBlock(sx, Math.floor(y), sz))) return;
    this.spawn(kind, x, y, z);
  }

  update(dt, player, onPlayerHit) {
    for (const e of this.list) {
      e.hurt = Math.max(0, e.hurt - dt);
      e.cd = Math.max(0, e.cd - dt);
      e.ai += dt * 0.4;
      const toP = new THREE.Vector3().subVectors(player.pos, e.pos);
      const dist = toP.length();

      if (e.def.villager) {
        e.scheduleT -= dt;
        const day = (performance.now() / 1000) % 720;
        if (dist < 4) e.state = "SOCIALIZE";
        else if (e.scheduleT <= 0) {
          e.scheduleT = 1.2 + Math.random() * 1.5;
          e.state = Math.random() < 0.45 ? "WANDER" : "WORK";
          e.ai += (Math.random() - 0.5) * 1.4;
        }
        let dest = e.home;
        if (e.state === "WANDER" || e.state === "WORK") dest = e.home.clone().add(new THREE.Vector3(Math.sin(e.ai) * 8, 0, Math.cos(e.ai) * 8));
        const wish = new THREE.Vector3().subVectors(dest, e.pos).setY(0);
        if (wish.lengthSq() > 1) wish.normalize();
        e.vel.x += (wish.x * e.def.speed - e.vel.x) * 2.5 * dt;
        e.vel.z += (wish.z * e.def.speed - e.vel.z) * 2.5 * dt;
        e.vel.y -= 24 * dt;
        const nx = e.pos.x + e.vel.x * dt, ny = e.pos.y + e.vel.y * dt, nz = e.pos.z + e.vel.z * dt;
        if (!isSolid(this.world.getBlock(Math.floor(nx), Math.floor(e.pos.y), Math.floor(e.pos.z)))) e.pos.x = nx;
        if (!isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(ny), Math.floor(e.pos.z))) && ny > 0) e.pos.y = ny; else e.vel.y = 0;
        if (!isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y), Math.floor(nz)))) e.pos.z = nz;
      } else if (e.def.fly) {
        const wander = new THREE.Vector3(Math.sin(e.ai), Math.sin(e.ai * 1.7) * 0.3, Math.cos(e.ai * 0.8));
        if (e.def.hostile && dist < 18) wander.copy(toP).normalize();
        else if (dist < 4) wander.copy(toP).normalize().multiplyScalar(-1);
        e.vel.lerp(wander.multiplyScalar(e.def.speed), 1 - Math.pow(0.02, dt));
        e.pos.addScaledVector(e.vel, dt);
        if (isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y), Math.floor(e.pos.z)))) e.pos.y += dt * 3;
        const wingL = e.mesh.getObjectByName("wingL");
        const wingR = e.mesh.getObjectByName("wingR");
        if (wingL && wingR) { wingL.rotation.z = Math.sin(e.ai * 12) * 0.55; wingR.rotation.z = -wingL.rotation.z; }
      } else {
        let wish = new THREE.Vector3(Math.sin(e.ai), 0, Math.cos(e.ai));
        if (e.def.hostile && dist < 16) wish.copy(toP).setY(0).normalize();
        else if (!e.def.hostile && dist < 5) wish.copy(toP).setY(0).normalize().multiplyScalar(-1);
        e.vel.x += (wish.x * e.def.speed - e.vel.x) * 4 * dt;
        e.vel.z += (wish.z * e.def.speed - e.vel.z) * 4 * dt;
        e.vel.y -= 24 * dt;
        const nx = e.pos.x + e.vel.x * dt;
        const ny = e.pos.y + e.vel.y * dt;
        const nz = e.pos.z + e.vel.z * dt;
        if (!isSolid(this.world.getBlock(Math.floor(nx), Math.floor(e.pos.y), Math.floor(e.pos.z)))) e.pos.x = nx;
        if (!isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(ny), Math.floor(e.pos.z))) && ny > 0) e.pos.y = ny;
        else {
          if (e.vel.y < 0) e.vel.y = 0;
          if (isSolid(this.world.getBlock(Math.floor(e.pos.x + wish.x), Math.floor(e.pos.y), Math.floor(e.pos.z + wish.z)))) e.vel.y = 6.5;
        }
        if (!isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y), Math.floor(nz)))) e.pos.z = nz;
        const legSwing = Math.sin(e.ai * 9) * Math.min(0.6, Math.hypot(e.vel.x, e.vel.z) * 0.22);
        let k = 0;
        e.mesh.traverse((o) => { if (o.name === "leg") { o.rotation.x = (k++ % 2 ? -1 : 1) * legSwing; } });
      }

      e.mesh.position.copy(e.pos);
      e.mesh.rotation.y = Math.atan2(e.vel.x, e.vel.z);
      e.mesh.position.y += e.def.fly ? Math.sin(e.ai * 3) * 0.08 : 0;
      tintObject(e.mesh, e.hurt, e.def.color);

      if (e.def.hostile && dist < 1.35 && e.cd <= 0) { e.cd = 1.1; onPlayerHit(e.def.dmg, e.kind); }
    }

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.vel.y -= 18 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (isSolid(this.world.getBlock(Math.floor(d.pos.x), Math.floor(d.pos.y - 0.15), Math.floor(d.pos.z)))) { d.vel.y = 0; d.vel.x *= 0.6; d.vel.z *= 0.6; d.pos.y = Math.floor(d.pos.y) + 0.22; }
      d.mesh.rotation.y += dt * 2;
      if (d.pos.distanceTo(player.pos) < 1.5 && d.age > 0.4) {
        this.group.remove(d.mesh); disposeObject(d.mesh); this.drops.splice(i, 1); player._pickup = player._pickup || []; player._pickup.push({ id: d.id, n: d.n });
      } else if (d.age > 90) { this.group.remove(d.mesh); disposeObject(d.mesh); this.drops.splice(i, 1); }
    }
  }

  serialize() { return this.list.map((e) => ({ kind: e.kind, x: e.pos.x, y: e.pos.y, z: e.pos.z, hp: e.hp })); }
}
