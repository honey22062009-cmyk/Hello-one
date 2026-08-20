import * as THREE from "three";
import { isSolid } from "./blocks.js";
import { blendedBiome } from "./generation.js";

const KINDS = {
  gleamoth: { name: "Gleamoth", hp: 6, speed: 2.7, hostile: false, fly: true, dmg: 0, drop: [33, 1], color: 0x7ef0d0, accent: 0xe8fff7, scale: [0.45, 0.2, 0.55] },
  clayback: { name: "Clayback", hp: 10, speed: 1.6, hostile: false, fly: false, dmg: 0, drop: [6, 2], color: 0xc45a32, accent: 0x7c3c24, scale: [0.9, 0.55, 0.7] },
  hollowbit: { name: "Hollowbit", hp: 12, speed: 3.2, hostile: true, fly: false, dmg: 3, drop: [34, 1], color: 0x3a322c, accent: 0xd8c38a, scale: [0.7, 0.45, 1.1] },
  nightwisp: { name: "Nightwisp", hp: 8, speed: 2.9, hostile: true, fly: true, dmg: 2, drop: [33, 2], color: 0x8a4cff, accent: 0xdac8ff, scale: [0.35, 0.35, 0.35] },
  villager: { name: "Settler", hp: 20, speed: 1.35, hostile: false, fly: false, dmg: 0, drop: [30, 1], color: 0x8b6b4a, accent: 0xd0aa72, scale: [0.55, 1.15, 0.35], villager: true },
  mossling: { name: "Mossling", hp: 8, speed: 2.3, hostile: false, fly: false, dmg: 0, drop: [65, 1], color: 0x6ab04c, accent: 0x2f6b3a, scale: [0.4, 0.3, 0.45] },
  emberling: { name: "Emberling", hp: 10, speed: 2.6, hostile: true, fly: false, dmg: 2, drop: [18, 1], color: 0xd8442a, accent: 0xffb040, scale: [0.45, 0.4, 0.45] },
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
      this.makePart(g, new THREE.BoxGeometry(0.42, 0.42, 0.42), 0xc48c6a, 0, 1.28, 0, "head");
      this.makePart(g, new THREE.BoxGeometry(0.54, 0.62, 0.34), def.color, 0, 0.78, 0, "body");
      this.makePart(g, new THREE.BoxGeometry(0.16, 0.5, 0.16), 0xc48c6a, -0.35, 0.8, 0, "armL");
      this.makePart(g, new THREE.BoxGeometry(0.16, 0.5, 0.16), 0xc48c6a, 0.35, 0.8, 0, "armR");
      this.makePart(g, new THREE.BoxGeometry(0.18, 0.55, 0.18), 0x433329, -0.15, 0.26, 0, "leg");
      this.makePart(g, new THREE.BoxGeometry(0.18, 0.55, 0.18), 0x433329, 0.15, 0.26, 0, "leg");
      this.makePart(g, new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x16110e, -0.09, 1.32, -0.22, "eye");
      this.makePart(g, new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x16110e, 0.09, 1.32, -0.22, "eye");
      // profession hat
      const hat = this.makePart(g, new THREE.BoxGeometry(0.46, 0.14, 0.46), 0x2f6b3a, 0, 1.56, 0, "hat");
      hat.userData.baseColor = 0x2f6b3a;
    } else if (kind === "gleamoth") {
      this.makePart(g, new THREE.BoxGeometry(0.28, 0.18, 0.46), def.color, 0, 0.05, 0, "body", 0.3);
      this.makePart(g, new THREE.BoxGeometry(0.52, 0.04, 0.34), def.accent, -0.34, 0.08, 0, "wingL", 0.4);
      this.makePart(g, new THREE.BoxGeometry(0.52, 0.04, 0.34), def.accent, 0.34, 0.08, 0, "wingR", 0.4);
      this.makePart(g, new THREE.BoxGeometry(0.16, 0.12, 0.12), 0x1d5954, 0, 0.08, -0.28, "head", 0.25);
    } else if (kind === "nightwisp") {
      this.makePart(g, new THREE.BoxGeometry(0.42, 0.42, 0.42), def.color, 0, 0.22, 0, "core", 0.7);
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
    } else if (kind === "mossling") {
      this.makePart(g, new THREE.BoxGeometry(0.3, 0.24, 0.4), def.color, 0, 0.24, 0, "body");
      this.makePart(g, new THREE.BoxGeometry(0.22, 0.16, 0.2), 0x3f8f4a, 0, 0.34, -0.26, "head");
      this.makePart(g, new THREE.BoxGeometry(0.08, 0.06, 0.05), 0x16110e, -0.06, 0.37, -0.36, "eye");
      this.makePart(g, new THREE.BoxGeometry(0.08, 0.06, 0.05), 0x16110e, 0.06, 0.37, -0.36, "eye");
      for (const x of [-0.1, 0.1]) for (const z of [-0.14, 0.14]) this.makePart(g, new THREE.BoxGeometry(0.08, 0.12, 0.08), 0x2c5a34, x, 0.06, z, "leg");
    } else if (kind === "emberling") {
      this.makePart(g, new THREE.BoxGeometry(0.34, 0.3, 0.34), def.color, 0, 0.26, 0, "body", 0.25);
      this.makePart(g, new THREE.BoxGeometry(0.24, 0.2, 0.24), 0x7c1c10, 0, 0.4, -0.2, "head", 0.35);
      this.makePart(g, new THREE.BoxGeometry(0.08, 0.08, 0.06), def.accent, -0.07, 0.43, -0.32, "eyeL", 0.7);
      this.makePart(g, new THREE.BoxGeometry(0.08, 0.08, 0.06), def.accent, 0.07, 0.43, -0.32, "eyeR", 0.7);
      for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) this.makePart(g, new THREE.BoxGeometry(0.1, 0.2, 0.1), 0x5c1208, x, 0.05, z, "leg");
    } else {
      this.makePart(g, new THREE.BoxGeometry(0.9, 0.48, 0.68), def.color, 0, 0.42, 0, "body");
      this.makePart(g, new THREE.BoxGeometry(0.48, 0.38, 0.42), 0xd0804d, 0, 0.62, -0.5, "head");
      this.makePart(g, new THREE.BoxGeometry(0.7, 0.16, 0.54), def.accent, 0, 0.76, 0.08, "shell");
      this.makePart(g, new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x1a0f0a, -0.13, 0.68, -0.7, "eye");
      this.makePart(g, new THREE.BoxGeometry(0.1, 0.08, 0.06), 0x1a0f0a, 0.13, 0.68, -0.7, "eye");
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
    const prof = def.villager ? (Math.random() > 0.5 ? "farmer" : "mason") : null;
    this.list.push({
      kind, def, mesh, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(),
      hp: def.hp, hurt: 0, ai: Math.random() * Math.PI * 2,
      cd: 0, state: "IDLE", scheduleT: Math.random() * 2, idleT: 0,
      home: def.villager ? new THREE.Vector3(x, y, z) : null, profession: prof,
      fleeT: 0, bob: Math.random() * Math.PI * 2,
    });
  }

  dropItem(id, n, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), new THREE.MeshLambertMaterial({ color: 0xe8c56b }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(x + 0.5, y + 0.4, z + 0.5);
    this.group.add(mesh);
    this.drops.push({ id, n, mesh, pos: mesh.position, age: 0, vel: new THREE.Vector3((Math.random() - 0.5) * 2.4, 3.2, (Math.random() - 0.5) * 2.4) });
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
    best.vel.addScaledVector(dir, 6.5);
    best.vel.y += 3.2;
    best.fleeT = 4; // passive mobs flee after being hit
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
    this.spawnCd = 2.4;
    const night = dayT < 0.22 || dayT > 0.78;
    const px = player.pos.x;
    const pz = player.pos.z;

    this.list = this.list.filter((e) => {
      const d = Math.hypot(e.pos.x - px, e.pos.z - pz);
      if (d > 84) { this.group.remove(e.mesh); disposeObject(e.mesh); return false; }
      return true;
    });

    // villagers from deterministic village spawn points
    let villagers = this.list.filter((e) => e.kind === "villager").length;
    if (villagers < 9) {
      const ccx = Math.floor(px / 16), ccz = Math.floor(pz / 16);
      for (let dz = -2; dz <= 2 && villagers < 9; dz++) for (let dx = -2; dx <= 2 && villagers < 9; dx++) {
        const c = this.world.getChunk(ccx + dx, ccz + dz);
        if (!c || !c.entities) continue;
        for (const sp of c.entities) {
          if (villagers >= 9) break;
          const exists = this.list.some((e) => e.kind === "villager" && e.pos.distanceToSquared(new THREE.Vector3(sp.x, sp.y, sp.z)) < 9);
          if (!exists && Math.hypot(sp.x - px, sp.z - pz) < 48) { this.spawn("villager", sp.x, sp.y, sp.z); villagers++; }
        }
      }
    }

    const active = this.list.filter((e) => e.kind !== "villager");
    const passives = active.filter((e) => !e.def.hostile).length;
    const hostiles = active.filter((e) => e.def.hostile).length;
    if (passives >= 11 && hostiles >= 9) return;

    const ang = Math.random() * Math.PI * 2;
    const dist = 15 + Math.random() * 17;
    const x = px + Math.cos(ang) * dist;
    const z = pz + Math.sin(ang) * dist;
    const sx = Math.floor(x);
    const sz = Math.floor(z);
    if (!this.world.getChunk(Math.floor(sx / 16), Math.floor(sz / 16))) return;
    const sy = this.world.surfaceY(sx, sz);
    const biome = blendedBiome(this.world.seed, sx, sz);
    const light = this.world.getLight(sx, sy + 1, sz);
    const under = player.pos.y < 26 || sy < 26;

    let kind;
    if (under) {
      if (hostiles >= 9) return;
      kind = biome.mobs?.hostile?.[0] === "hollowbit" && Math.random() < 0.5 ? "hollowbit" : (Math.random() < 0.3 ? "emberling" : (biome.mobs?.hostile || ["hollowbit"])[0]);
    } else if (night || light < 6) {
      if (hostiles >= 9) return;
      const table = biome.mobs?.hostile || ["hollowbit"];
      kind = table[(Math.random() * table.length) | 0];
      if (Math.random() < 0.16) kind = "gleamoth"; // dusk moths join the night
    } else {
      if (passives >= 11) return;
      if (biome.key === "swamp" && Math.random() < 0.45) kind = "mossling";
      else kind = (biome.mobs?.passive || ["clayback"])[(Math.random() * (biome.mobs?.passive || ["clayback"]).length) | 0];
      if (dayT > 0.62 && dayT < 0.78 && Math.random() < 0.4) kind = "gleamoth";
    }
    if (!kind || !KINDS[kind]) return;
    const def = KINDS[kind];
    const y = def.fly ? sy + 3 + Math.random() * 4 : sy + 1.1;
    if (isSolid(this.world.getBlock(sx, Math.floor(y), sz))) return;
    this.spawn(kind, x, y, z);
  }

  update(dt, player, onPlayerHit) {
    const px = player.pos.x, pz = player.pos.z;

    for (const e of this.list) {
      e.hurt = Math.max(0, e.hurt - dt);
      e.cd = Math.max(0, e.cd - dt);
      e.fleeT = Math.max(0, e.fleeT - dt);
      e.bob += dt * (e.def.fly ? 6 : 2);

      const toP = new THREE.Vector3().subVectors(player.pos, e.pos);
      const dist = toP.length();
      const dist2d = Math.hypot(toP.x, toP.z);

      // ---- state selection ----
      if (e.def.villager) {
        e.scheduleT -= dt;
        if (dist < 4) e.state = "SOCIALIZE";
        else if (e.scheduleT <= 0) {
          e.scheduleT = 1.4 + Math.random() * 1.6;
          e.state = Math.random() < 0.45 ? "WANDER" : "WORK";
          e.ai += (Math.random() - 0.5) * 1.6;
        }
      } else if (e.def.fly) {
        if (e.def.hostile && dist < 20 && dist2d < 18) e.state = "CHASE";
        else if (e.def.hostile && dist > 30) e.state = "IDLE";
        else if (!e.def.hostile && dist < 4) e.state = "FLEE";
        else if (e.idleT <= 0) {
          e.idleT = 1 + Math.random() * 2;
          e.state = Math.random() < 0.75 ? "WANDER" : "IDLE";
          e.ai += (Math.random() - 0.5) * 2.2;
        }
      } else if (e.def.hostile) {
        if (dist < 15 && e.fleeT === 0) e.state = "CHASE";
        else if (dist > 26) e.state = "IDLE";
        else if (e.idleT <= 0 && e.state !== "CHASE") {
          e.idleT = 1 + Math.random() * 2;
          e.state = Math.random() < 0.6 ? "WANDER" : "IDLE";
          e.ai += (Math.random() - 0.5) * 1.8;
        }
      } else {
        if (e.fleeT > 0 || dist < 4.5) e.state = "FLEE";
        else if (e.idleT <= 0) {
          e.idleT = 0.8 + Math.random() * 2.4;
          e.state = Math.random() < 0.6 ? "WANDER" : "IDLE";
          e.ai += (Math.random() - 0.5) * 2;
        }
      }
      e.idleT -= dt;

      // ---- wish direction ----
      let wish = new THREE.Vector3();
      if (e.state === "CHASE") {
        wish.copy(toP).setY(0);
        if (wish.lengthSq() > 1) wish.normalize();
      } else if (e.state === "FLEE") {
        wish.copy(toP).setY(0).normalize().multiplyScalar(-1);
      } else if (e.state === "WANDER" || e.state === "WORK") {
        let dest = e.home ? e.home.clone().add(new THREE.Vector3(Math.sin(e.ai) * 8, 0, Math.cos(e.ai) * 8)) : e.pos.clone().add(new THREE.Vector3(Math.sin(e.ai) * 6, 0, Math.cos(e.ai) * 6));
        if (e.state === "WORK") dest = e.home ? e.home : dest;
        wish.subVectors(dest, e.pos).setY(0);
        if (wish.lengthSq() > 1) wish.normalize();
      } else if (e.state === "SOCIALIZE") {
        wish.copy(toP).setY(0);
        if (wish.lengthSq() > 1) wish.normalize();
        if (dist < 1.6) wish.multiplyScalar(-1);
      }

      // wall avoidance: probe ahead, steer if blocked
      const ahead = e.pos.clone().addScaledVector(wish, 0.7);
      if (wish.lengthSq() > 0.1) {
        const bx = Math.floor(ahead.x), by = Math.floor(e.pos.y + (e.def.fly ? 0 : 0.4)), bz = Math.floor(ahead.z);
        if (isSolid(this.world.getBlock(bx, by, bz)) || isSolid(this.world.getBlock(bx, by + 1, bz))) {
          const s = Math.sign(Math.sin(e.ai * 2.7 + e.bob));
          wish.set(s * wish.z, 0, -s * wish.x);
          if (isSolid(this.world.getBlock(Math.floor(e.pos.x + wish.x), by, Math.floor(e.pos.z + wish.z)))) wish.multiplyScalar(-1);
        }
      }

      // ---- movement ----
      if (e.def.fly) {
        let target = wish.clone();
        if (target.lengthSq() < 0.01) target.set(Math.sin(e.ai * 0.7), Math.sin(e.ai * 1.7) * 0.3, Math.cos(e.ai * 0.6));
        target.normalize().multiplyScalar(e.def.speed);
        target.y += Math.sin(e.bob * 1.4) * 0.5;
        e.vel.lerp(target, 1 - Math.pow(0.02, dt));
        e.pos.addScaledVector(e.vel, dt);
        if (e.pos.y < 2) e.pos.y = 2;
        if (isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y), Math.floor(e.pos.z)))) e.pos.y += dt * 4;
        const wingL = e.mesh.getObjectByName("wingL");
        const wingR = e.mesh.getObjectByName("wingR");
        if (wingL && wingR) { const fl = Math.sin(e.bob * 2.4) * 0.6; wingL.rotation.z = fl; wingR.rotation.z = -fl; }
      } else {
        const spd = e.state === "CHASE" ? e.def.speed * 1.12 : e.def.speed;
        e.vel.x += (wish.x * spd - e.vel.x) * Math.min(1, 4.2 * dt);
        e.vel.z += (wish.z * spd - e.vel.z) * Math.min(1, 4.2 * dt);
        e.vel.y -= 26 * dt;
        if (e.vel.y < -30) e.vel.y = -30;

        const nx = e.pos.x + e.vel.x * dt;
        const ny = e.pos.y + e.vel.y * dt;
        const nz = e.pos.z + e.vel.z * dt;

        if (!isSolid(this.world.getBlock(Math.floor(nx), Math.floor(e.pos.y + 0.1), Math.floor(e.pos.z)))) e.pos.x = nx;
        else e.vel.x = 0;
        if (ny > 0) {
          const foot = Math.floor(ny);
          const head = Math.floor(ny + (e.def.scale?.[1] || 0.5));
          if (!isSolid(this.world.getBlock(Math.floor(e.pos.x), foot, Math.floor(e.pos.z))) && !isSolid(this.world.getBlock(Math.floor(e.pos.x), head, Math.floor(e.pos.z)))) e.pos.y = ny;
          else {
            if (e.vel.y < 0) {
              e.pos.y = foot + 0.001;
              e.vel.y = 0;
              // jump over small obstacles while chasing
              const jx = Math.floor(e.pos.x + wish.x * 0.55);
              const jz = Math.floor(e.pos.z + wish.z * 0.55);
              if ((e.state === "CHASE" || e.state === "WANDER") && isSolid(this.world.getBlock(jx, foot, jz))) e.vel.y = 7.4;
            } else e.vel.y = 0;
          }
        } else e.vel.y = 0;

        if (!isSolid(this.world.getBlock(Math.floor(e.pos.x), Math.floor(e.pos.y + 0.1), Math.floor(nz)))) e.pos.z = nz;
        else e.vel.z = 0;

        // leg swing
        const legSwing = Math.sin(e.bob * 3.4) * Math.min(0.65, Math.hypot(e.vel.x, e.vel.z) * 0.2);
        let k = 0;
        e.mesh.traverse((o) => { if (o.name === "leg") { o.rotation.x = (k++ % 2 ? -1 : 1) * legSwing; } });
      }

      // ---- separation ----
      for (const other of this.list) {
        if (other === e) continue;
        const d2 = e.pos.distanceToSquared(other.pos);
        if (d2 > 2.6) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (0.5 - d) * 0.6;
        e.pos.x += (e.pos.x - other.pos.x) / d * push * dt * 8;
        e.pos.z += (e.pos.z - other.pos.z) / d * push * dt * 8;
      }

      e.mesh.position.copy(e.pos);
      if (e.def.fly) e.mesh.position.y += Math.sin(e.bob) * 0.09;
      e.mesh.rotation.y = Math.atan2(e.vel.x, e.vel.z);
      tintObject(e.mesh, e.hurt, e.def.color);

      // attack player
      if (e.def.hostile && dist < 1.4 && e.cd <= 0 && Math.abs(player.pos.y - e.pos.y) < 2.2) {
        e.cd = 1.15;
        onPlayerHit(e.def.dmg, e.kind);
      }
    }

    // ---- item drops ----
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.vel.y -= 18 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (isSolid(this.world.getBlock(Math.floor(d.pos.x), Math.floor(d.pos.y - 0.18), Math.floor(d.pos.z)))) {
        d.vel.y = 0;
        d.vel.x *= 0.6;
        d.vel.z *= 0.6;
        d.pos.y = Math.floor(d.pos.y) + 0.24;
      }
      d.mesh.rotation.y += dt * 2.2;
      d.mesh.position.y = d.pos.y + Math.sin(d.age * 2.6) * 0.04;
      const reach = d.age > 0.4 ? 1.7 : 0.6;
      if (d.pos.distanceTo(player.pos) < reach && d.age > 0.4) {
        this.group.remove(d.mesh);
        disposeObject(d.mesh);
        this.drops.splice(i, 1);
        player._pickup = player._pickup || [];
        player._pickup.push({ id: d.id, n: d.n });
      } else if (d.age > 90) {
        this.group.remove(d.mesh);
        disposeObject(d.mesh);
        this.drops.splice(i, 1);
      }
    }
  }

  serialize() {
    return this.list.map((e) => ({ kind: e.kind, x: e.pos.x, y: e.pos.y, z: e.pos.z, hp: e.hp }));
  }
}
