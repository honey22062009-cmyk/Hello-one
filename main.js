import * as THREE from "three";
import { buildAtlas } from "./textures.js";
import { World, CS, SEA, WORLD_H } from "./world.js";
import { Player } from "./player.js";
import { Input } from "./input.js";
import { Inventory, stack } from "./inventory.js";
import { EntityWorld } from "./entities.js";
import { AudioBed } from "./audio.js";
import { ITEMS, BLOCKS, RECIPES, STRATA, strataAt, isSolid } from "./blocks.js";
import { itemColor } from "./textures.js";
import { saveExists, writeSave, readSave, clearSave, snapshot } from "./save.js";
import { blendedBiome } from "./generation.js";

const game = {
  time: 0.32, // 0-1 day cycle
  weatherT: 0,
  raining: false,
  settings: { view: 4, sens: 1, graphics: "high", shadows: true, fpsCap: 60 },
};

const $ = (s) => document.querySelector(s);
const toastEl = () => $("#toast");

function toast(msg) {
  const el = toastEl();
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2200);
}

function slotHTML(s, i, sel) {
  const on = sel ? " sel" : "";
  if (!s) return `<div class="slot${on}" data-i="${i}"></div>`;
  const def = ITEMS[s.id];
  const name = def ? def.name : "?";
  const dur = s.dur != null ? `<div class="dur"><i style="width:${(100 * s.dur) / (s.maxDur || 1)}%"></i></div>` : "";
  return `<div class="slot${on}" data-i="${i}" title="${name}">
    <div class="sw" style="background:${itemColor(s.id)}"></div>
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.15 : 1.45));
    if (coarse) game.settings.view = 4;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87b2c8);
    this.scene.fog = new THREE.FogExp2(0x87b2c8, 0.018);

    this.camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.08, 260);
    this.baseFov = 78;
    this.hemi = new THREE.HemisphereLight(0xb7d4e8, 0x3a2a1c, 0.7);
    this.ambient = new THREE.AmbientLight(0x9fb0c8, 0.12);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 0.95);
    this.sun.position.set(40, 80, 20);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.00018;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 220;
    this.sun.shadow.camera.left = -70;
    this.sun.shadow.camera.right = 70;
    this.sun.shadow.camera.top = 70;
    this.sun.shadow.camera.bottom = -70;
    this.moonLight = new THREE.DirectionalLight(0x8fa8d8, 0.08);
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
    this.cameraMode = 0; // 0 first person, 1 over-shoulder, 2 third person
    this.playerModel = null;
    this.actionSwing = 0;
    this.particles = [];
    this.lastHeldId = null;
    this._shadowUpdateT = 0;
    this.buildSkyObjects();
    this.buildHeldItem();
    this.applyGraphicsPreset(game.settings.graphics);

    window.addEventListener("resize", () => this.resize());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.trySave();
    });
  }


  makeDiscTexture(size, inner, outer, rays = false) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.72, inner);
    g.addColorStop(1, outer);
    x.fillStyle = g;
    x.beginPath();
    x.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
    x.fill();
    if (rays) {
      x.globalAlpha = 0.22;
      x.fillStyle = outer;
      for (let i = 0; i < 8; i++) {
        x.save();
        x.translate(size / 2, size / 2);
        x.rotate((Math.PI * 2 * i) / 8);
        x.fillRect(-3, -size * 0.52, 6, size * 0.23);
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
      const tex = loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.needsUpdate = true; }, undefined, () => {});
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      return tex || fallback;
    };
    this.envTextures = {
      sun: loadPixel("./assets/environment/sun.png", this.makeDiscTexture(128, "#fff7b5", "#ffb24a", true)),
      moon: loadPixel("./assets/environment/moon_phases.png", this.makeDiscTexture(128, "#dfe9ff", "#8aa0d2", false)),
      cloud: loadPixel("./assets/environment/clouds.png", null),
      rain: loadPixel("./assets/environment/rain.png", null),
      snow: loadPixel("./assets/environment/snow.png", null),
      endSky: loadPixel("./assets/environment/end_sky.png", null),
    };
    this.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.envTextures.sun, transparent: true, depthWrite: false }));
    this.sunSprite.scale.set(18, 18, 1);
    this.sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.makeDiscTexture(256, "rgba(255,240,150,0.65)", "rgba(255,120,40,0)"),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    this.sunGlow.scale.set(54, 54, 1);
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.envTextures.moon, transparent: true, depthWrite: false }));
    this.moonSprite.scale.set(18, 9, 1);
    this.scene.add(this.sunGlow, this.sunSprite, this.moonSprite);
    this.nightSky = new THREE.Mesh(
      new THREE.SphereGeometry(185, 16, 12),
      new THREE.MeshBasicMaterial({ map: this.envTextures.endSky, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false })
    );
    this.scene.add(this.nightSky);

    const starN = 420;
    const arr = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const a = Math.random() * Math.PI * 2;
      const y = 28 + Math.random() * 105;
      const r = 105 + Math.random() * 70;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.65, transparent: true, opacity: 0, depthWrite: false }));
    this.scene.add(this.stars);

    this.clouds = new THREE.Group();
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, map: this.envTextures?.cloud || null, transparent: true, opacity: 0.78, depthWrite: false, alphaTest: 0.04 });
    for (let i = 0; i < 22; i++) {
      const cloud = new THREE.Group();
      const blocks = 3 + ((Math.random() * 4) | 0);
      for (let b = 0; b < blocks; b++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(7 + Math.random() * 9, 1.2, 4 + Math.random() * 7), cm);
        m.position.set((b - blocks / 2) * 6 + Math.random() * 3, Math.random() * 0.8, Math.random() * 4);
        cloud.add(m);
      }
      cloud.position.set((Math.random() - 0.5) * 185, 58 + Math.random() * 18, (Math.random() - 0.5) * 185);
      cloud.userData.speed = 0.8 + Math.random() * 0.8;
      this.clouds.add(cloud);
    }
    this.scene.add(this.clouds);
  }

  buildHeldItem() {
    this.held = new THREE.Group();
    this.held.visible = false;
    this.scene.add(this.held);
  }


  graphicsPresets() {
    return {
      low: { shadow: false, map: 512, dist: 34, clouds: 8, stars: 120, pixel: 1.0, fog: 1.15, atmosphere: 0.65 },
      medium: { shadow: true, map: 768, dist: 48, clouds: 14, stars: 240, pixel: 1.05, fog: 1.0, atmosphere: 0.85 },
      high: { shadow: true, map: 1024, dist: 66, clouds: 22, stars: 420, pixel: 1.2, fog: 0.9, atmosphere: 1.0 },
      ultra: { shadow: true, map: 1536, dist: 86, clouds: 30, stars: 620, pixel: 1.35, fog: 0.82, atmosphere: 1.2 },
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
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? Math.min(1.15, p.pixel) : p.pixel));
    }
    if (this.sun?.shadow) {
      this.sun.castShadow = !!p.shadow;
      this.sun.shadow.mapSize.set(p.map, p.map);
      const c = this.sun.shadow.camera;
      c.left = -p.dist; c.right = p.dist; c.top = p.dist; c.bottom = -p.dist; c.far = p.dist * 3.2;
      c.updateProjectionMatrix();
      this.sun.shadow.needsUpdate = true;
    }
    if (this.clouds) this.clouds.children.forEach((c, i) => c.visible = i < p.clouds);
    if (this.stars) {
      this.stars.material.size = name === "low" ? 0.48 : 0.65;
    }
    this.atmosphereScale = p.atmosphere;
    this.fogScale = p.fog;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  bootWorld(seed, save) {
    const atlas = buildAtlas();
    const tex = new THREE.CanvasTexture(atlas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    if (this.world) {
      this.scene.remove(this.world.group);
    }

    tex.generateMipmaps = false;
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy?.() || 1);

    this.world = new World(this.scene, tex, seed);
    this.world.viewDist = game.settings.view;
    this.player = new Player(this.world, this.camera);
    this.ents = new EntityWorld(this.scene, this.world);
    this.buildPlayerModel();

    if (save) {
      game.time = save.time ?? 0.32;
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
    // generate spawn chunk fully
    for (let i = 0; i < 24; i++) this.world.stream(this.player.pos.x, this.player.pos.z);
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
    this.inv.add(41, 1);
    this.inv.add(20, 8);
    this.inv.add(31, 4);
    this.inv.add(11, 16);
  }

  placeSpawn() {
    let best = { x: 8, z: 8, h: SEA + 4 };
    for (let i = 0; i < 40; i++) {
      const x = ((hash(this.world.seed + i * 17) * 80) | 0) - 40;
      const z = ((hash(this.world.seed + i * 31 + 3) * 80) | 0) - 40;
      const h = this.world.heightAt(x, z);
      if (h > SEA + 2 && h < 58) {
        best = { x, z, h };
        break;
      }
    }
    this.player.pos.set(best.x + 0.5, best.h + 2, best.z + 0.5);
    this.player.spawn.copy(this.player.pos);
  }

  buildRain() {
    const n = 700;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 1] = Math.random() * 24;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0x9bb8c8, size: 0.18, transparent: true, opacity: 0.62, map: this.envTextures?.rain || null, alphaTest: 0.04, depthWrite: false });
    this.rain = new THREE.Points(geo, mat);
    this.rain.visible = false;
    this.scene.add(this.rain);
    const snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.75, map: this.envTextures?.snow || null, alphaTest: 0.04, depthWrite: false });
    this.snow = new THREE.Points(geo.clone(), snowMat);
    this.snow.visible = false;
    this.scene.add(this.snow);
  }

  newGame() {
    const seed = (Math.random() * 1e9) | 0;
    game.time = 0.32;
    game.raining = false;
    this.inv = new Inventory();
    this.bootWorld(seed, null);
    this.enterPlay();
    toast("A new strata wakes. Seed " + seed);
  }

  continueGame() {
    const save = readSave();
    if (!save) {
      this.newGame();
      return;
    }
    this.inv = new Inventory();
    this.bootWorld(save.seed, save);
    this.enterPlay();
    toast("Strata restored.");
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
    el.requestFullscreen?.().catch(() => {});
    screen.orientation?.lock?.("landscape").catch(() => {});
  }

  bindHud() {
    if (this._bound) return;
    this._bound = true;
    $("#btn-inv").onclick = () => this.togglePanel("inv");
    $("#btn-craft").onclick = () => this.togglePanel("craft");
    $("#btn-pause").onclick = () => this.togglePanel("pause");
    $("#btn-camera").onclick = () => this.cycleCamera();
    const journalBtn = $("#btn-journal");
    if (journalBtn) journalBtn.onclick = () => this.togglePanel("journal");
    $("#hotbar").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot) return;
      this.inv.hot = +slot.dataset.i;
      this.renderHotbar();
    });
    $("#inv-grid").addEventListener("pointerdown", (e) => {
      const slot = e.target.closest(".slot");
      if (!slot) return;
      const i = +slot.dataset.i;
      if (this._swap == null) this._swap = i;
      else {
        this.inv.swap(this._swap, i);
        this._swap = null;
        this.renderInv();
        this.renderHotbar();
      }
    });
    $("#btn-resume").onclick = () => this.closePanels();
    $("#btn-save").onclick = () => {
      this.trySave();
      toast("World pressed into memory.");
    };
    $("#btn-title").onclick = () => {
      this.trySave();
      location.reload();
    };
    $("#btn-wipe").onclick = () => {
      if (confirm("Erase this strata permanently?")) {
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
      if (e.code === "KeyC" && this.mode === "play") this.togglePanel("craft");
      if (e.code === "KeyI" && this.mode === "play") this.togglePanel("inv");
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
      this.renderInv();
      $("#inv-panel").classList.add("show");
    } else if (name === "craft") {
      this.renderCraft("tools");
      $("#craft-panel").classList.add("show");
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
    document.querySelectorAll(".overlay").forEach((el) => el.classList.remove("show"));
  }

  renderHotbar() {
    const html = this.inv.slots
      .slice(0, 8)
      .map((s, i) => slotHTML(s, i, i === this.inv.hot))
      .join("");
    $("#hotbar").innerHTML = html;
  }

  renderInv() {
    $("#inv-grid").innerHTML = this.inv.slots.map((s, i) => slotHTML(s, i, i === this._swap)).join("");
  }

  renderCraft(tab) {
    const groups = {
      tools: ["spick", "saxe", "sspad", "sedge", "gpick", "gaxe", "gspad", "gedge", "lpick", "ledge"],
      build: ["plank", "rods", "torch", "scaffold", "bed", "brick", "kiln", "hopper", "relay", "core"],
      fare: ["bread"],
    };
    const ids = groups[tab] || groups.tools;
    $("#recipes").innerHTML = ids
      .map((id) => {
        const r = RECIPES.find((x) => x.id === id);
        if (!r) return "";
        const out = ITEMS[r.out.id];
        const need = r.in.map((n) => `${n.n} ${ITEMS[n.id].name}`).join(" · ");
        const ok = this.inv.canCraft(r);
        return `<div class="recipe">
          <div><strong>${out.name}</strong> ×${r.out.n}<div class="hint">${need}</div></div>
          <button class="ui-btn" data-craft="${r.id}" ${ok ? "" : "disabled"}>${ok ? "Forge" : "Need"}</button>
        </div>`;
      })
      .join("");
    $("#recipes").onclick = (e) => {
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
    }).join("") + `<p class="hint">Depth ${y}. Signal cores awakened: ${this.player.awakenings}. Nightwisps hunt after dusk. Hopperwells pull drops. Pulse Relays beside a Forgekiln keep the fire honest.</p>`;
  }

  renderKiln() {
    if (!this.kilnPos) return;
    const k = this.inv.getKiln(this.kilnPos.x, this.kilnPos.y, this.kilnPos.z);
    const cell = (s, role) =>
      `<div class="slot" data-role="${role}">${s ? `<div class="sw" style="background:${itemColor(s.id)}"></div><span class="n">${s.n}</span>` : ""}</div>`;
    $("#kiln-body").innerHTML = `
      <p class="hint">Feed ore or clay into the mouth, cindercoal beneath, take what the fire returns.</p>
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
      $("#save-note").textContent = "Last press: " + new Date().toLocaleTimeString() + " · " + Math.round(n / 1024) + " KB";
    } catch (e) {
      toast("Could not save: storage full or blocked.");
    }
  }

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

    const dayCol = new THREE.Color(0x86bff0);
    const dawnCol = new THREE.Color(0xff9f62);
    const duskCol = new THREE.Color(0xd06b78);
    const nightCol = new THREE.Color(0x081226);
    const col = nightCol.clone().lerp(dayCol, day);
    col.lerp(dawnCol, sunrise * 0.42).lerp(duskCol, sunset * 0.48);
    if (game.raining) col.multiplyScalar(0.72);
    this.scene.background.copy(col);
    this.scene.fog.color.copy(col);

    const cave = this.player && this.player.pos.y < 28 ? Math.min(1, (28 - this.player.pos.y) / 18) : 0;
    const underwater = this.player?.inWater ? 1 : 0;
    const baseFog = (0.011 + night * 0.012 + twilight * 0.006 + cave * 0.015 + underwater * 0.035) * (this.fogScale || 1);
    this.scene.fog.density = game.raining ? baseFog + 0.01 : baseFog;
    if (underwater) this.scene.fog.color.set(0x1e617a);

    this.hemi.color.set(day > 0.35 ? 0xc7e2ff : 0x526b98);
    this.hemi.groundColor.set(cave ? 0x11100d : 0x3a2a1c);
    this.hemi.intensity = 0.18 + day * 0.62 + twilight * 0.08 - cave * 0.12;
    this.ambient.intensity = Math.max(0.055, 0.08 + day * 0.12 + twilight * 0.035 - cave * 0.045);
    this.ambient.color.set(day > 0.4 ? 0xb9c7d8 : 0x4d5b82);

    const sunIntensity = Math.max(0, sunY) * (0.92 + twilight * 0.22);
    this.sun.intensity = sunIntensity * (game.raining ? 0.62 : 1);
    this.sun.color.copy(new THREE.Color(0xfff4d0).lerp(new THREE.Color(0xff9d5a), twilight * 0.65));

    const moonY = Math.sin(ang + Math.PI);
    this.moonLight.intensity = Math.max(0, moonY) * 0.18 * (game.raining ? 0.55 : 1);
    this.moonLight.color.set(0x8fa8d8);

    const base = this.player ? this.player.pos : new THREE.Vector3();
    const sunDir = new THREE.Vector3(Math.cos(ang) * 92, Math.max(-16, sunY * 92), 38);
    this.sun.position.copy(base).add(sunDir);
    this.sun.target.position.copy(base);
    const moonDir = new THREE.Vector3(Math.cos(ang + Math.PI) * 80, Math.max(-12, moonY * 80), -34);
    this.moonLight.position.copy(base).add(moonDir);
    this.moonLight.target.position.copy(base);

    this._shadowUpdateT = (this._shadowUpdateT || 0) - dt;
    if (this._shadowUpdateT <= 0) {
      this._shadowUpdateT = game.settings.graphics === "ultra" ? 0.18 : game.settings.graphics === "low" ? 0.75 : 0.35;
      if (this.sun.shadow) {
        this.sun.shadow.needsUpdate = true;
        this.sun.shadow.camera.updateProjectionMatrix();
      }
    }

    this.updateSkyObjects(t, day, dt, { sunY, moonY, twilight, sunrise, sunset });
    if (t < 0.22 || t > 0.78) this.audio.night();
    else this.audio.day();

    game.weatherT -= dt;
    if (game.weatherT <= 0) {
      game.raining = !game.raining && Math.random() < 0.35;
      game.weatherT = 80 + Math.random() * 140;
      if (game.raining) toast("The strata weeps.");
    }
    if (this.rain) {
      const b = blendedBiome(this.world.seed, Math.floor(this.player.pos.x), Math.floor(this.player.pos.z));
      const snowy = b.key === "snow" && game.raining;
      this.rain.visible = game.raining && !snowy;
      this.rain.position.copy(this.player.pos);
      const arr = this.rain.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * 18;
        if (arr[i + 1] < 0) arr[i + 1] = 22;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      if (this.snow) {
        this.snow.visible = snowy;
        this.snow.position.copy(this.player.pos);
        const sa = this.snow.geometry.attributes.position.array;
        for (let i = 0; i < sa.length; i += 3) {
          sa[i] += Math.sin(game.time * 40 + i) * dt * 0.18;
          sa[i + 1] -= dt * 4.2;
          if (sa[i + 1] < 0) sa[i + 1] = 22;
        }
        this.snow.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  updateSkyObjects(t, day, dt, sky = {}) {
    if (!this.sunSprite) return;
    const a = (t - 0.25) * Math.PI * 2;
    const ma = a + Math.PI;
    const base = this.player ? this.player.pos : new THREE.Vector3();
    const sunOpacity = Math.max(0, (sky.sunY ?? Math.sin(a)) * 1.1);
    const moonOpacity = Math.max(0, (sky.moonY ?? Math.sin(ma)) * 0.95);
    const sunPos = new THREE.Vector3(base.x + Math.cos(a) * 150, base.y + Math.sin(a) * 120, base.z + 52);
    this.sunSprite.position.copy(sunPos);
    if (this.sunGlow) {
      this.sunGlow.position.copy(sunPos);
      this.sunGlow.material.opacity = sunOpacity * (0.22 + (sky.twilight || 0) * 0.5) * (this.atmosphereScale || 1);
      const scale = 48 + (sky.twilight || 0) * 28;
      this.sunGlow.scale.set(scale, scale, 1);
    }
    this.moonSprite.position.set(base.x + Math.cos(ma) * 150, base.y + Math.sin(ma) * 120, base.z - 52);
    this.sunSprite.material.opacity = sunOpacity;
    this.moonSprite.material.opacity = moonOpacity;
    if (this.stars) {
      this.stars.position.copy(base);
      this.stars.material.opacity = Math.max(0, 1 - day * 1.35) * (game.raining ? 0.35 : 1);
    }
    if (this.nightSky) {
      this.nightSky.position.copy(base);
      this.nightSky.material.opacity = Math.max(0, 0.55 - day * 0.75);
    }
    if (this.clouds) {
      this.clouds.position.set(base.x, 0, base.z);
      const cloudTint = 0.45 + day * 0.55;
      for (const c of this.clouds.children) {
        c.position.x += dt * c.userData.speed;
        if (c.position.x > 105) c.position.x = -105;
        for (const m of c.children) if (m.material?.color) m.material.color.setRGB(cloudTint, cloudTint * (0.92 + day * 0.08), cloudTint * (0.9 + day * 0.1));
      }
    }
  }


  spawnBlockParticles(hit, blockId) {
    const color = itemColor(blockId);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshLambertMaterial({ color }));
      m.position.set(hit.x + 0.5 + (Math.random() - 0.5) * 0.7, hit.y + 0.5 + (Math.random() - 0.5) * 0.7, hit.z + 0.5 + (Math.random() - 0.5) * 0.7);
      this.scene.add(m);
      this.particles.push({ mesh: m, age: 0, life: 0.45 + Math.random() * 0.35, vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.8 + Math.random() * 2.2, (Math.random() - 0.5) * 2.5) });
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

  rebuildHeldMesh(sel) {
    this.held.clear();
    this.lastHeldId = sel ? sel.id : null;
    if (!sel) return;
    const def = ITEMS[sel.id];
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
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), mat);
      cube.castShadow = true;
      this.held.add(cube);
    }
  }

  updateHeldItem(dt) {
    this.actionSwing = Math.max(0, this.actionSwing - dt * 3.6);
    if (!this.held || !this.player) return;
    const sel = this.inv.selected();
    if ((sel ? sel.id : null) !== this.lastHeldId) this.rebuildHeldMesh(sel);
    this.held.visible = this.cameraMode === 0 && !!sel && !this.paused;
    if (!this.held.visible) return;
    const dir = this.player.lookDir(new THREE.Vector3()).normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(-1);
    const up = new THREE.Vector3(0, 1, 0);
    const swing = Math.sin(this.actionSwing * Math.PI) * 0.34;
    this.held.position.copy(this.camera.position).addScaledVector(dir, 0.78).addScaledVector(right, 0.34 + swing * 0.25).addScaledVector(up, -0.28 - swing * 0.16);
    this.held.rotation.set(this.camera.rotation.x - 0.45 - swing, this.camera.rotation.y + 0.28, this.camera.rotation.z + 0.2, "YXZ");
  }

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
      toast("Bedrest bound. Dawn will find you here.");
      game.time = 0.24;
      this.player.health = Math.min(this.player.maxHealth, this.player.health + 4);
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
    // Pulse relay next to kiln speeds it; hopper pulls nearby drops
    if (this.ents && this.ents.drops.length) {
      for (const [k, kiln] of this.inv.kilns) {
        // unused kiln ref ok
      }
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
    // powered kiln: relay adjacent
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

  buildPlayerModel() {
    if (this.playerModel) this.scene.remove(this.playerModel);
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: 0xc58c67 });
    const shirt = new THREE.MeshLambertMaterial({ color: 0x2f78c4 });
    const pants = new THREE.MeshLambertMaterial({ color: 0x2b3b90 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x26211d });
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
    if (!this.player.canHarvest(id, tool) && BLOCKS[id].needTool) {
      // still mine slowly, no drop if unfinished? we already gate speed
    }
    this.actionSwing = Math.max(this.actionSwing, 0.16);
    const speed = this.player.mineSpeed(id, tool);
    const fatigue = this.player.inWater ? 0.65 : 1;
    this.player.mineT += speed * dt * 3.2 * fatigue;
    $("#minebar").style.display = "block";
    $("#minebar > i").style.width = Math.min(100, this.player.mineT * 100) + "%";
    if (this.player.mineT >= 1) {
      const drop = this.player.canHarvest(id, tool) ? BLOCKS[id].drops : null;
      this.world.setBlock(hit.x, hit.y, hit.z, 0);
      this.spawnBlockParticles(hit, id);
      if (drop) {
        if (id === 4 && Math.random() < 0.18) this.ents.dropItem(31, 1, hit.x, hit.y, hit.z);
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
    const target = this.baseFov + (this.player.sprinting ? 7 : 0) + (this.player.inWater ? -3 : 0);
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
    this.player.update(dt, this.input);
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
    this.player.pos.copy(this.player.spawn);
    this.player.vel.set(0, 0, 0);
    this.player.fallDist = 0;
    // drop some hotbar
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
    const iconLine = (value, max, cls) => {
      let out = "";
      for (let i = 0; i < max / 2; i++) {
        const v = value - i * 2;
        const state = v >= 2 ? "full" : v > 0 ? "half" : "empty";
        out += `<span class="ico ${cls} ${state}"></span>`;
      }
      return out;
    };
    $("#hp-icons").innerHTML = iconLine(this.player.health, this.player.maxHealth, "heart");
    const armorEl = $("#armor-icons");
    if (armorEl) armorEl.innerHTML = iconLine(this.player.armor || 0, 20, "armorico");
    $("#food-icons").innerHTML = iconLine(this.player.hunger, this.player.maxHunger, "meat");
    $("#stam-i").style.width = (100 * this.player.stamina) / 20 + "%";
    const t = game.time;
    const clock = t < 0.22 || t > 0.78 ? "Night" : t < 0.5 ? "Day" : "Evening";
    const st = strataAt(Math.floor(this.player.pos.y));
    const cam = ["1st", "2nd", "3rd"][this.cameraMode];
    $("#meta").textContent = `${st.name} · ${clock} · ${cam} · ${this.fps | 0} fps`;
  }

  adapt() {
    if (this.fps < 28 && this.world.viewDist > 3) {
      this.world.viewDist--;
      game.settings.view = this.world.viewDist;
    } else if (this.fps > 50 && this.world.viewDist < game.settings.view) {
      this.world.viewDist = game.settings.view;
    }
    if (this.fps < 24) this.renderer.setPixelRatio(1);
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
    if (this.started) this.renderer.render(this.scene, this.camera);
  };
}

function hash(n) {
  n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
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
    app.newGame();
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
      body.textContent = credit + "

--- LICENSE NOTICE ---
" + license;
    } catch (_) {
      body.textContent = "Credit goes to STM19. Original STM19 resource-pack assets are all-rights-reserved and are not redistributed inside this game without permission.";
    }
  };
  const creditsClose = $("#btn-credits-close");
  if (creditsClose) creditsClose.onclick = () => $("#credits-panel").classList.remove("show");
}

const app = new Strataforge();
wireTitle(app);
app.loop();
window.STRATA = app;
