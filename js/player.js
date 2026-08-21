import * as THREE from "three";
import { isSolid, isFluid, BLOCKS, ITEMS } from "./blocks.js";

const STEP = 0.55;          // auto-step height
const GRAVITY = 30;
const TERMINAL = -56;
const JUMP_V = 8.6;
const WALK = 4.35;
const SPRINT = 6.9;
const SNEAK = 1.5;
const SWIM = 2.7;

export class Player {
  constructor(world, camera) {
    this.world = world;
    this.camera = camera;
    this.pos = new THREE.Vector3(8, 50, 8);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.width = 0.55;
    this.height = 1.74;
    this.eye = 1.56;
    this.onGround = false;
    this.inWater = false;
    this.submerged = false;
    this.air = 10;
    this.maxAir = 10;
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
    this.reach = 5.8;
    this.mineT = 0;
    this.mineTarget = null;
    this.attackCd = 0;
    this.fallDist = 0;
    this.discovered = new Set(["canopyverd"]);
    this.awakenings = 0;
    this.autoJump = true;
    this.autoJumpCd = 0;
    this.swimT = 0;
    this._stepY = 0;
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

  blockAt(x, y, z) {
    return this.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
  }

  feetWater() {
    const y = Math.floor(this.pos.y + 0.35);
    return isFluid(this.blockAt(this.pos.x, y, this.pos.z));
  }

  headInWater() {
    const y = Math.floor(this.pos.y + this.height - 0.25);
    return isFluid(this.blockAt(this.pos.x, y, this.pos.z));
  }

  waterLevelAt() {
    // highest water y at the player's column
    let level = -1;
    const x = Math.floor(this.pos.x);
    const z = Math.floor(this.pos.z);
    for (let y = Math.floor(this.pos.y + this.height); y >= 0; y--) {
      if (isFluid(this.blockAt(x, y, z))) { level = y + 1; break; }
    }
    return level;
  }

  /**
   * Per-axis swept movement with auto-step. `dy<0` collision means landing.
   */
  move(dx, dy, dz) {
    // horizontal + auto step
    if (dx !== 0) {
      if (!this.collides(this.pos.x + dx, this.pos.y, this.pos.z)) {
        this.pos.x += dx;
      } else if (this.onGround && !this.collides(this.pos.x, this.pos.y + STEP, this.pos.z)) {
        // try stepping up a half-block / slab-like obstacle
        if (!this.collides(this.pos.x + dx, this.pos.y + STEP, this.pos.z)) {
          this.pos.y += STEP;
          this.pos.x += dx;
          this._stepY = STEP;
        } else this.vel.x = 0;
      } else this.vel.x = 0;
    }

    // vertical
    if (dy !== 0) {
      if (!this.collides(this.pos.x, this.pos.y + dy, this.pos.z)) {
        this.pos.y += dy;
      } else {
        if (dy < 0) {
          if (!this.onGround) {
            if (this.fallDist > 4.6 && !this.inWater) {
              const dmg = Math.floor(this.fallDist - 4.2);
              if (dmg > 0) this.hurt(dmg, "fall");
            }
            this.onGround = true;
          }
          this.fallDist = 0;
        }
        this.vel.y = 0;
      }
    }

    if (dz !== 0) {
      if (!this.collides(this.pos.x, this.pos.y, this.pos.z + dz)) {
        this.pos.z += dz;
      } else if (this.onGround && !this.collides(this.pos.x, this.pos.y + STEP, this.pos.z)) {
        if (!this.collides(this.pos.x, this.pos.y + STEP, this.pos.z + dz)) {
          this.pos.y += STEP;
          this.pos.z += dz;
          this._stepY = STEP;
        } else this.vel.z = 0;
      } else this.vel.z = 0;
    }
  }

  /** Sneak: refuse to walk off a ledge while on ground. */
  _sneakEdgeSafe(mx, mz) {
    if (!this.sneaking || !this.onGround || this.inWater) return true;
    const w = this.width * 0.5 + 0.06;
    const y = this.pos.y - 0.02;
    const nx = this.pos.x + mx;
    const nz = this.pos.z + mz;
    // sample the ground footprint at the destination
    for (let iz = -1; iz <= 1; iz++) {
      for (let ix = -1; ix <= 1; ix++) {
        const gx = Math.floor(nx + ix * w);
        const gz = Math.floor(nz + iz * w);
        if (!isSolid(this.blockAt(gx, y, gz))) return false;
      }
    }
    return true;
  }

  update(dt, input) {
    this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.autoJumpCd = Math.max(0, this.autoJumpCd - dt);
    this._stepY = 0;

    const wasInWater = this.inWater;
    this.inWater = this.feetWater();
    this.submerged = this.headInWater();

    const wish = new THREE.Vector3(input.moveX, 0, input.moveZ);
    if (wish.lengthSq() > 1) wish.normalize();

    const speed = this.fly
      ? 15
      : this.submerged || this.inWater
        ? SWIM
        : this.sneaking
          ? SNEAK
          : this.sprinting && this.stamina > 0.4
            ? SPRINT
            : WALK;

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
    } else if (this.inWater || this.submerged) {
      this.swimT += dt;
      const accel = 9;
      this.vel.x += (mx * speed - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (mz * speed - this.vel.z) * Math.min(1, accel * dt);
      const deep = this.submerged ? 1 : 0.35;
      this.vel.y += (input.jump ? 11 : 0) * dt * deep;
      this.vel.y -= 4.5 * dt;
      this.vel.y *= 1 - Math.min(0.92, 3.4 * dt);
      this.vel.y = Math.max(-4.4, Math.min(4.8, this.vel.y));
      this.fallDist = 0;
      // pop out of water if swimming upward at the surface
      if (this.submerged && input.jump && this.vel.y > 1.2) {
        const surface = this.waterLevelAt();
        if (surface >= 0 && this.pos.y + this.eye > surface - 0.45 && !this.headInWater()) {
          this.vel.y = Math.max(this.vel.y, 5.2);
        }
      }
      if (this.onGround && input.jump && !this.submerged) {
        this.vel.y = Math.max(this.vel.y, JUMP_V * 0.82);
        this.onGround = false;
      }
      this.onGround = false;
    } else {
      const accel = this.onGround ? 20 : 8;
      this.vel.x += (mx * speed - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (mz * speed - this.vel.z) * Math.min(1, accel * dt);
      this.vel.y -= GRAVITY * dt;
      if (this.vel.y < TERMINAL) this.vel.y = TERMINAL;
      if (this.onGround && input.jump) {
        this.vel.y = JUMP_V;
        this.onGround = false;
        this.fallDist = 0;
      } else if (this.shouldAutoJump(mx, mz, wish.lengthSq(), input)) {
        this.vel.y = JUMP_V * 0.95;
        this.onGround = false;
        this.autoJumpCd = 0.3;
      }
    }

    if (this.sprinting && wish.lengthSq() > 0.1 && !this.inWater) {
      this.stamina = Math.max(0, this.stamina - dt * 3.0);
      this.hunger = Math.max(0, this.hunger - dt * 0.1);
      if (this.stamina <= 0) this.sprinting = false;
    } else {
      this.stamina = Math.min(20, this.stamina + dt * 2.6);
    }

    // breathing
    if (this.submerged) {
      this.air = Math.max(0, this.air - dt * 1.5);
      if (this.air <= 0) {
        this.air = 0;
        this.hurt(dt * 2.4, "drown");
      }
    } else {
      this.air = Math.min(this.maxAir, this.air + dt * 3.2);
    }

    this.onGround = false;
    if (!this._sneakEdgeSafe(this.vel.x * dt, this.vel.z * dt) && this.sneaking) {
      // block horizontal motion when sneaking would walk off an edge
      const nx = this.vel.x * dt, nz = this.vel.z * dt;
      if (!this._sneakEdgeSafe(nx, 0)) this.vel.x = 0;
      if (!this._sneakEdgeSafe(0, nz)) this.vel.z = 0;
    }
    const steps = Math.max(1, Math.ceil((this.vel.length() * dt) / 0.18));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.move(this.vel.x * sdt, this.vel.y * sdt, this.vel.z * sdt);
    }
    if (!this.onGround && this.vel.y < 0 && !this.inWater) this.fallDist += -this.vel.y * dt;
    else if (this.onGround) this.fallDist = 0;

    if (this.pos.y < -8) {
      this.hurt(8, "void");
      this.pos.copy(this.spawn);
      this.vel.set(0, 0, 0);
      this.fallDist = 0;
    }

    this.camera.position.set(this.pos.x, this.pos.y + this.eye, this.pos.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    this.hunger = Math.max(0, this.hunger - dt * 0.032);
    if (this.hunger > 16 && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + dt * 0.4);
    } else if (this.hunger <= 0) {
      this.hurt(dt * 0.6, "starve");
    }
  }

  shouldAutoJump(mx, mz, wishLenSq, input) {
    if (!this.autoJump || this.autoJumpCd > 0 || !this.onGround || this.inWater || this.sneaking || input.jump) return false;
    if (wishLenSq < 0.12) return false;
    const len = Math.hypot(mx, mz) || 1;
    const dx = (mx / len) * 0.44;
    const dz = (mz / len) * 0.44;
    const blocked = this.collides(this.pos.x + dx, this.pos.y, this.pos.z + dz);
    if (!blocked) return false;
    return !this.collides(this.pos.x, this.pos.y + 1.02, this.pos.z) &&
      !this.collides(this.pos.x + dx, this.pos.y + 1.02, this.pos.z + dz);
  }

  hurt(amount, reason) {
    if (amount <= 0) return false;
    if (this.hurtCooldown > 0 && reason !== "starve" && reason !== "void" && reason !== "drown") return false;
    this.health -= amount;
    if (reason !== "starve" && reason !== "drown") this.hurtCooldown = 0.55;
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
