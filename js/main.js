import * as THREE from "three";
import { buildAtlas, itemSprite, itemColor, atlasUVs } from "./textures.js";
import { World, CS, SEA, WORLD_H } from "./world.js";
import { Player } from "./player.js";
import { Input } from "./input.js";
import { Inventory, HOTBAR, STORAGE } from "./inventory.js";
import { EntityWorld } from "./entities.js";
import { AudioBed } from "./audio.js";
import { ITEMS, BLOCKS, RECIPES, STRATA, strataAt, tileFor } from "./blocks.js";
import { saveExists, writeSave, readSave, clearSave, snapshot } from "./save.js";
import { blendedBiome, resetWorldGenCaches } from "./generation.js";

const game = {
  time: 0.34, // 0-1 day cycle (0.25 = noon, 0.75 = midnight)
  weatherT: 0,
  raining: false,
  thunderT: 0,
  flash: 0,
  settings: { view: 5, sens: 1, graphics: "high", shadows: true, fpsCap: 60 },
};

const $ = (s) => document.querySelector(s);
const toastEl = () => $("#toast");

function toast(msg) {
  const el = toastEl();
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2200);
}

const swatchCache = new Map();
function swatchURL(id) {
  if (!swatchCache.has(id)) swatchCache.set(id, itemSprite(id, 28));
  return swatchCache.get(id);
}

/* ------------------------------------------------------------------ */
/* MC-style sprite builders (hearts, drumsticks, armor, character)     */
/* ------------------------------------------------------------------ */

function makeSprite(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d");
  draw(x, size);
  return c.toDataURL();
}

const hudSprites = (() => {
  const HEART_ROWS = [
    [0, 0], [1, 0], [4, 0], [5, 0],
    [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1],
    [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
    [1, 4], [2, 4], [3, 4], [4, 4],
    [2, 5], [3, 5],
    [3, 6],
  ];
  const heartDraw = (x, leftOn, rightOn) => {
    x.fillStyle = "#3a1a1a";
    for (const [dx, dy] of HEART_ROWS) x.fillRect(3 + dx, 1 + dy, 1, 1);
    x.fillStyle = "#e04040";
    for (const [dx, dy] of HEART_ROWS) {
      if ((dx < 3 && leftOn) || (dx >= 3 && rightOn)) x.fillRect(3 + dx, 1 + dy, 1, 1);
    }
    x.fillStyle = "#ff8080";
    for (const [dx, dy] of [[4, 1], [5, 1], [3, 2], [4, 2]]) {
      if ((dx < 3 && leftOn) || (dx >= 3 && rightOn)) x.fillRect(3 + dx, 1 + dy, 1, 1);
    }
  };
  const DRUM_MEAT = [
    [0, 1], [1, 0], [2, 0], [3, 0], [4, 0], [5, 1],
    [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
    [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
    [1, 4], [2, 4], [3, 4], [4, 4],
    [2, 5], [3, 5],
    [2, 6], [3, 6],
    [2, 7], [3, 7],
  ];
  const DRUM_HL = [[0, 1], [5, 1], [1, 2], [4, 2]];
  const DRUM_BONE = [[2, 8], [3, 8], [2, 9], [3, 9], [1, 10], [4, 10]];
  const drumDraw = (x, on, half) => {
    x.fillStyle = "#3a2a1c";
    for (const [dx, dy] of DRUM_MEAT) x.fillRect(4 + dx, 3 + dy, 1, 1);
    x.fillStyle = "#c89050";
    for (const [dx, dy] of DRUM_MEAT) {
      if (half ? dx < 3 : on) x.fillRect(4 + dx, 3 + dy, 1, 1);
    }
    x.fillStyle = "#4a3a28";
    for (const [dx, dy] of DRUM_HL) x.fillRect(4 + dx, 3 + dy, 1, 1);
    x.fillStyle = "#e8c890";
    for (const [dx, dy] of DRUM_HL) {
      if (half ? dx < 3 : on) x.fillRect(4 + dx, 3 + dy, 1, 1);
    }
    x.fillStyle = on ? "#f0f0f0" : "#4a4a4a";
    for (const [dx, dy] of DRUM_BONE) x.fillRect(4 + dx, 3 + dy, 1, 1);
  };
  const chest = (x, on) => {
    const shape = [
      [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0],
      [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1],
      [0, 2], [1, 2], [4, 2], [5, 2], [6, 2], [7, 2],
      [0, 3], [1, 3], [6, 3], [7, 3],
      [0, 4], [1, 4], [6, 4], [7, 4],
      [0, 5], [1, 5], [6, 5], [7, 5],
      [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6],
      [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7],
    ];
    x.fillStyle = on ? "#b8c8d8" : "#3a4248";
    for (const [dx, dy] of shape) x.fillRect(4 + dx, 2 + dy, 1, 1);
    x.fillStyle = on ? "#e8f0f8" : "#4a5258";
    for (const [dx, dy] of [[2, 0], [3, 0], [4, 0], [5, 0], [0, 1], [7, 1]]) x.fillRect(4 + dx, 2 + dy, 1, 1);
  };
  const mk = (fn) => makeSprite(18, fn);
  return {
    heartFull: mk((x) => heartDraw(x, true, true)),
    heartHalf: mk((x) => heartDraw(x, true, false)),
    heartEmpty: mk((x) => heartDraw(x, false, false)),
    drumFull: mk((x) => drumDraw(x, true, false)),
    drumHalf: mk((x) => drumDraw(x, false, true)),
    drumEmpty: mk((x) => drumDraw(x, false, false)),
    chestOn: mk((x) => chest(x, true)),
    chestOff: mk((x) => chest(x, false)),
  };
})();

function makeCharacter() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 56;
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = false;
  const s = 2;
  const r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a * s, b * s, w * s, h * s); };
  // head 8x8 at (12,0)
  r(12, 0, 8, 8, "#c8906a");
  r(12, 0, 8, 2, "#3a2a1a");          // hair
  r(13, 4, 2, 2, "#26221c");          // eyes
  r(17, 4, 2, 2, "#26221c");
  r(14, 7, 4, 1, "#b0784c");          // mouth
  // body 8x12 at (12,8)
  r(12, 8, 8, 12, "#3f6fbf");
  // arms 4x12 at (8,8) and (20,8)
  r(8, 8, 4, 10, "#3f6fbf");
  r(20, 8, 4, 10, "#3f6fbf");
  r(8, 18, 4, 2, "#c8906a");          // hands
  r(20, 18, 4, 2, "#c8906a");
  // legs 4x12 at (12,20) and (16,20)
  r(12, 20, 4, 10, "#4a4a9a");
  r(16, 20, 4, 10, "#4a4a9a");
  r(12, 30, 4, 2, "#5a3a22");         // shoes
  r(16, 30, 4, 2, "#5a3a22");
  return c.toDataURL();
}

/* ------------------------------------------------------------------ */

function slotHTML(s, i, sel) {
  const on = sel ? " sel" : "";
  if (!s) return `<div class="slot${on}" data-i="${i}"></div>`;
  const def = ITEMS[s.id];
  const name = def ? def.name : "?";
  const dur = s.dur != null ? `<div class="dur"><i style="width:${(100 * s.dur) / (s.maxDur || 1)}%"></i></div>` : "";
  return `<div class="slot${on}" data-i="${i}" title="${name}">
    <div class="sw" style="background-image:url('${swatchURL(s.id)}')"></div>
    <span class="n">${s.n > 1 ? s.n : ""}</span>${dur}
  </div>`;
}

class Strataforge {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: $("#view"),
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
    });
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.2 : 1.45));
    if (coarse) game.settings.view = 4;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping; // flat MC-style colors
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x78a7ff);
    this.scene.fog = new THREE.FogExp2(0x78a7ff, 0.0085);

    this.camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.08, 340);
    this.baseFov = 78;

    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6a6a5a, 0.5);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.1);
    this.sun = new THREE.DirectionalLight(0xfff6d8, 1.0);
    this.sun.position.set(40, 80, 20);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 260;
    this.sun.shadow.camera.left = -90;
    this.sun.shadow.camera.right = 90;
    this.sun.shadow.camera.top = 90;
    this.sun.shadow.camera.bottom = -90;
    this.moonLight = new THREE.DirectionalLight(0xa8b8e8, 0.16);
    this.moonLight.castShadow = false;
    this.scene.add(this.ambient, this.hemi, this.sun, this.sun.target, this.moonLight, this.moonLight.target);

    this.clock = new THREE.Clock();
    this.input = new Input(document.body);
    this.audio = new AudioBed();
    this.inv = new Inventory();
    this.fps = 60;
    this.acc = 0;
    this.frames = 0;
    this.saveTimer = 0;
    this.paused = true;
    this.mode = "title";
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.openPanel = null;
    this.kilnPos = null;
    this.rain = null;
    this.started = false;
    this.viewBob = 0;
    this.cameraMode = 0;
    this.playerModel = null;
    this.actionSwing = 0;
    this.particles = [];
    this.lastHeldId = null;
    this._shadowUpdateT = 0;
    this._wasPointerLocked = false;
    this.invTab = "surv";
    this.craftGrid = [null, null, null, null];
    this.cursor = null;
    this.charURL = makeCharacter();
    this.buildSkyDome();
    this.buildSkyObjects();
    this.buildHeldItem();
    this.applyGraphicsPreset(game.settings.graphics);

    window.addEventListener("resize", () => this.resize());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.trySave();
    });
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === $("#view");
      if (this._wasPointerLocked && !locked && this.mode === "play" && !this.openPanel && !this.paused) {
        this.togglePanel("pause");
      }
      this._wasPointerLocked = locked;
    });
  }

  /* ------------------------------------------------------------------ */
  /* Sky dome: MC gradient                                               */
  /* ------------------------------------------------------------------ */

  buildSkyDome() {
    const geo = new THREE.SphereGeometry(210, 24, 16);
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    this.skyDome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }));
    this.skyDome.renderOrder = -100;
    this.scene.add(this.skyDome);
    this._skyCols = {
      zenithDay: new THREE.Color(0x4f8fe8),
      zenithNight: new THREE.Color(0x020510),
      midDay: new THREE.Color(0x78a7ff),
      midNight: new THREE.Color(0x0a1228),
      horDay: new THREE.Color(0xcfe8ff),
      horNight: new THREE.Color(0x141f38),
      dawn: new THREE.Color(0xffb27a),
      dusk: new THREE.Color(0xff8a6a),
    };
  }

  updateSkyDome(day, night, twilight) {
    const c = this._skyCols;
    const zenith = c.zenithDay.clone().lerp(c.zenithNight, night).lerp(c.dawn, twilight * 0.22);
    const mid = c.midDay.clone().lerp(c.midNight, night).lerp(c.dusk, twilight * 0.3);
    const horizon = c.horDay.clone().lerp(c.horNight, night).lerp(c.dawn, twilight * 0.6).lerp(c.dusk, twilight * 0.45);
    if (game.raining) { zenith.multiplyScalar(0.7); mid.multiplyScalar(0.78); horizon.multiplyScalar(0.8); }
    const pos = this.skyDome.geometry.attributes.position;
    const col = this.skyDome.geometry.attributes.color;
    const arr = col.array;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 210;
      const h = Math.max(0, Math.min(1, (y + 1) * 0.5));
      const t = Math.pow(h, 0.6);
      arr[i * 3] = horizon.r + (zenith.r - horizon.r) * t;
      arr[i * 3 + 1] = horizon.g + (zenith.g - horizon.g) * t;
      arr[i * 3 + 2] = horizon.b + (zenith.b - horizon.b) * t;
    }
    col.needsUpdate = true;
    this.scene.background.copy(horizon);
    this.scene.fog.color.copy(horizon);
  }

  /* ------------------------------------------------------------------ */
  /* Sky objects                                                        */
  /* ------------------------------------------------------------------ */

  makeDiscTexture(size, inner, outer, rays = false) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.8, inner);
    g.addColorStop(1, outer);
    x.fillStyle = g;
    x.beginPath();
    x.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
    x.fill();
    if (rays) {
      x.globalAlpha = 0.16;
      x.fillStyle = outer;
      for (let i = 0; i < 8; i++) {
        x.save();
        x.translate(size / 2, size / 2);
        x.rotate((Math.PI * 2 * i) / 8);
        x.fillRect(-2.5, -size * 0.52, 5, size * 0.2);
        x.restore();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildSkyObjects() {
    const loader = new THREE.TextureLoader();
    const loadPixel = (url, fallback) => {
      const tex = loader.load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestFilter;
        t.needsUpdate = true;
      }, undefined, () => {});
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      return tex || fallback;
    };
    this.envTextures = {
      sun: loadPixel("./assets/environment/sun.png", this.makeDiscTexture(128, "#fffbe0", "#fff2a0", true)),
      moon: loadPixel("./assets/environment/moon_phases.png", this.makeDiscTexture(128, "#f0f4ff", "#a8b4d8", false)),
      cloud: loadPixel("./assets/environment/clouds.png", null),
      rain: loadPixel("./assets/environment/rain.png", null),
      snow: loadPixel("./assets/environment/snow.png", null),
      endSky: loadPixel("./assets/environment/end_sky.png", null),
    };

    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.envTextures.sun, transparent: true, depthWrite: false }));
    this.sunSprite.scale.set(26, 26, 1);
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.makeDiscTexture(256, "rgba(255,244,180,0.5)", "rgba(255,220,120,0)"),
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.sunGlow.scale.set(64, 64, 1);
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.envTextures.moon, transparent: true, depthWrite: false }));
    this.moonSprite.scale.set(22, 11, 1);
    this.scene.add(this.sunGlow, this.sunSprite, this.moonSprite);

    this.nightSky = new THREE.Mesh(
      new THREE.SphereGeometry(215, 16, 12),
      new THREE.MeshBasicMaterial({ map: this.envTextures.endSky, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false })
    );
    this.scene.add(this.nightSky);

    const starN = 460;
    const arr = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = 24 + Math.random() * 115;
      const r = 120 + Math.random() * 75;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
    }));
    this.scene.add(this.stars);

    this.buildCloudDeck();
  }

  buildCloudDeck() {
    const size = 512;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    x.clearRect(0, 0, size, size);
    const blobs = 120;
    for (let i = 0; i < blobs; i++) {
      const bx = Math.random() * size;
      const by = Math.random() * size * 0.6;
      const r = 26 + Math.random() * 56;
      const g = x.createRadialGradient(bx, by, 2, bx, by, r);
      const a = 0.16 + Math.random() * 0.2;
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.beginPath();
      x.arc(bx, by, r, 0, Math.PI * 2);
      x.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2.2);
    this.cloudTex = tex;
    this.cloudDeck = new THREE.Mesh(
      new THREE.PlaneGeometry(640, 460),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        fog: false,
      })
    );
    this.cloudDeck.position.y = 82;
    this.cloudDeck.rotation.x = -Math.PI / 2;
    this.cloudDeck.renderOrder = -50;
    this.scene.add(this.cloudDeck);
    this._cloudDrift = 0;
  }

  buildHeldItem() {
    this.held = new THREE.Group();
    this.held.visible = false;
    this.scene.add(this.held);
    this.heldAtlas = null;
  }

  /* ------------------------------------------------------------------ */
  /* Graphics presets                                                   */
  /* ------------------------------------------------------------------ */

  graphicsPresets() {
    return {
      low: { shadow: false, map: 512, dist: 46, clouds: 0.55, pixel: 1.0, fog: 1.25 },
      medium: { shadow: true, map: 768, dist: 62, clouds: 0.65, pixel: 1.1, fog: 1.1 },
      high: { shadow: true, map: 1024, dist: 80, clouds: 0.78, pixel: 1.25, fog: 1.0 },
      ultra: { shadow: true, map: 1536, dist: 100, clouds: 0.85, pixel: 1.4, fog: 0.92 },
    };
  }

  applyGraphicsPreset(name = "high") {
    const presets = this.graphicsPresets();
    const p = presets[name] || presets.high;
    game.settings.graphics = name in presets ? name : "high";
    game.settings.shadows = p.shadow;
    if (this.renderer) {
      this.renderer.shadowMap.enabled = !!p.shadow;
      const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? Math.min(1.2, p.pixel) : p.pixel));
    }
    if (this.sun?.shadow) {
      this.sun.castShadow = !!p.shadow;
      this.sun.shadow.mapSize.set(p.map, p.map);
      const c = this.sun.shadow.camera;
      c.left = -p.dist; c.right = p.dist; c.top = p.dist; c.bottom = -p.dist; c.far = p.dist * 3.2;
      c.updateProjectionMatrix();
      this.sun.shadow.needsUpdate = true;
    }
    this.fogScale = p.fog;
    if (this.cloudDeck) this.cloudDeck.material.opacity = p.clouds;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  /* ------------------------------------------------------------------ */
  /* World boot                                                         */
  /* ------------------------------------------------------------------ */

  bootWorld(seed, save) {
    const atlas = buildAtlas();
    const tex = new THREE.CanvasTexture(atlas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy?.() || 1);
    tex.needsUpdate = true;
    this.heldAtlas = tex;

    if (this.world) this.scene.remove(this.world.group);
    if (this.ents) this.scene.remove(this.ents.group);

    this.world = new World(this.scene, tex, seed);
    this.world.viewDist = game.settings.view;
    this.player = new Player(this.world, this.camera);
    this.ents = new EntityWorld(this.scene, this.world);
    this.buildPlayerModel();

    if (save) {
      game.time = save.time ?? 0.34;
      game.weatherT = save.weatherT ?? 0;
      game.raining = !!save.raining;
      if (save.settings) Object.assign(game.settings, save.settings);
      this.applyGraphicsPreset(game.settings.graphics);
      this.world.viewDist = game.settings.view;
      for (const [k, id] of save.edits || []) this.world.edits.set(k, id);
      const p = save.player;
      this.player.pos.set(p.x, p.y, p.z);
      this.player.setLook(p.yaw, p.pitch);
      this.lookYaw = p.yaw;
      this.lookPitch = p.pitch;
      this.player.health = p.health;
      this.player.hunger = p.hunger;
      this.player.stamina = p.stamina ?? 20;
      this.player.air = p.air ?? 10;
      this.player.spawn.set(p.spawn.x, p.spawn.y, p.spawn.z);
      this.player.discovered = new Set(p.discovered || ["canopyverd"]);
      this.player.awakenings = p.awakenings || 0;
      this.inv.load(save.inv);
    } else {
      this.giveStart();
      this.placeSpawn();
    }

    this.buildRain();
    this.world.stream(this.player.pos.x, this.player.pos.z);
    for (let i = 0; i < 30; i++) this.world.stream(this.player.pos.x, this.player.pos.z, 16);
    if (!save) {
      const x = Math.floor(this.player.pos.x);
      const z = Math.floor(this.player.pos.z);
      const y = this.world.surfaceY(x, z) + 1.01;
      this.player.pos.set(x + 0.5, y, z + 0.5);
      this.player.spawn.copy(this.player.pos);
    }
    this.started = true;
  }

  giveStart() {
    this.inv.add(41, 1); // wooden axe
    this.inv.add(42, 1); // wooden shovel
    this.inv.add(20, 8); // torches
    this.inv.add(31, 4); // gleamfruit
    this.inv.add(11, 16); // planks
  }

  placeSpawn() {
    let best = { x: 8, z: 8, h: SEA + 4 };
    for (let i = 0; i < 60; i++) {
      const x = ((hash(this.world.seed + i * 17) * 160) | 0) - 80;
      const z = ((hash(this.world.seed + i * 31 + 3) * 160) | 0) - 80;
      const h = this.world.heightAt(x, z);
      if (h > SEA + 2 && h < 74) {
        best = { x, z, h };
        break;
      }
    }
    this.player.pos.set(best.x + 0.5, best.h + 2, best.z + 0.5);
    this.player.spawn.copy(this.player.pos);
  }

  buildRain() {
    const n = 800;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 26;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x9bb8c8,
      size: 0.2,
      transparent: true,
      opacity: 0.7,
      map: this.envTextures?.rain || null,
      alphaTest: 0.04,
      depthWrite: false,
    });
    this.rain = new THREE.Points(geo, mat);
    this.rain.visible = false;
    this.scene.add(this.rain);
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.24,
      transparent: true,
      opacity: 0.8,
      map: this.envTextures?.snow || null,
      alphaTest: 0.04,
      depthWrite: false,
    });
    this.snow = new THREE.Points(geo.clone(), snowMat);
    this.snow.visible = false;
    this.scene.add(this.snow);
  }

  newGame(seedArg) {
    resetWorldGenCaches();
    const seed = seedArg ? (Number(seedArg) || (hashStr(seedArg) * 1e9) | 0) : (Math.random() * 1e9) | 0;
    game.time = 0.34;
    game.raining = false;
    game.thunderT = 0;
    this.inv = new Inventory();
    this.bootWorld(seed, null);
    this.enterPlay();
    toast("A new world wakes. Seed " + seed);
  }

  continueGame() {
    const save = readSave();
    if (!save) {
      this.newGame();
      return;
    }
    resetWorldGenCaches();
    this.inv = new Inventory();
    this.bootWorld(save.seed, save);
    this.enterPlay();
    toast("World restored.");
  }

  enterPlay() {
    $("#boot").style.display = "none";
    $("#title").classList.remove("show");
    this.paused = false;
    this.mode = "play";
    this.input.paused = false;
    this.input.attach($("#hud"));
    this.bindHud();
    this.renderHotbar();
    this.audio.unlock();
    this.tryFullscreen();
  }

  tryFullscreen() {
    const el = document.documentElement;
    const p1 = el.requestFullscreen?.();
    if (p1?.catch) p1.catch(() => {});
    const p2 = screen.orientation?.lock?.("landscape");
    if (p2?.catch) p2.catch(() => {});
  }

  /* ------------------------------------------------------------------ */
  /* HUD wiring                                                         */
  /* ------------------------------------------------------------------ */

  bindHud() {
    if (this._bound) return;
    this._bound = true;
    $("#btn-inv").onclick = () => { this.invTab = "surv"; this.togglePanel("inv"); };
    $("#btn-craft").onclick = () => { this.invTab = "forge"; this.togglePanel("inv"); };
    $("#btn-pause").onclick = () => this.togglePanel("pause");
    $("#btn-chat").onclick = () => toast("Chat isn't wired to a server — this world is yours alone.");
    $("#btn-camera").onclick = () => this.cycleCamera();
    const journalBtn = $("#btn-journal");
    if (journalBtn) journalBtn.onclick = () => this.togglePanel("journal");
    $("#hotbar").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot) return;
      this.inv.hot = +slot.dataset.i;
      this.renderHotbar();
    });
    const invPanel = $("#inv-panel");
    invPanel.querySelectorAll(".inv-tab").forEach((t) => {
      t.onclick = () => {
        invPanel.querySelectorAll(".inv-tab").forEach((x) => x.classList.remove("on"));
        t.classList.add("on");
        this.invTab = t.dataset.tab;
        this.renderInv();
      };
    });
    // cursor follows pointer
    invPanel.addEventListener("pointermove", (e) => {
      if (this.cursor) {
        const c = $("#cursor-item");
        c.style.left = e.clientX + "px";
        c.style.top = e.clientY + "px";
      }
    });
    invPanel.addEventListener("pointerdown", (e) => {
      if (this.cursor) {
        const c = $("#cursor-item");
        c.style.left = e.clientX + "px";
        c.style.top = e.clientY + "px";
      }
    });
    $("#inv-grid").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot || slot.dataset.i == null) return;
      this.clickSlot(+slot.dataset.i);
    });
    $("#inv-hotbar").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot || slot.dataset.i == null) return;
      this.clickSlot(+slot.dataset.i);
    });
    $("#armor-col").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot || slot.dataset.a == null) return;
      this.clickArmor(+slot.dataset.a);
    });
    $("#craft-grid").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot || slot.dataset.c == null) return;
      this.clickCraftCell(+slot.dataset.c);
    });
    const result = $("#craft-result");
    if (result) result.addEventListener("pointerdown", () => this.takeCraftResult());
    $("#btn-resume").onclick = () => this.closePanels();
    $("#btn-save").onclick = () => {
      this.trySave();
      toast("World saved.");
    };
    $("#btn-title").onclick = () => {
      this.trySave();
      location.reload();
    };
    $("#btn-wipe").onclick = () => {
      if (confirm("Erase this world permanently?")) {
        clearSave();
        location.reload();
      }
    };
    $("#rng-view").oninput = (e) => {
      game.settings.view = +e.target.value;
      this.world.viewDist = game.settings.view;
      $("#view-val").textContent = game.settings.view;
    };
    $("#rng-sens").oninput = (e) => {
      game.settings.sens = +e.target.value;
      $("#sens-val").textContent = game.settings.sens.toFixed(1);
    };
    const gfx = $("#sel-gfx");
    if (gfx) gfx.onchange = (e) => {
      this.applyGraphicsPreset(e.target.value);
      toast("Graphics: " + e.target.value);
    };
    document.querySelectorAll(".tab").forEach((t) => {
      t.onclick = () => {
        document.querySelectorAll(".tab").forEach((x) => x.classList.remove("on"));
        t.classList.add("on");
        this.renderCraft(t.dataset.tab);
      };
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") {
        if (this.openPanel) this.closePanels();
        else this.togglePanel("pause");
      }
      if (e.code === "KeyC" && this.mode === "play") { this.invTab = "forge"; this.togglePanel("inv"); }
      if (e.code === "KeyI" && this.mode === "play") { this.invTab = "surv"; this.togglePanel("inv"); }
      if (e.code === "KeyF" && this.mode === "play") {
        this.player.fly = !this.player.fly;
        toast(this.player.fly ? "Drifting on unseen currents." : "Feet on stone again.");
      }
    });
  }

  togglePanel(name) {
    if (this.openPanel === name) {
      this.closePanels();
      return;
    }
    this.closePanels();
    this.openPanel = name;
    this.paused = true;
    this.input.paused = true;
    this.audio.ui();
    if (name === "inv") {
      $("#inv-panel").classList.add("show");
      $("#inv-panel").querySelectorAll(".inv-tab").forEach((t) => t.classList.toggle("on", t.dataset.tab === this.invTab));
      this.renderInv();
    } else if (name === "pause") {
      $("#rng-view").value = game.settings.view;
      $("#view-val").textContent = game.settings.view;
      $("#rng-sens").value = game.settings.sens;
      $("#sens-val").textContent = game.settings.sens.toFixed(1);
      const gfx = $("#sel-gfx");
      if (gfx) gfx.value = game.settings.graphics || "high";
      $("#pause-panel").classList.add("show");
    } else if (name === "journal") {
      this.renderJournal();
      $("#journal-panel").classList.add("show");
    } else if (name === "kiln") {
      this.renderKiln();
      $("#kiln-panel").classList.add("show");
    }
  }

  closePanels() {
    this.openPanel = null;
    this.paused = false;
    this.input.paused = false;
    if (this.cursor) {
      // return cursor stack to inventory on close
      const c = this.cursor;
      this.cursor = null;
      this.inv.add(c.id, c.n);
      this.renderHotbar();
    }
    document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("show"));
    if (!("ontouchstart" in window)) {
      const p = $("#view").requestPointerLock?.();
      if (p?.catch) p.catch(() => {});
    }
  }

  /* ------------------------------------------------------------------ */
  /* Inventory logic (MC-style)                                         */
  /* ------------------------------------------------------------------ */

  clickSlot(i) {
    const slot = this.inv.slots[i];
    if (!this.cursor) {
      if (slot) {
        this.cursor = this.inv.dropSlot(i);
        this.audio.pickup();
      }
    } else {
      if (!slot) {
        this.inv.slots[i] = this.cursor;
        this.cursor = null;
      } else if (slot.id === this.cursor.id) {
        const def = ITEMS[slot.id];
        const max = def?.stack || 64;
        const take = Math.min(this.cursor.n, max - slot.n);
        if (take > 0) {
          slot.n += take;
          this.cursor.n -= take;
          if (this.cursor.n <= 0) this.cursor = null;
        } else if (this.cursor.n > 0) {
          // full stack: swap
          const t = this.inv.slots[i];
          this.inv.slots[i] = this.cursor;
          this.cursor = t;
        }
      } else {
        const t = this.inv.slots[i];
        this.inv.slots[i] = this.cursor;
        this.cursor = t;
      }
      this.audio.pickup();
    }
    this.renderInv();
    this.renderHotbar();
  }

  clickArmor(a) {
    const slot = this.inv.armor[a];
    if (!this.cursor) {
      if (slot) {
        this.cursor = slot;
        this.inv.armor[a] = null;
        this.audio.pickup();
      }
    } else {
      const t = this.inv.armor[a];
      this.inv.armor[a] = this.cursor;
      this.cursor = t;
      this.audio.pickup();
    }
    this.renderInv();
  }

  clickCraftCell(i) {
    if (!this.cursor) {
      if (this.craftGrid[i]) {
        this.cursor = this.craftGrid[i];
        this.craftGrid[i] = null;
        this.audio.pickup();
      }
    } else {
      if (!this.craftGrid[i]) {
        this.craftGrid[i] = { id: this.cursor.id, n: 1 };
        this.cursor.n--;
        if (this.cursor.n <= 0) this.cursor = null;
      } else if (this.craftGrid[i].id === this.cursor.id) {
        const def = ITEMS[this.craftGrid[i].id];
        const max = def?.stack || 64;
        if (this.craftGrid[i].n < max && this.cursor.n > 0) {
          this.craftGrid[i].n++;
          this.cursor.n--;
          if (this.cursor.n <= 0) this.cursor = null;
        }
      } else {
        const t = this.craftGrid[i];
        this.craftGrid[i] = { id: this.cursor.id, n: 1 };
        this.cursor = { id: t.id, n: t.n };
      }
      this.audio.pickup();
    }
    this.renderInv();
  }

  craftResult() {
    const items = this.craftGrid.filter(Boolean);
    if (items.length === 0) return null;
    const key = items.map((s) => s.id).sort((a, b) => a - b).join(",");
    for (const r of RECIPES) {
      if (r.station !== "hand") continue;
      const total = r.in.reduce((s, n) => s + n.n, 0);
      if (total !== items.length || total > 4) continue;
      const need = r.in.map((n) => n.id).sort((a, b) => a - b).join(",");
      if (need === key) return { out: r.out.id, n: r.out.n };
    }
    return null;
  }

  takeCraftResult() {
    const res = this.craftResult();
    if (!res) return;
    if (this.cursor) return; // must empty cursor first (MC behavior)
    this.cursor = { id: res.out, n: res.n };
    this.craftGrid = [null, null, null, null];
    this.audio.craft();
    this.renderInv();
  }

  renderInv() {
    const tabEls = $("#inv-panel").querySelectorAll(".inv-tab");
    tabEls.forEach((t) => t.classList.toggle("on", t.dataset.tab === this.invTab));
    const surv = $("#inv-surv");
    const forge = $("#inv-forge");
    if (surv) surv.style.display = this.invTab === "surv" ? "" : "none";
    if (forge) forge.style.display = this.invTab === "forge" ? "" : "none";
    if (this.invTab === "forge") {
      this.renderCraft("tools");
      return;
    }
    // 27 storage slots (9..35)
    const storage = [];
    for (let i = HOTBAR; i < HOTBAR + STORAGE; i++) storage.push(slotHTML(this.inv.slots[i], i, false));
    $("#inv-grid").innerHTML = storage.join("");
    // hotbar mirror (0..8)
    const hb = [];
    for (let i = 0; i < HOTBAR; i++) hb.push(slotHTML(this.inv.slots[i], i, i === this.inv.hot));
    $("#inv-hotbar").innerHTML = hb.join("");
    // armor column
    const armorNames = ["Helmet", "Chestplate", "Leggings", "Boots"];
    $("#armor-col").innerHTML = this.inv.armor
      .map((s, i) => `<div class="slot" data-a="${i}" title="${armorNames[i]}">${s ? `<div class="sw" style="background-image:url('${swatchURL(s.id)}')"></div><span class="n">${s.n > 1 ? s.n : ""}</span>` : ""}</div>`)
      .join("");
    // character
    const ch = $("#char-box");
    if (ch) ch.innerHTML = `<img src="${this.charURL}" alt="you" />`;
    // 2x2 crafting
    $("#craft-grid").innerHTML = this.craftGrid
      .map((s, i) => `<div class="slot" data-c="${i}">${s ? `<div class="sw" style="background-image:url('${swatchURL(s.id)}')"></div><span class="n">${s.n > 1 ? s.n : ""}</span>` : ""}</div>`)
      .join("");
    const res = this.craftResult();
    const resEl = $("#craft-result");
    if (resEl) {
      resEl.innerHTML = res ? `<div class="sw" style="background-image:url('${swatchURL(res.out)}')"></div><span class="n">${res.n > 1 ? res.n : ""}</span>` : "";
      resEl.classList.toggle("has", !!res);
    }
    // cursor
    const cur = $("#cursor-item");
    if (cur) {
      if (this.cursor) {
        cur.innerHTML = `<div class="sw" style="background-image:url('${swatchURL(this.cursor.id)}')"></div><span class="n">${this.cursor.n > 1 ? this.cursor.n : ""}</span>`;
        cur.style.display = "block";
      } else {
        cur.style.display = "none";
      }
    }
  }

  renderHotbar() {
    const html = this.inv.slots
      .slice(0, HOTBAR)
      .map((s, i) => slotHTML(s, i, i === this.inv.hot))
      .join("");
    $("#hotbar").innerHTML = html;
  }

  renderCraft(tab) {
    const groups = {
      tools: ["spick", "saxe", "sspad", "sedge", "gpick", "gaxe", "gspad", "gedge", "lpick", "ledge"],
      build: ["plank", "plank2", "rods", "torch", "scaffold", "bed", "brick", "kiln", "hopper", "relay", "core", "sandstone"],
      fare: ["bread"],
    };
    const ids = groups[tab] || groups.tools;
    const host = $("#forge-body");
    if (!host) return;
    host.innerHTML = ids
      .map((id) => {
        const r = RECIPES.find((x) => x.id === id);
        if (!r) return "";
        const out = ITEMS[r.out.id];
        const need = r.in.map((n) => `${n.n} ${ITEMS[n.id].name}`).join(" · ");
        const ok = this.inv.canCraft(r);
        return `<div class="recipe">
          <div class="sw" style="background-image:url('${swatchURL(r.out.id)}')"></div>
          <div><strong>${out.name}</strong> ×${r.out.n}<div class="hint">${need}</div></div>
          <button class="ui-btn" data-craft="${r.id}" ${ok ? "" : "disabled"}>${ok ? "Forge" : "Need"}</button>
        </div>`;
      })
      .join("");
    host.onclick = (e) => {
      const b = e.target.closest("[data-craft]");
      if (!b) return;
      const r = RECIPES.find((x) => x.id === b.dataset.craft);
      if (this.inv.craft(r)) {
        this.audio.craft();
        this.renderCraft(tab);
        this.renderHotbar();
        toast("Forged " + ITEMS[r.out.id].name);
      }
    };
  }

  renderJournal() {
    const y = Math.floor(this.player.pos.y);
    $("#journal-body").innerHTML = STRATA.map((s) => {
      const known = this.player.discovered.has(s.id);
      return `<div class="journal-item" style="border-color:${s.color}">
        <strong>${known ? s.name : "Unmapped layer"}</strong>
        <div>${known ? s.note : "Descend to awaken this band."}</div>
      </div>`;
    }).join("") + `<p class="hint">Depth ${y}. Signal cores awakened: ${this.player.awakenings}. Nightwisps hunt after dusk. Press F to toggle flight.</p>`;
  }

  renderKiln() {
    if (!this.kilnPos) return;
    const k = this.inv.getKiln(this.kilnPos.x, this.kilnPos.y, this.kilnPos.z);
    const cell = (s, role) =>
      `<div class="slot" data-role="${role}">${s ? `<div class="sw" style="background-image:url('${swatchURL(s.id)}')"></div><span class="n">${s.n}</span>` : ""}</div>`;
    $("#kiln-body").innerHTML = `
      <p class="hint">Feed ore or clay into the mouth, coal beneath, take what the fire returns.</p>
      <div class="row">
        <div>Ore ${cell(k.in, "in")}</div>
        <div>Fuel ${cell(k.fuel, "fuel")}</div>
        <div>Out ${cell(k.out, "out")}</div>
      </div>
      <p class="hint">${k.lit ? "Kiln breathing…" : "Cold."} ${k.need ? ((k.t / k.need) * 100) | 0 : 0}%</p>
      <p class="hint">Tap a hotbar stack, then tap Ore or Fuel. Tap Out to take.</p>
    `;
    $("#kiln-body").onclick = (e) => {
      const role = e.target.closest("[data-role]")?.dataset.role;
      if (!role) return;
      if (role === "out" && k.out) {
        this.inv.add(k.out.id, k.out.n);
        k.out = null;
      } else if (role === "in" || role === "fuel") {
        const sel = this.inv.selected();
        if (sel) {
          k[role] = { id: sel.id, n: sel.n };
          this.inv.slots[this.inv.hot] = null;
        } else if (k[role]) {
          this.inv.add(k[role].id, k[role].n);
          k[role] = null;
        }
      }
      this.renderKiln();
      this.renderHotbar();
    };
  }

  trySave() {
    if (!this.started) return;
    try {
      const n = writeSave(snapshot({ ...game, world: this.world, player: this.player, inv: this.inv, settings: game.settings }));
      $("#save-note").textContent = "Last save: " + new Date().toLocaleTimeString() + " · " + Math.round(n / 1024) + " KB";
    } catch (e) {
      toast("Could not save: storage full or blocked.");
    }
  }

  /* ------------------------------------------------------------------ */
  /* Sky / environment update                                           */
  /* ------------------------------------------------------------------ */

  smooth01(v) {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  }

  sky(dt) {
    game.time = (game.time + dt / 720) % 1; // 12 min day
    const t = game.time;
    const ang = (t - 0.25) * Math.PI * 2;
    const sunY = Math.sin(ang);
    const day = this.smooth01((sunY + 0.08) / 0.72);
    const night = 1 - day;
    const horizon = Math.max(0, 1 - Math.abs(sunY) * 5.5);
    const sunrise = horizon * (Math.cos(ang) > 0 ? 1 : 0);
    const sunset = horizon * (Math.cos(ang) < 0 ? 1 : 0);
    const twilight = Math.max(sunrise, sunset);

    this.updateSkyDome(day, night, twilight);

    const cave = this.player && this.player.pos.y < 34 ? Math.min(1, (34 - this.player.pos.y) / 22) : 0;
    const underwater = this.player?.submerged ? 1 : 0;
    const baseFog = (0.0075 + night * 0.01 + twilight * 0.005 + cave * 0.016 + underwater * 0.04) * (this.fogScale || 1);
    this.scene.fog.density = game.raining ? baseFog + 0.008 : baseFog;
    if (underwater) this.scene.fog.color.set(0x1e617a);

    this.hemi.color.set(day > 0.35 ? 0xd8ecff : 0x4a5a80);
    this.hemi.groundColor.set(cave ? 0x1a1a16 : 0x8a8a6a);
    this.hemi.intensity = Math.max(0.14, 0.28 + day * 0.42 + twilight * 0.08 - cave * 0.16);
    this.ambient.intensity = Math.max(0.05, 0.08 + day * 0.08 + twilight * 0.02 - cave * 0.05);
    this.ambient.color.set(day > 0.4 ? 0xffffff : 0x8890b0);

    const rainDim = game.raining ? 0.68 : 1;
    const sunIntensity = Math.max(0, sunY) * (1.0 + twilight * 0.15) * rainDim;
    this.sun.intensity = sunIntensity;
    this.sun.color.copy(new THREE.Color(0xfff6d8).lerp(new THREE.Color(0xff9d5a), twilight * 0.6));

    const moonY = Math.sin(ang + Math.PI);
    this.moonLight.intensity = Math.max(0, moonY) * 0.24 * (game.raining ? 0.6 : 1);
    this.moonLight.color.set(0xa8b8e8);

    const base = this.player ? this.player.pos : new THREE.Vector3();
    const sunDir = new THREE.Vector3(Math.cos(ang) * 130, Math.max(-20, sunY * 130), 55);
    this.sun.position.copy(base).add(sunDir);
    this.sun.target.position.copy(base);
    const moonDir = new THREE.Vector3(Math.cos(ang + Math.PI) * 115, Math.max(-16, moonY * 115), -48);
    this.moonLight.position.copy(base).add(moonDir);
    this.moonLight.target.position.copy(base);

    this._shadowUpdateT = (this._shadowUpdateT || 0) - dt;
    if (this._shadowUpdateT <= 0) {
      this._shadowUpdateT = game.settings.graphics === "ultra" ? 0.18 : game.settings.graphics === "low" ? 0.8 : 0.35;
      if (this.sun.shadow) {
        this.sun.shadow.needsUpdate = true;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
    }

    this.updateSkyObjects(t, day, dt, { sunY, moonY, twilight, sunrise, sunset, night });
    if (t < 0.22 || t > 0.78) this.audio.night();
    else this.audio.day();

    game.weatherT -= dt;
    if (game.weatherT <= 0) {
      game.raining = !game.raining && Math.random() < 0.38;
      game.weatherT = 70 + Math.random() * 150;
      if (game.raining) {
        toast("Rain falls.");
        game.thunderT = 6 + Math.random() * 22;
      }
    }
    if (game.raining && game.thunderT > 0) {
      game.thunderT -= dt;
      if (game.thunderT <= 0 && Math.random() < 0.9) {
        game.thunderT = 8 + Math.random() * 26;
        game.flash = 1;
        this.audio.thunder();
      }
    }
    game.flash = Math.max(0, game.flash - dt * 1.7);
    if (game.flash > 0) {
      this.hemi.intensity += game.flash * 0.9;
      this.ambient.intensity += game.flash * 0.4;
      this.sun.intensity += game.flash * 1.1;
    }

    if (this.rain) {
      const b = blendedBiome(this.world.seed, Math.floor(this.player.pos.x), Math.floor(this.player.pos.z));
      const snowy = b.key === "snow" && game.raining;
      this.rain.visible = game.raining && !snowy && !this.player.submerged;
      this.rain.position.copy(this.player.pos);
      const arr = this.rain.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * 20;
        if (arr[i + 1] < 0) arr[i + 1] = 24;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      if (this.snow) {
        this.snow.visible = snowy && !this.player.submerged;
        this.snow.position.copy(this.player.pos);
        const sa = this.snow.geometry.attributes.position.array;
        for (let i = 0; i < sa.length; i += 3) {
          sa[i] += Math.sin(game.time * 40 + i) * dt * 0.2;
          sa[i + 1] -= dt * 4.6;
          if (sa[i + 1] < 0) sa[i + 1] = 24;
        }
        this.snow.geometry.attributes.position.needsUpdate = true;
      }
    }
    const under = $("#underwater");
    if (under) under.style.opacity = this.player?.submerged ? 1 : 0;
    const air = $("#air-icons");
    if (air) {
      const n = Math.max(0, Math.ceil((this.player.air / this.player.maxAir) * 10));
      air.innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="bubble ${i < n ? "on" : ""}"></span>`).join("");
      air.style.opacity = this.player?.submerged ? 1 : 0;
    }
  }

  updateSkyObjects(t, day, dt, sky = {}) {
    if (!this.sunSprite) return;
    const a = (t - 0.25) * Math.PI * 2;
    const ma = a + Math.PI;
    const base = this.player ? this.player.pos : new THREE.Vector3();
    const sunOpacity = Math.max(0, (sky.sunY ?? Math.sin(a)) * 1.1);
    const moonOpacity = Math.max(0, (sky.moonY ?? Math.sin(ma)) * 0.95);
    const sunPos = new THREE.Vector3(base.x + Math.cos(a) * 185, base.y + Math.sin(a) * 148, base.z + 62);
    this.sunSprite.position.copy(sunPos);
    if (this.sunGlow) {
      this.sunGlow.position.copy(sunPos);
      this.sunGlow.material.opacity = sunOpacity * 0.3;
      const scale = 56 + (sky.twilight || 0) * 22;
      this.sunGlow.scale.set(scale, scale, 1);
    }
    this.moonSprite.position.set(base.x + Math.cos(ma) * 185, base.y + Math.sin(ma) * 148, base.z - 62);
    this.sunSprite.material.opacity = sunOpacity;
    this.moonSprite.material.opacity = moonOpacity;
    if (this.stars) {
      this.stars.position.copy(base);
      this.stars.material.opacity = Math.max(0, 1 - day * 1.35) * (game.raining ? 0.35 : 1);
    }
    if (this.nightSky) {
      this.nightSky.position.copy(base);
      this.nightSky.material.opacity = Math.max(0, 0.5 - day * 0.72);
    }
    if (this.cloudDeck && this.cloudTex) {
      this.cloudDeck.position.set(base.x, this.cloudDeck.position.y, base.z);
      this._cloudDrift += dt * 0.0035;
      this.cloudTex.offset.x = this._cloudDrift;
      this.cloudTex.offset.y = this._cloudDrift * 0.4;
      const c = this.cloudDeck.material.color;
      c.setRGB(0.6 + day * 0.4, 0.6 + day * 0.4, 0.66 + day * 0.34);
      if (game.raining) c.multiplyScalar(0.75);
      if (sky.twilight) c.multiplyScalar(0.94);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Particles                                                          */
  /* ------------------------------------------------------------------ */

  spawnBlockParticles(hit, blockId) {
    const color = itemColor(blockId);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshLambertMaterial({ color }));
      m.position.set(hit.x + 0.5 + (Math.random() - 0.5) * 0.7, hit.y + 0.5 + (Math.random() - 0.5) * 0.7, hit.z + 0.5 + (Math.random() - 0.5) * 0.7);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        age: 0,
        life: 0.5 + Math.random() * 0.35,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.6, 1.6 + Math.random() * 2.4, (Math.random() - 0.5) * 2.6),
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.vel.y -= 9.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      p.mesh.scale.setScalar(Math.max(0.05, 1 - p.age / p.life));
      if (p.age >= p.life) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Held item                                                          */
  /* ------------------------------------------------------------------ */

  applyTileUVs(mesh, tileIndex) {
    const g = mesh.geometry;
    const uv = g.attributes.uv;
    const a = uv.array;
    const { u, v, w, h } = atlasUVs(tileIndex);
    for (let i = 0; i < a.length; i += 2) {
      a[i] = u + a[i] * w;
      a[i + 1] = v + a[i + 1] * h;
    }
    uv.needsUpdate = true;
    return mesh;
  }

  rebuildHeldMesh(sel) {
    this.held.clear();
    this.lastHeldId = sel ? sel.id : null;
    if (!sel) return;
    const def = ITEMS[sel.id];
    // small hand
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.16),
      new THREE.MeshLambertMaterial({ color: 0xc8906a })
    );
    hand.position.set(0.16, -0.16, 0.05);
    this.held.add(hand);

    if (def?.place) {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.3, 0.3),
        new THREE.MeshLambertMaterial({ map: this.heldAtlas || null, color: 0xffffff })
      );
      cube.castShadow = true;
      this.applyTileUVs(cube, tileFor(def.place, 2));
      this.held.add(cube);
      return;
    }
    const mat = new THREE.MeshLambertMaterial({ color: itemColor(sel.id) });
    if (def?.tool) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), new THREE.MeshLambertMaterial({ color: 0x8b5a2b }));
      handle.castShadow = true;
      handle.rotation.z = -0.55;
      handle.position.set(0, -0.08, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(def.tool === "blade" ? 0.12 : 0.38, 0.12, 0.1), mat);
      head.castShadow = true;
      head.position.set(0.08, 0.24, 0);
      head.rotation.z = -0.55;
      this.held.add(handle, head);
    } else {
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), mat);
      cube.castShadow = true;
      this.held.add(cube);
    }
  }

  updateHeldItem(dt) {
    this.actionSwing = Math.max(0, this.actionSwing - dt * 3.8);
    if (!this.held || !this.player) return;
    const sel = this.inv.selected();
    if ((sel ? sel.id : null) !== this.lastHeldId) this.rebuildHeldMesh(sel);
    this.held.visible = this.cameraMode === 0 && !!sel && !this.paused;
    if (!this.held.visible) return;
    const dir = this.player.lookDir(new THREE.Vector3()).normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(-1);
    const up = new THREE.Vector3(0, 1, 0);
    const swing = Math.sin(this.actionSwing * Math.PI) * 0.36;
    this.held.position.copy(this.camera.position).addScaledVector(dir, 0.8).addScaledVector(right, 0.34 + swing * 0.26).addScaledVector(up, -0.3 - swing * 0.17);
    this.held.rotation.set(this.camera.rotation.x - 0.45 - swing, this.camera.rotation.y + 0.28, this.camera.rotation.z + 0.2, "YXZ");
  }

  /* ------------------------------------------------------------------ */
  /* Interaction                                                        */
  /* ------------------------------------------------------------------ */

  interact(hit) {
    if (!hit) return;
    const id = hit.id;
    if (id === 15) {
      this.kilnPos = { x: hit.x, y: hit.y, z: hit.z };
      this.togglePanel("kiln");
      return true;
    }
    if (id === 19) {
      this.player.spawn.set(hit.x + 0.5, hit.y + 1.1, hit.z + 0.5);
      toast("Bed bound. Dawn will find you here.");
      game.time = 0.24;
      this.player.health = Math.min(this.player.maxHealth, this.player.health + 4);
      this.player.air = this.player.maxAir;
      return true;
    }
    if (id === 17) {
      this.player.awakenings++;
      this.world.setBlock(hit.x, hit.y, hit.z, 0);
      this.spawnBlockParticles(hit, id);
      this.inv.add(17, 1);
      this.audio.craft();
      toast("A buried system answers. Signal Core taken.");
      return true;
    }
    return false;
  }

  tickMachines(dt) {
    this.inv.tickKilns(dt);
    if (this.ents && this.ents.drops.length) {
      const px = Math.floor(this.player.pos.x);
      const pz = Math.floor(this.player.pos.z);
      for (let dx = -6; dx <= 6; dx++) {
        for (let dz = -6; dz <= 6; dz++) {
          for (let dy = -3; dy <= 3; dy++) {
            const x = px + dx;
            const y = Math.floor(this.player.pos.y) + dy;
            const z = pz + dz;
            if (this.world.getBlock(x, y, z) !== 16) continue;
            for (let i = this.ents.drops.length - 1; i >= 0; i--) {
              const d = this.ents.drops[i];
              if (Math.abs(d.pos.x - x) < 1.6 && Math.abs(d.pos.z - z) < 1.6 && Math.abs(d.pos.y - y) < 2.2) {
                this.inv.add(d.id, d.n);
                this.ents.group.remove(d.mesh);
                d.mesh.geometry.dispose();
                d.mesh.material.dispose();
                this.ents.drops.splice(i, 1);
                this.audio.pickup();
                this.renderHotbar();
              }
            }
          }
        }
      }
    }
    for (const [key, kiln] of this.inv.kilns) {
      const [x, y, z] = key.split(",").map(Number);
      const powered =
        this.world.getBlock(x + 1, y, z) === 14 ||
        this.world.getBlock(x - 1, y, z) === 14 ||
        this.world.getBlock(x, y, z + 1) === 14 ||
        this.world.getBlock(x, y, z - 1) === 14 ||
        this.world.getBlock(x, y + 1, z) === 17;
      if (powered && kiln.lit) kiln.t += dt * 0.85;
    }
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    const names = ["First person", "Over shoulder", "Third person"];
    toast("Camera: " + names[this.cameraMode]);
  }

  /* ------------------------------------------------------------------ */
  /* Player model (third person)                                        */
  /* ------------------------------------------------------------------ */

  buildPlayerModel() {
    if (this.playerModel) this.scene.remove(this.playerModel);
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: 0xc8906a });
    const shirt = new THREE.MeshLambertMaterial({ color: 0x3f6fbf });
    const pants = new THREE.MeshLambertMaterial({ color: 0x4a4a9a });
    const dark = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
    const add = (name, geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.name = name;
      m.castShadow = true;
      m.receiveShadow = true;
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    add("head", new THREE.BoxGeometry(0.48, 0.48, 0.48), skin, 0, 1.48, 0);
    add("hair", new THREE.BoxGeometry(0.52, 0.16, 0.52), dark, 0, 1.73, 0);
    add("body", new THREE.BoxGeometry(0.58, 0.68, 0.32), shirt, 0, 0.92, 0);
    add("armL", new THREE.BoxGeometry(0.18, 0.64, 0.2), skin, -0.41, 0.94, 0);
    add("armR", new THREE.BoxGeometry(0.18, 0.64, 0.2), skin, 0.41, 0.94, 0);
    add("legL", new THREE.BoxGeometry(0.22, 0.7, 0.22), pants, -0.15, 0.34, 0);
    add("legR", new THREE.BoxGeometry(0.22, 0.7, 0.22), pants, 0.15, 0.34, 0);
    g.visible = false;
    this.playerModel = g;
    this.scene.add(g);
  }

  updatePlayerModel(dt) {
    if (!this.playerModel) return;
    this.playerModel.position.copy(this.player.pos);
    this.playerModel.rotation.y = this.player.yaw;
    this.playerModel.visible = this.cameraMode !== 0;
    const speed = Math.hypot(this.player.vel.x, this.player.vel.z);
    const phase = this.viewBob * 2.4;
    const swing = this.player.onGround ? Math.min(0.75, speed * 0.16) : 0.18;
    const armL = this.playerModel.getObjectByName("armL");
    const armR = this.playerModel.getObjectByName("armR");
    const legL = this.playerModel.getObjectByName("legL");
    const legR = this.playerModel.getObjectByName("legR");
    if (armL && armR && legL && legR) {
      armL.rotation.x = Math.sin(phase) * swing;
      armR.rotation.x = -Math.sin(phase) * swing;
      legL.rotation.x = -Math.sin(phase) * swing;
      legR.rotation.x = Math.sin(phase) * swing;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Camera & gameplay loop                                             */
  /* ------------------------------------------------------------------ */

  handleLook(dt) {
    const look = this.input.consumeLook();
    const s = 0.0032 * game.settings.sens;
    this.lookYaw -= look.x * s;
    this.lookPitch -= look.y * s;
    this.player.setLook(this.lookYaw, this.lookPitch);
  }

  gather(hit, dt) {
    const tool = this.inv.selected();
    const id = hit.id;
    this.actionSwing = Math.max(this.actionSwing, 0.16);
    const speed = this.player.mineSpeed(id, tool);
    const fatigue = this.player.submerged ? 0.55 : 1;
    this.player.mineT += speed * dt * 3.2 * fatigue;
    $("#minebar").style.display = "block";
    $("#minebar > i").style.width = Math.min(100, this.player.mineT * 100) + "%";
    if (Math.random() < dt * 8) this.spawnBlockParticles(hit, id);
    if (this.player.mineT >= 1) {
      const drop = this.player.canHarvest(id, tool) ? BLOCKS[id].drops : null;
      this.world.setBlock(hit.x, hit.y, hit.z, 0);
      this.spawnBlockParticles(hit, id);
      if (drop) {
        if (id === 4 && Math.random() < 0.1) this.ents.dropItem(30, 1, hit.x, hit.y, hit.z); // sticks from leaves
        else if (id === 65 && Math.random() < 0.5) this.ents.dropItem(31, 1, hit.x, hit.y, hit.z);
        else this.ents.dropItem(drop, 1, hit.x, hit.y, hit.z);
      }
      if (tool && ITEMS[tool.id]?.tool) this.inv.wearSelected(1);
      this.audio.break();
      navigator.vibrate?.(12);
      this.player.mineT = 0;
      this.player.mineTarget = null;
      $("#minebar").style.display = "none";
    }
  }

  tryPlace(hit) {
    const s = this.inv.selected();
    if (!s) return;
    const def = ITEMS[s.id];
    if (def.kind === "food") {
      if (this.player.healEat(s)) {
        this.inv.consumeSelected();
        this.actionSwing = Math.max(this.actionSwing, 0.45);
        this.audio.pickup();
        toast("The ache eases.");
        this.renderHotbar();
      }
      return;
    }
    if (!def.place || !hit) return;
    const placed = this.world.placeAgainst(hit, def.place);
    if (!placed) return;
    if (this.player.collides(this.player.pos.x, this.player.pos.y, this.player.pos.z)) {
      this.world.setBlock(placed.x, placed.y, placed.z, 0);
      return;
    }
    this.inv.consumeSelected();
    this.actionSwing = Math.max(this.actionSwing, 0.32);
    this.audio.place();
    this.renderHotbar();
    if (def.place === 17) toast("Core seated. Buried systems listen.");
  }

  updateCameraFov(dt) {
    const target = this.baseFov + (this.player.sprinting ? 7 : 0) + (this.player.submerged ? -3 : 0);
    this.camera.fov += (target - this.camera.fov) * Math.min(1, dt * 8);
    this.camera.updateProjectionMatrix();
  }

  animateCamera(dt) {
    const hspeed = Math.hypot(this.player.vel.x, this.player.vel.z);
    const walking = this.player.onGround && hspeed > 0.25;
    this.viewBob += dt * (walking ? hspeed * 2.25 : 2.2);
    const amp = walking ? Math.min(0.055, 0.012 * hspeed) : 0;
    this.updatePlayerModel(dt);
    if (this.cameraMode === 0) {
      this.camera.position.y += Math.sin(this.viewBob * 2) * amp;
      this.camera.rotation.z = Math.sin(this.viewBob) * amp * 0.9;
      return;
    }
    const dir = this.player.lookDir(new THREE.Vector3()).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
    const target = this.player.pos.clone().add(new THREE.Vector3(0, 1.25, 0));
    const distance = this.cameraMode === 1 ? 2.4 : 4.5;
    const height = this.cameraMode === 1 ? 0.55 : 1.15;
    const shoulder = this.cameraMode === 1 ? 0.62 : 0;
    const cam = target.clone().addScaledVector(dir, -distance).addScaledVector(side, shoulder);
    cam.y += height;
    const blockHit = this.world.raycast(target, cam.clone().sub(target).normalize(), target.distanceTo(cam));
    if (blockHit) cam.copy(target).addScaledVector(cam.clone().sub(target).normalize(), Math.max(0.8, blockHit.dist - 0.25));
    this.camera.position.copy(cam);
    this.camera.lookAt(target);
    this.camera.rotation.z += Math.sin(this.viewBob) * amp * 0.35;
  }

  updatePlay(dt) {
    this.input.poll();
    this.player.sprinting = !!this.input.sprintHeld;
    this.player.sneaking = !!this.input.sneak;
    if (this.input.hotbarTap >= 0) {
      this.inv.hot = this.input.hotbarTap;
      this.input.hotbarTap = -1;
      this.renderHotbar();
    }
    this.handleLook(dt);
    const wasSubmerged = this.player.submerged;
    this.player.update(dt, this.input);
    if (this.player.submerged && !wasSubmerged) this.audio.splash();
    this.updateCameraFov(dt);
    this.animateCamera(dt);

    const st = strataAt(Math.floor(this.player.pos.y));
    if (!this.player.discovered.has(st.id)) {
      this.player.discovered.add(st.id);
      toast("Layer mapped: " + st.name);
    }

    const dir = this.player.lookDir();
    const origin = this.camera.position;
    const hit = this.world.raycast(origin, dir, this.player.reach);
    if (hit) this.world.highlight(hit.x, hit.y, hit.z, true);
    else this.world.highlight(0, 0, 0, false);

    if (hit && this.input.mine) {
      const key = hit.x + "," + hit.y + "," + hit.z;
      if (this.player.mineTarget !== key) {
        this.player.mineTarget = key;
        this.player.mineT = 0;
      }
      this.gather(hit, dt);
    } else {
      this.player.mineT = 0;
      this.player.mineTarget = null;
      $("#minebar").style.display = "none";
    }

    if (this.input.placeTap) {
      this.input.placeTap = false;
      if (hit && this.interact(hit)) {
        /* opened machine */
      } else {
        this.tryPlace(hit);
      }
    }

    if (this.input.attackTap || (this.input.mine && this.player.attackCd <= 0 && !hit)) {
      this.input.attackTap = false;
      if (this.player.attackCd <= 0) {
        const tool = this.inv.selected();
        const dmg = (tool && ITEMS[tool.id]?.damage) || (tool && ITEMS[tool.id]?.tool ? 4 : 2);
        this.actionSwing = Math.max(this.actionSwing, 0.5);
        const res = this.ents.hit(this.player, dir, dmg);
        this.player.attackCd = 0.38;
        if (res) {
          if (tool && ITEMS[tool.id]?.tool) this.inv.wearSelected(1);
          if (res.killed) toast("Defeated " + res.killed + ".");
          navigator.vibrate?.(18);
        } else {
          navigator.vibrate?.(6);
        }
      }
    }

    if (this.player._pickup) {
      for (const p of this.player._pickup) {
        this.inv.add(p.id, p.n);
        this.audio.pickup();
      }
      this.player._pickup = [];
      this.renderHotbar();
    }

    this.ents.maintain(this.player, game.time, dt);
    this.ents.update(dt, this.player, (dmg, kind) => {
      const r = this.player.hurt(dmg, kind);
      this.audio.hurt();
      $("#hurt").classList.add("on");
      setTimeout(() => $("#hurt").classList.remove("on"), 180);
      navigator.vibrate?.(30);
      if (r === "dead") this.die();
    });

    this.tickMachines(dt);
    this.world.tickFluids(dt);
    this.sky(dt);
    this.updateParticles(dt);
    this.updateHeldItem(dt);
    this.world.stream(this.player.pos.x, this.player.pos.z);

    if (this.player.health <= 0) this.die();

    this.saveTimer += dt;
    if (this.saveTimer > 45) {
      this.saveTimer = 0;
      this.trySave();
    }

    this.drawHud();
  }

  die() {
    toast("You fold into the strata…");
    this.player.health = this.player.maxHealth;
    this.player.hunger = Math.max(8, this.player.hunger * 0.5);
    this.player.air = this.player.maxAir;
    this.player.pos.copy(this.player.spawn);
    this.player.vel.set(0, 0, 0);
    this.player.fallDist = 0;
    for (let i = 0; i < 4; i++) {
      const s = this.inv.slots[i];
      if (s && Math.random() < 0.4) {
        this.ents.dropItem(s.id, s.n, this.player.pos.x, this.player.pos.y, this.player.pos.z);
        this.inv.slots[i] = null;
      }
    }
    this.renderHotbar();
  }

  drawHud() {
    const s = hudSprites;
    const iconLine = (value, max, cls, full, half, empty) => {
      let out = "";
      for (let i = 0; i < max / 2; i++) {
        const v = value - i * 2;
        const src = v >= 2 ? full : v > 0 ? half : empty;
        out += `<span class="ico ${cls}" style="background-image:url('${src}')"></span>`;
      }
      return out;
    };
    $("#hp-icons").innerHTML = iconLine(this.player.health, this.player.maxHealth, "heart", s.heartFull, s.heartHalf, s.heartEmpty);
    const armorEl = $("#armor-icons");
    if (armorEl) armorEl.innerHTML = this.player.armor ? iconLine(this.player.armor, 20, "armorico", s.chestOn, s.chestOn, s.chestOff) : "";
    $("#food-icons").innerHTML = iconLine(this.player.hunger, this.player.maxHunger, "meat", s.drumFull, s.drumHalf, s.drumEmpty);
    $("#stam-i").style.width = (100 * this.player.stamina) / 20 + "%";
    const t = game.time;
    const clock = t < 0.22 || t > 0.78 ? "Night" : t < 0.5 ? "Day" : "Evening";
    const st = strataAt(Math.floor(this.player.pos.y));
    const cam = ["1st", "2nd", "3rd"][this.cameraMode];
    const mode = this.player.fly ? "· Fly" : "";
    $("#meta").textContent = `${st.name} · ${clock} · ${cam}${mode} · ${this.fps | 0} fps`;
  }

  adapt() {
    if (this.fps < 28 && this.world.viewDist > 3) {
      this.world.viewDist--;
      game.settings.view = this.world.viewDist;
    } else if (this.fps > 52 && this.world.viewDist < game.settings.view) {
      this.world.viewDist = game.settings.view;
    }
    if (this.fps < 22 && game.settings.graphics === "ultra") this.applyGraphicsPreset("high");
    else if (this.fps < 22 && game.settings.graphics === "high") this.applyGraphicsPreset("medium");
    else if (this.fps < 22 && game.settings.graphics === "medium") this.applyGraphicsPreset("low");
  }

  loop = () => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.frames++;
    this.acc += dt;
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      this.frames = 0;
      this.acc = 0;
      this.adapt();
    }
    if (this.started && !this.paused) this.updatePlay(dt);
    else if (this.started) {
      this.input.consumeLook();
    }
    if (this.started) {
      this.skyDome.position.copy(this.player.pos);
      this.renderer.render(this.scene, this.camera);
    }
  };
}

/* ------------------------------------------------------------------ */

function hash(n) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function wireTitle(app) {
  const boot = $("#boot-bar");
  let p = 10;
  const t = setInterval(() => {
    p = Math.min(100, p + 8);
    boot.style.width = p + "%";
    if (p >= 100) {
      clearInterval(t);
      $("#boot").style.display = "none";
      $("#title").classList.add("show");
      $("#btn-continue").style.display = saveExists() ? "inline-block" : "none";
    }
  }, 60);
  $("#btn-new").onclick = () => {
    app.audio.unlock();
    const seedInput = $("#seed-input");
    const seed = seedInput && seedInput.value.trim() ? seedInput.value.trim() : null;
    app.newGame(seed);
  };
  $("#btn-continue").onclick = () => {
    app.audio.unlock();
    app.continueGame();
  };
  const creditsBtn = $("#btn-credits");
  if (creditsBtn) creditsBtn.onclick = async () => {
    const panel = $("#credits-panel");
    const body = $("#credits-body");
    panel.classList.add("show");
    try {
      const [credit, license] = await Promise.all([
        fetch("./assets/credits/STM19_CREDIT.txt").then((r) => r.text()),
        fetch("./assets/credits/STM19_LICENSE.txt").then((r) => r.text()),
      ]);
      body.textContent = credit + "\n\n--- LICENSE NOTICE ---\n" + license;
    } catch (_) {
      body.textContent = "Strataforge uses original procedural textures and code — no resource-pack assets are redistributed.";
    }
  };
  const creditsClose = $("#btn-credits-close");
  if (creditsClose) creditsClose.onclick = () => $("#credits-panel").classList.remove("show");
}

const app = new Strataforge();
wireTitle(app);
app.loop();
window.STRATA = app;
