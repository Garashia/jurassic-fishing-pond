// CPU 側のノイズと乱数（地形・植生・生き物の配置用）
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERM = new Uint8Array(512);
const GRAD = new Float32Array(512);
{
  const r = mulberry(1509);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) {
    const a = (i / 256) * Math.PI * 2;
    GRAD[i * 2] = Math.cos(a);
    GRAD[i * 2 + 1] = Math.sin(a);
  }
}

export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const X = xi & 255, Y = yi & 255;
  const g = (ix, iy, dx, dy) => {
    const h = PERM[PERM[ix & 255] + (iy & 255)] * 2;
    return GRAD[h] * dx + GRAD[h + 1] * dy;
  };
  const a = g(X, Y, xf, yf), b = g(X + 1, Y, xf - 1, yf);
  const c = g(X, Y + 1, xf, yf - 1), d = g(X + 1, Y + 1, xf - 1, yf - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.5;
}

export function fbm2(x, y, oct = 5, lac = 2.03, gain = 0.5) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y);
    x = x * lac + 17.13;
    y = y * lac - 9.71;
    a *= gain;
  }
  return s;
}

export function ridged2(x, y, oct = 5) {
  let s = 0, a = 0.5, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x, y));
    n = n * n * w;
    w = Math.min(1, Math.max(0, n * 1.6));
    s += n * a;
    x = x * 2.07 + 31.7;
    y = y * 2.07 - 11.3;
    a *= 0.5;
  }
  return s;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
