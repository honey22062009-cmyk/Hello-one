import { ITEMS, RECIPES, SMELTS } from "./blocks.js";

export const HOTBAR = 9;
export const STORAGE = 27;

export function stack(id, n = 1, extra = {}) {
  const def = ITEMS[id];
  const s = { id, n, ...extra };
  if (def && def.maxDur) {
    s.dur = extra.dur != null ? extra.dur : def.maxDur;
    s.maxDur = def.maxDur;
  }
  return s;
}

export class Inventory {
  constructor() {
    this.size = HOTBAR + STORAGE; // 36: 0-8 hotbar, 9-35 storage
    this.slots = new Array(this.size).fill(null);
    this.hot = 0;
    this.armor = [null, null, null, null]; // helmet, chest, legs, boots (visual for now)
    this.kilns = new Map();
  }

  selected() {
    return this.slots[this.hot];
  }

  add(id, n = 1, extra = {}) {
    const def = ITEMS[id];
    if (!def) return n;
    const max = def.stack || 1;
    if (max === 1) {
      for (let i = 0; i < this.size && n > 0; i++) {
        if (!this.slots[i]) {
          this.slots[i] = stack(id, 1, extra);
          n--;
        }
      }
      return n;
    }
    for (let i = 0; i < this.size && n > 0; i++) {
      const s = this.slots[i];
      if (s && s.id === id && s.n < max) {
        const take = Math.min(max - s.n, n);
        s.n += take;
        n -= take;
      }
    }
    for (let i = 0; i < this.size && n > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(max, n);
        this.slots[i] = stack(id, take, extra);
        n -= take;
      }
    }
    return n;
  }

  count(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.n;
    return n;
  }

  remove(id, n) {
    if (this.count(id) < n) return false;
    let left = n;
    for (let i = 0; i < this.size && left > 0; i++) {
      const s = this.slots[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(s.n, left);
      s.n -= take;
      left -= take;
      if (s.n <= 0) this.slots[i] = null;
    }
    return true;
  }

  consumeSelected() {
    const s = this.slots[this.hot];
    if (!s) return;
    s.n--;
    if (s.n <= 0) this.slots[this.hot] = null;
  }

  wearSelected(amount = 1) {
    const s = this.slots[this.hot];
    if (!s || s.dur == null) return;
    s.dur -= amount;
    if (s.dur <= 0) this.slots[this.hot] = null;
  }

  canCraft(recipe) {
    return recipe.in.every((need) => this.count(need.id) >= need.n);
  }

  craft(recipe) {
    if (!this.canCraft(recipe)) return false;
    for (const need of recipe.in) this.remove(need.id, need.n);
    this.add(recipe.out.id, recipe.out.n);
    return true;
  }

  dropSlot(i) {
    const s = this.slots[i];
    this.slots[i] = null;
    return s;
  }

  swap(a, b) {
    const t = this.slots[a];
    this.slots[a] = this.slots[b];
    this.slots[b] = t;
  }

  kilnKey(x, y, z) {
    return x + "," + y + "," + z;
  }

  getKiln(x, y, z) {
    const k = this.kilnKey(x, y, z);
    if (!this.kilns.has(k)) this.kilns.set(k, { in: null, fuel: null, out: null, t: 0, need: 0, lit: false });
    return this.kilns.get(k);
  }

  tickKilns(dt) {
    for (const kiln of this.kilns.values()) {
      const fuelDef = kiln.fuel ? ITEMS[kiln.fuel.id] : null;
      const smelt = kiln.in ? SMELTS[kiln.in.id] : null;
      if (!smelt) {
        kiln.t = 0;
        kiln.lit = false;
        continue;
      }
      if (!kiln.fuel || !fuelDef || !fuelDef.fuel) {
        kiln.lit = false;
        continue;
      }
      if (kiln.out && kiln.out.id !== smelt.out && kiln.out.n > 0) continue;
      kiln.lit = true;
      kiln.need = smelt.time;
      kiln.t += dt;
      if (kiln.t >= smelt.time) {
        kiln.t = 0;
        kiln.in.n--;
        if (kiln.in.n <= 0) kiln.in = null;
        kiln.fuel.n--;
        if (kiln.fuel.n <= 0) kiln.fuel = null;
        if (!kiln.out) kiln.out = { id: smelt.out, n: 1 };
        else kiln.out.n++;
      }
    }
  }

  serialize() {
    return {
      slots: this.slots,
      hot: this.hot,
      armor: this.armor,
      kilns: [...this.kilns.entries()],
    };
  }

  load(data) {
    if (!data) return;
    // v2 saves have 32 slots; upgrade to 36 (hotbar 0-8)
    let slots = data.slots || this.slots;
    if (slots.length !== this.size) {
      const nslots = new Array(this.size).fill(null);
      for (let i = 0; i < Math.min(slots.length, this.size); i++) nslots[i] = slots[i];
      // shift old hotbar(0-7) into new hotbar(0-7), storage 8-31 -> 9-32
      for (let i = 8; i < slots.length; i++) nslots[i + 1] = slots[i];
      slots = nslots;
    }
    this.slots = slots;
    this.hot = data.hot || 0;
    this.armor = data.armor || [null, null, null, null];
    this.kilns = new Map(data.kilns || []);
  }
}

export { RECIPES };
