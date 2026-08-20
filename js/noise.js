/**
 * Deterministic noise toolkit for worldgen.
 * - seeded PRNG (mulberry32)
 * - smooth value noise (2D/3D) with quintic fade
 * - fBm, ridged noise, domain warping
 * All functions are pure & deterministic for a given seed, so the world
 * is identical across loads and across chunk boundaries.
 */

/** Deterministic integer hash -> float [0,1). Fast & stable across engines. */
export function hash3(x, y, z, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) + (seed | 0);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** 2D hash */
export function hash2(x, z, seed) {
  return hash3(x, 0, z, seed);
}

/** Mulberry32 PRNG — returns a function producing [0,1) values. */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(t) {
  // quintic fade — smoother than the classic 3t^2-2t^3
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** 2D value noise in [0,1). */
export function valueNoise2(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = fade(x - x0);
  const ty = fade(y - y0);
  const a = hash3(x0, y0, 0, seed);
  const b = hash3(x0 + 1, y0, 0, seed);
  const c = hash3(x0, y0 + 1, 0, seed);
  const d = hash3(x0 + 1, y0 + 1, 0, seed);
  return lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
}

/** 3D value noise in [0,1). */
export function valueNoise3(x, y, z, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const tx = fade(x - x0);
  const ty = fade(y - y0);
  const tz = fade(z - z0);
  const n000 = hash3(x0, y0, z0, seed);
  const n100 = hash3(x0 + 1, y0, z0, seed);
  const n010 = hash3(x0, y0 + 1, z0, seed);
  const n110 = hash3(x0 + 1, y0 + 1, z0, seed);
  const n001 = hash3(x0, y0, z0 + 1, seed);
  const n101 = hash3(x0 + 1, y0, z0 + 1, seed);
  const n011 = hash3(x0, y0 + 1, z0 + 1, seed);
  const n111 = hash3(x0 + 1, y0 + 1, z0 + 1, seed);
  const nx00 = lerp(n000, n100, tx);
  const nx10 = lerp(n010, n110, tx);
  const nx01 = lerp(n001, n101, tx);
  const nx11 = lerp(n011, n111, tx);
  const nxy0 = lerp(nx00, nx10, ty);
  const nxy1 = lerp(nx01, nx11, ty);
  return lerp(nxy0, nxy1, tz);
}

/** Fractal Brownian motion, normalized to [0,1). */
export function fbm2(x, y, seed, octaves = 5) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2(x * freq, y * freq, seed + i * 131);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/** 3D fBm */
export function fbm3(x, y, z, seed, octaves = 4) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3(x * freq, y * freq, z * freq, seed + i * 171);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/** Ridged multifractal, [0,1), good for mountains. */
export function ridged2(x, y, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    let n = valueNoise2(x * freq, y * freq, seed + i * 97) - 0.5;
    n = 1 - Math.abs(n) * 2; // ridge
    n *= n;
    sum += amp * n;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

/** Domain-warped fBm coordinates helper. Returns [wx, wz] offsets. */
export function warp2(x, z, seed, amount = 1) {
  const a = fbm2(x * 0.006, z * 0.006, seed + 801, 3) - 0.5;
  const b = fbm2(x * 0.006, z * 0.006, seed + 802, 3) - 0.5;
  return [(x + a * 110 * amount), (z + b * 110 * amount)];
}

/** 1D-style smooth noise used for micro-detail. */
export function curl2(x, z, seed) {
  const e = 0.35;
  const n = (a, b) => valueNoise2(a, b, seed);
  const dx = (n(x + e, z) - n(x - e, z)) / (2 * e);
  const dz = (n(x, z + e) - n(x, z - e)) / (2 * e);
  return [dx, dz];
}
