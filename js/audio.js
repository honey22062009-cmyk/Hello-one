/** Tiny original WebAudio bed + foley. */

export class AudioBed {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this._amb = null;
  }

  unlock() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.ctx.destination);
    this.ambient();
  }

  ambient() {
    if (!this.ctx || this._amb) return;
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    osc.type = "sine";
    osc.frequency.value = 72;
    f.type = "triangle";
    f.frequency.value = 108;
    filt.type = "lowpass";
    filt.frequency.value = 420;
    g.gain.value = 0.07;
    osc.connect(filt);
    f.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    osc.start();
    f.start();
    this._amb = { osc, f, g };
  }

  beep(freq, dur = 0.08, type = "square", vol = 0.12) {
    if (!this.ctx || !this.enabled) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + dur + 0.02);
  }

  break() {
    this.beep(140, 0.07, "sawtooth", 0.1);
    setTimeout(() => this.beep(90, 0.08, "square", 0.08), 40);
  }
  place() {
    this.beep(210, 0.05, "triangle", 0.08);
  }
  hurt() {
    this.beep(90, 0.16, "sawtooth", 0.16);
  }
  craft() {
    this.beep(330, 0.06, "triangle", 0.1);
    setTimeout(() => this.beep(440, 0.08, "triangle", 0.08), 70);
  }
  pickup() {
    this.beep(520, 0.05, "sine", 0.07);
  }
  splash() {
    this.beep(300, 0.12, "triangle", 0.09);
    setTimeout(() => this.beep(180, 0.16, "sine", 0.07), 60);
  }
  thunder() {
    const dur = 0.7;
    if (!this.ctx || !this.enabled) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(64, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(26, this.ctx.currentTime + dur);
    f.type = "lowpass";
    f.frequency.value = 220;
    g.gain.setValueAtTime(0.0, this.ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.3, this.ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(this.ctx.currentTime + dur + 0.05);
  }
  ui() {
    this.beep(380, 0.04, "square", 0.05);
  }
  night() {
    if (this._amb) this._amb.g.gain.value = 0.11;
  }
  day() {
    if (this._amb) this._amb.g.gain.value = 0.06;
  }
}
