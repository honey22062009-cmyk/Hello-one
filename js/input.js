/** Touch-first controls sized for Galaxy Tab A9+ plus keyboard/mouse fallback. */

export class Input {
  constructor(root) {
    this.root = root;
    this.moveX = 0;
    this.moveZ = 0;
    this.lookDX = 0;
    this.lookDY = 0;
    this.jump = false;
    this.sneak = false;
    this.mine = false;
    this.place = false;
    this.placeTap = false;
    this.useTap = false;
    this.attackTap = false;
    this.hotbarTap = -1;
    this.paused = false;
    this.sensitivity = 0.0034;
    this.invertY = false;
    this.keys = new Set();
    // Joystick uses screen coordinates (down is positive Y), but game movement
    // uses +Z input as "forward". Keep the raw knob coordinates for visuals and
    // convert direction only in poll(); this fixes the old forward/backward flip.
    this._joy = { active: false, id: null, cx: 0, cy: 0, x: 0, y: 0 };
    this._look = { active: false, id: null, lx: 0, ly: 0 };
    this.joyEl = null;
    this.knobEl = null;
    this.enabled = false;
  }

  attach(hud) {
    this.joyEl = hud.querySelector("#stick");
    this.knobEl = hud.querySelector("#knob");
    const canvas = document.getElementById("view");

    const onDown = (e) => this.onPointerDown(e);
    const onMove = (e) => this.onPointerMove(e);
    const onUp = (e) => this.onPointerUp(e);

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    this.joyEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.startJoy(e);
    });

    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === "Space") this.jump = true;
      if (e.code === "ShiftLeft") this.sneak = true;
      if (e.code === "KeyE") this.useTap = true;
      if (e.code === "KeyQ") this.attackTap = true;
      if (e.code.startsWith("Digit")) {
        const n = Number(e.code.slice(5));
        if (n >= 1 && n <= 9) this.hotbarTap = n - 1;
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Space") this.jump = false;
      if (e.code === "ShiftLeft") this.sneak = false;
    });

    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0 && !this.isTouchLike(e)) this.mine = true;
      if (e.button === 2) this.place = true;
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mine = false;
      if (e.button === 2) {
        this.place = false;
        this.placeTap = true;
      }
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("wheel", (e) => {
      if (!this.paused) {
        this.hotbarTap = (this.hotbarTap + (e.deltaY > 0 ? 1 : -1) + 9) % 9;
      }
    }, { passive: true });
    canvas.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      }
    });
    canvas.addEventListener("click", () => {
      if (!("ontouchstart" in window) && !this.paused) {
        canvas.requestPointerLock?.();
      }
    });

    this.bindBtn("#btn-jump", "jump");
    this.bindBtn("#btn-mine", "mine");
    this.bindHoldPlace("#btn-place");
    const attack = document.getElementById("btn-attack");
    if (attack) {
      attack.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.attackTap = true;
        attack.classList.add("press");
      });
      attack.addEventListener("pointerup", () => attack.classList.remove("press"));
      attack.addEventListener("pointercancel", () => attack.classList.remove("press"));
    }
    const sneak = document.getElementById("btn-sneak");
    if (sneak) sneak.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.sneak = !this.sneak;
      sneak.classList.toggle("on", this.sneak);
    });
    const sprint = document.getElementById("btn-sprint");
    if (sprint) sprint.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this._sprintToggle = !this._sprintToggle;
      sprint.classList.toggle("on", this._sprintToggle);
    });

    this.enabled = true;
  }

  bindBtn(sel, prop) {
    const el = document.querySelector(sel);
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      e.stopPropagation();
      this[prop] = true;
      el.classList.add("press");
    };
    const up = (e) => {
      e.preventDefault();
      this[prop] = false;
      el.classList.remove("press");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("pointercancel", up);
  }

  bindHoldPlace(sel) {
    const el = document.querySelector(sel);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.place = true;
      this.placeTap = true;
      el.classList.add("press");
    });
    const up = () => {
      this.place = false;
      el.classList.remove("press");
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("pointercancel", up);
  }

  isTouchLike(e) {
    return e.pointerType === "touch" || e.pointerType === "pen";
  }

  startJoy(e) {
    const r = this.joyEl.getBoundingClientRect();
    this._joy.active = true;
    this._joy.id = e.pointerId;
    this._joy.cx = r.left + r.width / 2;
    this._joy.cy = r.top + r.height / 2;
    try { this.joyEl.setPointerCapture?.(e.pointerId); } catch (_) {}
    this.updateJoy(e.clientX, e.clientY);
  }

  updateJoy(x, y) {
    const max = 52;
    let dx = x - this._joy.cx;
    let dy = y - this._joy.cy;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this._joy.x = dx / max;
    this._joy.y = dy / max;
    if (this.knobEl) {
      this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }

  onPointerDown(e) {
    if (!this.enabled || this.paused) return;
    if (e.target.closest?.(".ui-btn, .panel, .hotbar, #stick, .menu")) return;
    const w = window.innerWidth;
    if (this.isTouchLike(e) && e.clientX < w * 0.36 && e.clientY > window.innerHeight * 0.42) {
      this.startJoy(e);
      return;
    }
    if (this.isTouchLike(e) || e.buttons === 1) {
      this._look.active = true;
      this._look.id = e.pointerId;
      this._look.lx = e.clientX;
      this._look.ly = e.clientY;
    }
  }

  onPointerMove(e) {
    if (this._joy.active && e.pointerId === this._joy.id) {
      this.updateJoy(e.clientX, e.clientY);
    }
    if (this._look.active && e.pointerId === this._look.id) {
      this.lookDX += e.clientX - this._look.lx;
      this.lookDY += e.clientY - this._look.ly;
      this._look.lx = e.clientX;
      this._look.ly = e.clientY;
    }
  }

  onPointerUp(e) {
    if (this._joy.active && e.pointerId === this._joy.id) {
      this._joy.active = false;
      this._joy.x = 0;
      this._joy.y = 0;
      if (this.knobEl) this.knobEl.style.transform = "translate(0,0)";
    }
    if (this._look.active && e.pointerId === this._look.id) {
      this._look.active = false;
    }
  }

  poll() {
    let mx = this._joy.x;
    let mz = -this._joy.y;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) mx -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) mx += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) mz += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) mz -= 1;
    this.moveX = Math.max(-1, Math.min(1, mx));
    this.moveZ = Math.max(-1, Math.min(1, mz));
    if (this.keys.has("Space")) this.jump = true;
    this.sprintHeld = this._sprintToggle || this.keys.has("ControlLeft");
  }

  consumeLook() {
    const x = this.lookDX;
    const y = this.lookDY;
    this.lookDX = 0;
    this.lookDY = 0;
    return { x, y };
  }
}
