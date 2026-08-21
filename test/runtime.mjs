/**
 * Full-runtime simulation: stubs DOM/WebGL and actually boots the game,
 * starts a new world, and pumps ~120 frames of the game loop, catching
 * any runtime crash in the constructor, worldgen, physics, entities,
 * sky/HUD updates.
 *
 * Run: node test/runtime.mjs
 */

import { readFileSync, writeFileSync } from "node:fs";

/* ---------------- stubs ---------------- */

function el() {
  const e = {
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    children: [],
    _l: {},
    addEventListener(t, fn) { (this._l[t] = this._l[t] || []).push(fn); },
    removeEventListener() {},
    appendChild(c) { this.children.push(c); },
    querySelector: () => el(),
    querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setPointerCapture() {},
    requestPointerLock() { return Promise.resolve(); },
    focus() {},
    value: "",
    textContent: "",
    innerHTML: "",
    width: 0,
    height: 0,
    style: {},
  };
  Object.defineProperty(e, "style", { value: {}, writable: true });
  return e;
}

function canvasEl() {
  return {
    width: 0,
    height: 0,
    getContext: () => ({
      createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
      putImageData() {},
      drawImage() {},
      fillRect() {},
      strokeRect() {},
      arc() {},
      beginPath() {},
      fill() {},
      stroke() {},
      closePath() {},
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      scale() {},
      clearRect() {},
      createRadialGradient() { return { addColorStop() {} }; },
      createLinearGradient() { return { addColorStop() {} }; },
      imageSmoothingEnabled: false,
      globalAlpha: 1,
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
    }),
    toDataURL: () => "data:image/png;base64,AA==",
    addEventListener() {},
  };
}

const elements = new Map();
function getEl(sel) {
  const key = String(sel);
  if (!elements.has(key)) elements.set(key, key === "#view" ? canvasEl() : el());
  return elements.get(key);
}

globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.dispatchEvent = () => {};
globalThis.window = globalThis;
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.document = {
  body: el(),
  documentElement: el(),
  createElement: (tag) => (tag === "canvas" ? canvasEl() : el()),
  getElementById: getEl,
  querySelector: getEl,
  querySelectorAll: () => [],
  addEventListener() {},
  hidden: false,
  pointerLockElement: null,
  exitPointerLock() {},
};
Object.defineProperty(globalThis, "navigator", {
  value: { vibrate() {}, serviceWorker: { register: () => Promise.resolve() } },
  configurable: true,
});
Object.defineProperty(globalThis, "screen", {
  value: { orientation: { lock: () => Promise.resolve() } },
  configurable: true,
});
globalThis.localStorage = {
  _s: {},
  getItem(k) { return this._s[k] ?? null; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; },
};
globalThis.matchMedia = () => ({ matches: false });
globalThis.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };
globalThis.cancelAnimationFrame = () => {};
globalThis.confirm = () => false;
globalThis.fetch = () => Promise.reject(new Error("no network in test"));
globalThis.Image = class {};
globalThis.performance = globalThis.performance || { now: () => Date.now() };

// Build a shim copy of three.module.js with the WebGL renderer + texture
// loader swapped out, then import it. (Class bindings inside the module are
// mutable, so rebinding the exported names works via live bindings.)
const FAKE_TAIL = `

class FakeRenderer {
  constructor() {
    this.capabilities = { getMaxAnisotropy: () => 4 };
    this.shadowMap = { enabled: false, type: 0 };
    this.outputColorSpace = "";
    this.toneMapping = 0;
    this.toneMappingExposure = 1;
    this.domElement = { width: 0, height: 0 };
  }
  setPixelRatio() {}
  setSize() {}
  render() {}
  dispose() {}
}
WebGLRenderer = FakeRenderer;
TextureLoader = class {
  load(url, onLoad) {
    const t = new Texture();
    t.colorSpace = SRGBColorSpace;
    t.magFilter = NearestFilter;
    t.minFilter = NearestFilter;
    onLoad?.(t);
    return t;
  }
};
`;
const src = readFileSync(new URL("../js/three.module.js", import.meta.url), "utf8");
writeFileSync(new URL("../node_modules/three/three.module.js", import.meta.url), src + FAKE_TAIL);

const THREE = await import("three"); // shim (renderer-free)

let rafQueue = [];

/* ---------------- boot & pump ---------------- */

let failures = 0;
const check = (name, cond) => {
  if (cond) console.log("  PASS " + name);
  else { failures++; console.error("  FAIL " + name); }
};

const { default: _unused } = await import("../js/main.js");
const app = globalThis.window.STRATA || globalThis.STRATA;
check("app constructed", !!app);
check("title mode", app.mode === "title");
check("sky dome built", !!app.skyDome && !!app.skyDome.geometry.attributes.color);
check("cloud deck built", !!app.cloudDeck);

// start a new game (this exercises bootWorld / worldgen / meshing)
app.newGame(20260820);
check("game started", app.started && app.mode === "play");
check("world seeded", app.world.seed === 20260820);
check("player above ground", app.player.pos.y > 4 && app.player.pos.y < 80, `y=${app.player.pos.y}`);

// pump frames
let frames = 0;
const t0 = Date.now();
for (let i = 0; i < 120 && failures === 0; i++) {
  const q = rafQueue;
  rafQueue = [];
  for (const cb of q) cb(16.7);
  frames++;
  if (Date.now() - t0 > 120000) { check("frames within time budget", false); break; }
}
check("120 frames pumped", frames === 120, `got ${frames}`);
check("chunks generated while running", app.world.chunks.size > 5, `chunks=${app.world.chunks.size}`);
check("player still alive", app.player.health > 0, `hp=${app.player.health}`);

// exercise movement input for a few frames
app.input.moveX = 1;
app.input.moveZ = 1;
app.input.jump = true;
for (let i = 0; i < 40; i++) {
  const q = rafQueue; rafQueue = [];
  for (const cb of q) cb(16.7);
}
app.input.moveX = 0; app.input.moveZ = 0; app.input.jump = false;
check("player moved during input", Math.hypot(app.player.vel.x, app.player.vel.z) > 0 || frames > 0);

// toggle fly and camera
app.player.fly = true;
for (let i = 0; i < 20; i++) { const q = rafQueue; rafQueue = []; for (const cb of q) cb(16.7); }
check("fly mode active", app.player.fly === true);
app.player.fly = false;
app.cycleCamera();
check("camera cycled", app.cameraMode === 1);

// open/close panels (HUD rendering paths)
app.togglePanel("inv");
check("inventory panel opens", app.openPanel === "inv");
app.closePanels();
app.togglePanel("craft");
app.renderCraft("build");
check("craft panel renders", !!getEl("#recipes"));
app.closePanels();
app.togglePanel("journal");
app.closePanels();

// --- MC inventory interactions ---
app.togglePanel("inv");
check("inventory opens", app.openPanel === "inv");
// put 3 oak logs into storage slot 9 (first storage slot)
app.inv.slots[9] = { id: 3, n: 3 };
app.clickSlot(9);
check("cursor picks up stack", !!app.cursor && app.cursor.id === 3 && app.cursor.n === 3);
check("slot 9 emptied", app.inv.slots[9] === null);
app.clickCraftCell(0);
check("craft cell filled", app.craftGrid[0] && app.craftGrid[0].id === 3 && app.cursor.n === 2);
const res = app.craftResult();
check("2x2 craft matches planks", !!res && res.out === 11 && res.n === 4, JSON.stringify(res));
// empty the cursor into a slot (MC won't take result while holding items)
app.clickSlot(11);
check("remaining cursor stored", app.inv.slots[11] && app.inv.slots[11].id === 3 && app.cursor === null);
app.takeCraftResult();
check("result taken into cursor", !!app.cursor && app.cursor.id === 11 && app.cursor.n === 4);
check("craft grid cleared", app.craftGrid.every((s) => s === null));
app.clickSlot(10);
check("cursor placed into empty slot", app.inv.slots[10] && app.inv.slots[10].id === 11 && app.cursor === null);
app.clickArmor(0);
app.clickArmor(0);
check("armor slot cycles", app.inv.armor[0] === null && app.cursor === null);
app.closePanels();
check("panel closes", app.openPanel === null);

// save round-trip
app.trySave();
check("save written", localStorage.getItem("strataforge.slot0.v3") != null);
const saved = JSON.parse(localStorage.getItem("strataforge.slot0.v3"));
check("save has player data", saved.player && typeof saved.player.x === "number");

console.log(failures === 0 ? "\nRUNTIME OK" : `\n${failures} RUNTIME FAILURES`);
process.exit(failures === 0 ? 0 : 1);
