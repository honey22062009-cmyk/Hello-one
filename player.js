import * as THREE from "three";
import { isSolid, isFluid, BLOCKS, ITEMS } from "./blocks.js";

export class Player {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3(8, 50, 8);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.width = 0.55;
    this.height = 1.72;
    this.eye = 1.54;
    this.onGround = false;
    this.inWater = false;
    this.health = 20;
    this.maxHealth = 20;
    this.hunger = 20;
    this.maxHunger = 20;
    this.stamina = 20;
    this.hurtCooldown = 0;
    this.spawn = new THREE.Vector3(8, 50, 8);
    this.fly = false;
    this.sprinting = false;
    this.sneaking = false;
    this.reach = 5.6;
    this.mineT = 0;
    this.mineTarget = null;
    this.attackCd = 0;
    this.fallDist = 0;
    this.discovered = new Set(["canopyverd"]);
    this.awakenings = 0;
    this.autoJump = true;
    this.autoJumpCd = 0;
  }

  setLook(yaw, pitch) {
    this.yaw = yaw;
    this.pitch = Math.max(-1.54, Math.min(1.54, pitch));
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  lookDir(out = new THREE.Vector3()) {
    out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    return out;
  }

  box() {
    const w = this.width * 0.5;
    return {
      minx: this.pos.x - w,
      maxx: this.pos.x + w,
      miny: this.pos.y,
      maxy: this.pos.y + this.height,
      minz: this.pos.z - w,
      maxz: this.pos.z + w,
    };
  }

  collides(x, y, z) {
    const w = this.width * 0.5;
    const minx = Math.floor(x - w);
    const maxx = Math.floor(x + w);
    const miny = Math.floor(y);
    const maxy = Math.floor(y + this.height - 0.01);
    const minz = Math.floor(z - w);
    const maxz = Math.floor(z + w);
    for (let iy = miny; iy <= maxy; iy++) {
      for (let iz = minz; iz <= maxz; iz++) {
        for (let ix = minx; ix <= maxx; ix++) {
          if (isSolid(this.world.getBlock(ix, iy, iz))) return true;
        }
      }
    }
    return false;
  }

  feetWater() {
    const y = Math.floor(this.pos.y + 0.4);
    return isFluid(this.world.getBlock(Math.floor(this.pos.x), y, Math.floor(this.pos.z)));
  }

  move(dx, dy, dz) {
    if (!this.collides(this.pos.x + dx, this.pos.y, this.pos.z)) this.pos.x += dx;
    else this.vel.x = 0;
    if (!this.collides(this.pos.x, this.pos.y + dy, this.pos.z)) {
      this.pos.y += dy;
    } else {
      if (dy < 0) {
        this.onGround = true;
        if (this.fallDist > 4.2 && !this.inWater) {
          const dmg = Math.floor(this.fallDist - 3.2);
          if (dmg > 0) this.hurt(dmg, "fall");
        }
        this.fallDist = 0;
      }
      this.vel.y = 0;
    }
    if (!this.collides(this.pos.x, this.pos.y, this.pos.z + dz)) this.pos.z += dz;
    else this.vel.z = 0;
  }

  update(dt, input) {
    this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.autoJumpCd = Math.max(0, this.autoJumpCd - dt);

    this.inWater = this.feetWater();
    const wish = new THREE.Vector3(input.moveX, 0, input.moveZ);
    if (wish.lengthSq() > 1) wish.normalize();

    const speed = this.fly
      ? 14
      : this.inWater
        ? 2.4
        : this.sneaking
          ? 1.6
          : this.sprinting && this.stamina > 0.4
            ? 6.4
            : 4.15;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const mx = wish.x * rx + wish.z * fwdX;
    const mz = wish.x * rz + wish.z * fwdZ;

    if (this.fly) {
      this.vel.x = mx * speed;
      this.vel.z = mz * speed;
      this.vel.y = (input.jump ? 1 : 0) * speed - (input.sneak ? 1 : 0) * speed;
      this.onGround = false;
    } else {
      const accel = this.onGround ? 18 : 6;
      this.vel.x += (mx * speed - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (mz * speed - this.vel.z) * Math.min(1, accel * dt);
      if (this.inWater) {
        this.vel.y += (input.jump ? 8 : -6) * dt;
        this.vel.y *= 1 - Math.min(0.9, 4 * dt);
        this.fallDist = 0;
      } else {
        this.vel.y -= 28 * dt;
        if (this.onGround && input.jump) {
          this.vel.y = 8.4;
          this.onGround = false;
        } else if (this.shouldAutoJump(mx, mz, wish.lengthSq(), input)) {
          this.vel.y = 7.6;
          this.onGround = false;
          this.autoJumpCd = 0.28;
        }
      }
    }

    if (this.sprinting && wish.lengthSq() > 0.1 && !this.inWater) {
      this.stamina = Math.max(0, this.stamina - dt * 3.2);
      this.hunger = Math.max(0, this.hunger - dt * 0.12);
      if (this.stamina <= 0) this.sprinting = false;
    } else {
      this.stamina = Math.min(20, this.stamina + dt * 2.4);
    }

    this.onGround = false;
    const steps = Math.max(1, Math.ceil(this.vel.length() * dt / 0.2));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.move(this.vel.x * sdt, this.vel.y * sdt, this.vel.z * sdt);
    }
    if (!this.onGround && this.vel.y < 0) this.fallDist += -this.vel.y * dt;

    if (this.pos.y < -4) {
      this.hurt(8, "void");
      this.pos.copy(this.spawn);
      this.vel.set(0, 0, 0);
    }

    this.camera.position.set(this.pos.x, this.pos.y + this.eye, this.pos.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    this.hunger = Math.max(0, this.hunger - dt * 0.035);
    if (this.hunger > 16 && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + dt * 0.35);
    } else if (this.hunger <= 0) {
      this.hurt(dt * 0.6, "starve");
    }
  }


  shouldAutoJump(mx, mz, wishLenSq, input) {
    if (!this.autoJump || this.autoJumpCd > 0 || !this.onGround || this.inWater || this.sneaking || input.jump) return false;
    if (wishLenSq < 0.12) return false;
    const len = Math.hypot(mx, mz) || 1;
    const dx = (mx / len) * 0.42;
    const dz = (mz / len) * 0.42;
    // Trigger only when the feet/body would hit something, but the same space one
    // block higher is clear. This gives Minecraft-like automatic one-block climbs
    // without phasing through walls or ceilings.
    const blocked = this.collides(this.pos.x + dx, this.pos.y, this.pos.z + dz);
    if (!blocked) return false;
    return !this.collides(this.pos.x, this.pos.y + 1.02, this.pos.z) &&
      !this.collides(this.pos.x + dx, this.pos.y + 1.02, this.pos.z + dz);
  }

  hurt(amount, reason) {
    if (amount <= 0) return false;
    if (this.hurtCooldown > 0 && reason !== "starve" && reason !== "void") return false;
    this.health -= amount;
    if (reason !== "starve") this.hurtCooldown = 0.55;
    if (this.health <= 0) {
      this.health = 0;
      return "dead";
    }
    return true;
  }

  healEat(item) {
    const def = ITEMS[item.id];
    if (!def || def.kind !== "food") return false;
    this.hunger = Math.min(this.maxHunger, this.hunger + def.food);
    this.health = Math.min(this.maxHealth, this.health + (def.heal || 0));
    return true;
  }

  mineSpeed(blockId, toolItem) {
    const b = BLOCKS[blockId];
    if (!b) return 0;
    const tool = toolItem ? ITEMS[toolItem.id] : null;
    const kind = tool && tool.tool;
    let p = 1;
    if (kind && kind === b.harvest) p = tool.power;
    else if (b.needTool) p = 0.18;
    else if (kind) p = 1.05;
    return p / Math.max(0.12, b.hardness);
  }

  canHarvest(blockId, toolItem) {
    const b = BLOCKS[blockId];
    if (!b) return false;
    if (!b.needTool) return true;
    const tool = toolItem ? ITEMS[toolItem.id] : null;
    return !!(tool && tool.tool === b.harvest);
  }
}
