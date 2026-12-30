// 一種ごとのパラメータから魚の 3D モデルを組み立てる
// 体の向き: 吻端 x=+0.5, 尾の付け根 x=-0.5（体長 = 1）、背が +y、左右が ±z
import * as THREE from 'three';
import { bakeSkin, bakeFin } from './skin.js';
import { clamp, lerp, smooth, mulberry } from '../core/noise.js';

const D = Math.PI / 180, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const BODY = {
  h: 0.24, p: 0.36, nt: 0.62, nb: 0.6, a: 1.8, up: 0.5, pd: 0.34, c: 1, w: 0.52, wp: 0.27, wn: 0.55, wt: 0.12, sy: 0,
  rl: 0, r0: 0.012, lower: 1, my: 0.57, ml: 0.1, gape: 0.35, ey: 1, ez: 1, lift: 0, op: 0.25, et: 0.105, ev: 0.36, e: 0.021, teeth: 0,
};

const ramp = (s, w) => smooth(0, w, s);
const SHAPE = {
  tri: (s) => ramp(s, 0.16) * Math.pow(1 - s * 0.78, 1.1),
  sail: (s) => Math.pow(Math.sin(Math.PI * clamp(s * 0.88 + 0.07)), 0.55),
  ribbon: (s) => Math.pow(ramp(s, 0.14), 0.8) * Math.pow(ramp(1 - s, 0.12), 0.8),
  sickle: (s) => ramp(s, 0.08) * (0.15 + 0.85 * Math.pow(1 - s, 2.3)),
  round: (s) => Math.pow(Math.sin(Math.PI * clamp(s * 0.8 + 0.14)), 0.8),
  spike: (s) => ramp(s, 0.05) * (0.07 + 0.93 * Math.exp(-s * 5.2)),
  rise: (s) => ramp(1 - s, 0.16) * (0.3 + 0.7 * s),
  fan: (s) => Math.pow(ramp(s, 0.1), 0.6) * (1 - 0.42 * s) * (0.6 + 0.4 * ramp(1 - s, 0.12)),
  scythe: (s) => ramp(s, 0.05) * (0.12 + 0.88 * Math.pow(1 - s, 4.2)),
  wing: (s) => ramp(s, 0.06) * (0.35 + 0.65 * Math.pow(1 - s, 1.2)) * ramp(1.02 - s, 0.1),
};

class Mesh {
  constructor() { this.p = []; this.uv = []; this.i = []; this.n = null; }
  get count() { return this.p.length / 3; }
  grid(nu, nv, f, flip = false) {
    const b = this.count;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [x, y, z, u, v] = f(i / nu, j / nv, i, j);
      this.p.push(x, y, z);
      this.uv.push(u, v);
      if (i < nu && j < nv) {
        const a = b + i * (nv + 1) + j, c = a + nv + 1;
        if (flip) this.i.push(a, c, a + 1, a + 1, c, c + 1);
        else this.i.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
    return b;
  }
  // 先細りの曲がった管（棘・触手・肉鰭の柄）
  tube(pts, rad, sides, uv, flat = 1, flatDir = null) {
    const X = V3(), Y = V3(), T = V3();
    this.grid(pts.length - 1, sides, (u, v, i) => {
      T.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
      if (flatDir) X.copy(flatDir).addScaledVector(T, -flatDir.dot(T)).normalize();
      else X.set(0.02, 0.01, 1).addScaledVector(T, -T.z).normalize();
      Y.crossVectors(T, X);
      const a = v * Math.PI * 2, c = Math.cos(a) * rad[i] * flat, s = Math.sin(a) * rad[i];
      return [pts[i].x + X.x * c + Y.x * s, pts[i].y + X.y * c + Y.y * s, pts[i].z + X.z * c + Y.z * s, ...uv(u, v)];
    });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    g.computeVertexNormals();
    return g;
  }
}

// 単調三次補間（Fritsch–Carlson）。点を通り、折れも行き過ぎも出ない
const table = (pts) => {
  const n = pts.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (t) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < n; i++) if (t <= pts[i][0]) {
      const h = pts[i][0] - pts[i - 1][0], x = (t - pts[i - 1][0]) / h, x2 = x * x, x3 = x2 * x;
      return Math.max(0, (2 * x3 - 3 * x2 + 1) * pts[i - 1][1] + (x3 - 2 * x2 + x) * h * m[i - 1] + (3 * x2 - 2 * x3) * pts[i][1] + (x3 - x2) * h * m[i]);
    }
    return pts[n - 1][1];
  };
};

function profile(b) {
  const front = (t, p, n) => Math.pow(1 - Math.pow(1 - clamp(t / p), b.a), n);
  const back = (t, p) => { const s = clamp((t - p) / (1 - p)); return b.pd + (1 - b.pd) * Math.pow(0.5 + 0.5 * Math.cos(Math.PI * s), b.c); };
  const env = (t, n, p) => (t < p ? front(t, p, n) : back(t, p));
  const rost = (t) => (b.rl && t < 0.12 ? b.r0 * (t < 0 ? 1 - 0.82 * (-t / b.rl) : 1 - t / 0.12) : 0);
  const sm = (a, c) => Math.sqrt(a * a + c * c);
  const pb = b.pb ?? b.p;
  const topA = b.top && table(b.top), botA = b.bot && table(b.bot), widA = b.wid && table(b.wid);
  return {
    top: (t) => sm(topA ? topA(t) : t < 0 ? 0 : b.h * b.up * env(t, b.nt, b.p), rost(t)),
    bot: (t) => sm(botA ? botA(t) : t < 0 ? 0 : b.h * (1 - b.up) * env(t, b.nb, pb), rost(t) * (t < -b.rl * b.lower ? 0.35 : 1)),
    wid: (t) => {
      if (widA) return sm(widA(t), rost(t));
      const s = clamp((t - b.wp) / (1 - b.wp));
      const v = t < 0 ? 0 : t < b.wp ? Math.pow(1 - Math.pow(1 - t / b.wp, 1.9), b.wn) : b.wt + (1 - b.wt) * Math.pow(0.5 + 0.5 * Math.cos(Math.PI * s), 0.9);
      return sm(b.h * 0.5 * b.w * v, rost(t) * 0.9);
    },
    yc: (t) => b.sy * b.h * (1 - smooth(0, b.p, Math.max(t, 0))) + b.lift * Math.pow(clamp((t - 0.74) / 0.26), 2),
  };
}

// 泳ぎ・身震いの変形。体・ひれ・眼で同じ式を使う
function deform(mat, u, extra) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        uniform float uPhase,uAmp,uFlat,uCurl;
        vec3 swim(vec3 p){float k=.5-p.x;float a=uAmp*(.012+.13*k*k*smoothstep(-.1,.9,k));
          if(uFlat>.5){float e=abs(p.z);p.y+=uAmp*.55*e*e*2.4*sin(uPhase+p.x*7.);p.z+=a*.8*sin(uPhase*.7+k*3.)*smoothstep(.45,1.,k);}
          else{p.z+=a*sin(uPhase-k*4.4)+uAmp*.006*sin(uPhase);p.y+=uCurl*k*k*.12;}return p;}`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `#include <beginnormal_vertex>
        {vec3 t1=normalize(abs(objectNormal.y)<.9?cross(objectNormal,vec3(0,1,0)):cross(objectNormal,vec3(1,0,0))),t2=cross(objectNormal,t1);float e=.004;vec3 p0=swim(position);
         vec3 n=cross(swim(position+t1*e)-p0,swim(position+t2*e)-p0);objectNormal=normalize(n)*sign(dot(n,objectNormal)+1e-9);}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=swim(position);');
    extra?.(s);
  };
  mat.customProgramCacheKey = () => 'swim' + (extra ? extra.name : '');
}
function translucent(s) {
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS>0
     reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*(clamp(dot(-normal,directionalLights[0].direction),0.,1.)*.55+.06)*RECIPROCAL_PI*1.5;
    #endif
    #if NUM_DIR_LIGHTS>1
     reflectedLight.directDiffuse+=directionalLights[1].color*diffuseColor.rgb*clamp(dot(-normal,directionalLights[1].direction),0.,1.)*RECIPROCAL_PI*1.3;
    #endif`);
}

const irisCache = new Map();
function irisTexture(hex) {
  if (irisCache.has(hex)) return irisCache.get(hex);
  const W = 64, H = 128, d = new Uint8Array(W * H * 4), c = new THREE.Color(hex), r = mulberry(4);
  const st = Array.from({ length: W }, () => r());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = 1 - y / (H - 1); // 0 = 瞳の中心
    let k = a < 0.185 ? 0.004 : a < 0.36 ? 0.5 + 0.7 * st[x] * (1 - (a - 0.185) * 2) + (a < 0.205 ? 0.7 : 0) : a < 0.39 ? 0.05 : 0.10;
    if (a > 0.335 && a < 0.36) k *= 0.4;
    const g = a > 0.36 ? new THREE.Color(0.35, 0.3, 0.25) : c, o = (y * W + x) * 4;
    d[o] = 255 * Math.sqrt(clamp(g.r * k)); d[o + 1] = 255 * Math.sqrt(clamp(g.g * k)); d[o + 2] = 255 * Math.sqrt(clamp(g.b * k)); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, H);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  irisCache.set(hex, t);
  return t;
}

export function buildFish(renderer, sp, q) {
  if (sp.kind === 'ammonite') return buildAmmonite(renderer, sp, q);
  const b = { ...BODY, ...sp.body }, P = profile(b), F = sp.fins, body = new Mesh(), fins = new Mesh();
  const [NU, NV] = q.fishSeg;
  const opE = (v) => b.op - 0.52 * (v - 0.47) ** 2;

  // 表面上の点。口の切れ込みと鰓蓋の段差もここで付ける
  const surf = (t, v, side) => {
    const th = Math.PI / 2 - Math.PI * v, s = Math.sin(th), c = Math.max(0, Math.cos(th));
    const T = P.top(t), B = P.bot(t);
    let y = Math.sign(s) * Math.pow(Math.abs(s), b.ey) * (s > 0 ? T : B), z = P.wid(t) * Math.pow(c, b.ez), x = 0.5 - t;
    if (t < b.op + 0.01 && t > 0) z *= 1 + 0.055 * smooth(opE(v) - 0.13, opE(v) - 0.012, t) * smooth(0.004, -0.004, t - opE(v)) * (sp.skin.gill ? 0 : 1);
    if (t < b.ml) {
      const start = -b.rl * b.lower, k = clamp((b.ml - t) / (b.ml - start)), g = Math.exp(-(((v - b.my) / 0.024) ** 2)) * smooth(0, 0.22, k);
      const open = b.gape * (b.ml - Math.max(t, 0)) * smooth(0, 0.3, k);
      y -= open * smooth(b.my - 0.01, b.my + 0.05, v) * 0.62;
      y += open * 0.2 * smooth(b.my + 0.01, b.my - 0.05, v);
      z *= 1 - 0.8 * g;
      x -= g * 0.012 * smooth(0.1, 0, t);
    }
    return V3(x, y + P.yc(t), z * side);
  };

  // 口の近くに周方向の頂点を寄せる
  const vs = [0];
  { const w = (v) => 1 + 2.6 * Math.exp(-(((v - b.my) / 0.05) ** 2)); let acc = 0; const N = 400, cum = [0]; for (let i = 0; i < N; i++) cum.push((acc += w((i + 0.5) / N))); let k = 0; for (let j = 1; j <= NV; j++) { const T = (j / NV) * acc; while (cum[k + 1] < T && k < N - 1) k++; vs.push((k + (T - cum[k]) / (cum[k + 1] - cum[k])) / N); } vs[NV] = 1; }
  const tOf = (u) => -b.rl + (1 + b.rl) * (b.rl ? u : 0.35 * u + 0.65 * Math.pow(u, 1.5));
  const U = (t) => (t + b.rl) / (1 + b.rl);
  const mid = [];
  for (const side of [1, -1]) {
    const s0 = body.count;
    body.grid(NU, NV, (u, _, i, j) => {
      const t = tOf(u), p = surf(t, vs[j], side);
      return [p.x, p.y, p.z, U(t), 1 - vs[j]];
    }, side < 0);
    for (let i = 0; i <= NU; i++) mid.push(s0 + i * (NV + 1), s0 + i * (NV + 1) + NV);
  }

  // ---- ひれ ----
  const RAYS = 24;
  const fan = (o) => {
    // o: base(s), dir(s), len(s), n:条数, curve:先の反り, th:厚み(肉質のひれ)
    const nS = o.nS ?? Math.max(14, Math.round(q.fishSeg[0] / 5)), nR = o.nR ?? 9, w0 = V3(), n = V3();
    const at = (s, r) => {
      const L = o.len(s), d = o.dir(s), p = o.base(s).addScaledVector(d, L * r);
      if (o.curve) p.addScaledVector(o.curve, L * r * r);
      if (o.wave) p.z += Math.sin(s * 11 + r * 2) * o.wave * r * L;
      return p;
    };
    if (o.th) {
      // 肉質：翼断面の厚みをもたせ、体と同じ皮膚を貼る
      for (const sd of [1, -1]) body.grid(nS, nR, (s, r) => {
        const p = at(s, r), e = 0.012;
        w0.copy(at(clamp(s + e), r)).sub(at(clamp(s - e), r)); n.crossVectors(w0, o.dir(s)).normalize();
        const k = o.th * Math.sqrt(clamp(s * (1 - s) * 4)) * Math.pow(1 - r, 0.7) * (1 - 0.35 * s);
        p.addScaledVector(n, sd * k);
        return [p.x, p.y, p.z, U(o.ut ?? lerp(0.45, 0.6, s)), 1 - (o.uv ?? 0.2) - r * 0.05];
      }, sd < 0);
      return;
    }
    fins.grid(nS, nR, (s, r) => { const p = at(s, r); return [p.x, p.y, p.z, (s * (o.n ?? 20)) / RAYS, r]; });
  };
  const median = (f, up) => {
    const sh = SHAPE[f.sh ?? 'tri'], tilt0 = (f.tilt ?? 28) * D, tilt1 = (f.tilt2 ?? 62) * D;
    fan({
      base: (s) => { const t = lerp(f.a, f.b, s), p = surf(t, up > 0 ? 0 : 1, 1); p.z = 0; p.y -= up * (f.in ?? 0.008); return p; },
      dir: (s) => { const a = lerp(tilt0, tilt1, s); return V3(-Math.sin(a), up * Math.cos(a), 0); },
      len: (s) => f.h * sh(s), n: f.n ?? Math.round(14 + (f.b - f.a) * 45), curve: V3(-(f.curve ?? 0.18), 0, 0), th: f.th, wave: f.th ? 0 : 0.05, ut: f.a, uv: up > 0 ? 0.12 : 0.8,
    });
    if (f.spine) {
      const o = surf(f.a - 0.006, up > 0 ? 0 : 1, 1); o.z = 0; o.y -= up * 0.012;
      const pts = [], rad = [];
      for (let i = 0; i <= 12; i++) { const k = i / 12, a = tilt0 + k * 0.42; pts.push(i ? pts[i - 1].clone().add(V3(-Math.sin(a), up * Math.cos(a), 0).multiplyScalar(f.spine / 12)) : o); rad.push((f.sr ?? 0.0105) * (1 - k * 0.93)); }
      body.tube(pts, rad, 10, (u, v) => [U(0.1), 0.97 - v * 0.02], 0.7);
    }
  };
  for (const f of [].concat(F.dorsal ?? [])) median(f, 1);
  for (const f of [].concat(F.anal ?? [])) median(f, -1);

  const paired = (f, t0, v0) => {
    for (const side of [1, -1]) {
      const t = f.t ?? t0, v = f.v ?? v0, bl = f.base ?? 0.045, out = (f.out ?? 38) * D;
      const A = surf(t, v - bl * 0.6, side), B = surf(t + bl, v + bl * 0.6, side);
      const a0 = (f.a0 ?? 8) * D, a1 = (f.a1 ?? 72) * D;
      const dir = (s) => { const a = lerp(a0, a1, s); return V3(-Math.cos(a) * Math.cos(out), -Math.sin(a), side * Math.sin(out) * (0.55 + 0.45 * Math.cos(a))).normalize(); };
      const sh = SHAPE[f.sh ?? 'fan'];
      if (f.lobe) { lobe(A.clone().lerp(B, 0.5), dir(0.42), f.lobe, f.r ?? 0.026, f.L, side); continue; }
      fan({ base: (s) => { const p = A.clone().lerp(B, s); p.z -= side * 0.006; return p; }, dir, len: (s) => f.L * sh(s), n: f.n ?? 14, curve: V3(-(f.curve ?? 0.12), f.lift ?? 0.04, 0), th: f.th, ut: t, uv: 0.35 });
    }
  };
  // 肉鰭：鱗のある柄と、先端を取り巻く鰭条
  function lobe(o, d, len, r, L, side) {
    const e = V3().crossVectors(d, V3(0, 0, side || 1)).normalize(), pts = [], rad = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(o.clone().addScaledVector(d, len * (k - 0.12))); rad.push(r * (0.72 + 0.42 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.1))) * Math.sqrt(clamp(1.02 - k * k * k))); }
    body.tube(pts, rad, 14, (u, v) => [U(0.42 + u * 0.12), 0.82 - v * 0.3], 0.42, V3(0, 0, 1));
    fan({
      base: (s) => { const a = (s - 0.5) * 2, k = 1 - Math.abs(a) * 0.62; return o.clone().addScaledVector(d, len * (0.86 * k)).addScaledVector(e, Math.sin(a * 1.5) * r * 0.75); },
      dir: (s) => { const a = (s - 0.5) * 2.15; return d.clone().multiplyScalar(Math.cos(a)).addScaledVector(e, Math.sin(a)).normalize(); },
      len: (s) => L * (0.72 + 0.28 * Math.cos((s - 0.5) * 3)), n: 26, nS: 30,
    });
  }
  if (F.pect) paired(F.pect, 0.265, 0.66);
  if (F.pelv) paired({ L: 0.08, base: 0.03, a0: 22, a1: 80, out: 22, ...F.pelv }, 0.55, 0.92);
  for (const f of [].concat(F.lobes ?? [])) { const p = surf(f.t, f.up > 0 ? 0.03 : 0.97, 1); p.z = 0; const a = (f.tilt ?? 40) * D; lobe(p, V3(-Math.sin(a), f.up * Math.cos(a), 0), f.lobe, f.r, f.L, 1); }

  const cd = F.caudal;
  if (cd) {
    const y1 = P.yc(1), T = P.top(1), B = P.bot(1), au = (cd.au ?? 36) * D, al = (cd.al ?? cd.au ?? 36) * D, f = cd.f ?? 0.5, ex = cd.e ?? 1.5;
    fan({
      base: (s) => V3(-0.5 + 0.018 - 0.012 * Math.sin(Math.PI * s), y1 + lerp(T, -B, s) * 0.94, 0),
      dir: (s) => { const a = lerp(au, -al, s); return V3(-Math.cos(a), Math.sin(a), 0); },
      len: (s) => { const k = Math.abs(2 * s - 1); return cd.L * (1 - f + f * Math.pow(k, ex)) * (s < 0.5 ? lerp(1, cd.up ?? 1, k) : lerp(1, cd.lo ?? 1, k)) * (0.62 + 0.38 * ramp(s, 0.05) * ramp(1 - s, 0.05)); },
      n: cd.n ?? 34, nS: 44, nR: 12, curve: V3(-(cd.curve ?? 0.12), 0, 0), th: cd.th, ut: 0.93, uv: 0.25, wave: 0.03,
    });
  }
  // 歯
  if (b.teeth) {
    const n = b.teethN ?? 13, r = mulberry(9);
    for (const side of [1, -1]) for (const up of [1, -1]) for (let i = 0; i < n; i++) {
      const t = lerp(-b.rl * b.lower * 0.96, b.ml * 0.84, (i + 0.4 + 0.2 * r()) / n), o = surf(t, b.my - up * 0.032, side), L = b.teeth * (0.65 + r() * 0.6);
      o.z *= 0.93;
      body.tube([o, o.clone().add(V3(-L * 0.1, -up * L * 0.6, 0)), o.clone().add(V3(-L * 0.3, -up * L, 0))], [L * 0.2, L * 0.13, 0.0003], 6, () => [-1, -1]);
    }
  }
  for (const s of sp.spikes ?? []) for (const side of s.pair ? [1, -1] : [1]) {
    const o = surf(s.t, s.v, side), d = V3(s.d[0], s.d[1], s.d[2] * side).normalize(), pts = [], rad = [];
    if (!s.pair) o.z = 0;
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(o.clone().addScaledVector(d, s.L * k).add(V3(s.c?.[0] ?? 0, s.c?.[1] ?? 0, 0).multiplyScalar(k * k * s.L))); rad.push(s.r * (1 - 0.94 * k)); }
    body.tube(pts, rad, 10, () => [U(0.12), 0.9], s.flat ?? 1);
  }

  // ---- 仕上げ ----
  const girth = (Math.PI / 2) * (b.h * 0.5 + P.wid(b.p)) * (b.ey > 1.5 ? 0.8 : 1);
  const eP = surf(b.et, b.ev, 1), er = b.e;
  const info = { rl: b.rl, ml: b.ml, mv: b.my, et: b.et, ev: b.ev, er, op: b.op, seed: (sp.id.charCodeAt(0) * 7 + sp.id.charCodeAt(1) * 13 + sp.id.charCodeAt(2)) % 40, asp: girth, cols: ((sp.skin.rows ?? 18) / girth) * (sp.skin.stretch ?? 0.95) };
  const skin = bakeSkin(renderer, sp, q.skin, info), finT = bakeFin(renderer, sp, q.skin[0] >= 1024 ? 1024 : 512);
  const uni = { uPhase: { value: 0 }, uAmp: { value: 0.4 }, uFlat: { value: sp.flat ? 1 : 0 }, uCurl: { value: 0 } };
  const bg = body.build();
  // 正中線の継ぎ目で法線をそろえる
  { const n = bg.attributes.normal; for (const i of mid) { n.setZ(i, 0); const x = n.getX(i), y = n.getY(i), l = Math.hypot(x, y) || 1; n.setXY(i, x / l, y / l); } }
  const bm = new THREE.MeshPhysicalMaterial({
    map: skin.map, normalMap: skin.normal, roughnessMap: skin.orm, metalnessMap: skin.orm, aoMap: skin.orm, roughness: 1, metalness: 1,
    clearcoat: 0.85, clearcoatRoughness: 0.16, iridescence: sp.skin.iri ?? 0.25, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420], side: THREE.DoubleSide, envMapIntensity: 1.1,
  });
  deform(bm, uni);
  const fm = new THREE.MeshPhysicalMaterial({ map: finT.map, normalMap: finT.normal, roughness: 0.42, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25, transparent: true, side: THREE.DoubleSide, envMapIntensity: 1.0, alphaTest: 0.02 });
  deform(fm, uni, translucent);
  const eg = new THREE.SphereGeometry(er * 0.98, 28, 20), em = new THREE.MeshPhysicalMaterial({ map: irisTexture(sp.skin.eye ?? '#d9a441'), roughness: 0.22, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.02 });
  deform(em, uni);
  const group = new THREE.Group();
  const bmesh = new THREE.Mesh(bg, bm), fmesh = new THREE.Mesh(fins.count ? fins.build() : new THREE.BufferGeometry(), fm);
  fmesh.renderOrder = 2;
  group.add(bmesh);
  if (fins.count) group.add(fmesh);
  const geos = [bg, fmesh.geometry];
  for (const side of [1, -1]) {
    const e = 0.006, a = surf(b.et + e, b.ev, side).sub(surf(b.et - e, b.ev, side)), c = surf(b.et, b.ev + e, side).sub(surf(b.et, b.ev - e, side));
    const n = a.cross(c).normalize();
    if (n.z * side < 0) n.negate();
    const g = eg.clone(), o = eP.clone(); o.z *= side;
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), n));
    g.translate(o.x - n.x * er * 0.46, o.y - n.y * er * 0.46, o.z - n.z * er * 0.46);
    group.add(new THREE.Mesh(g, em));
    geos.push(g);
  }
  for (const m of group.children) { m.frustumCulled = false; m.castShadow = false; }
  const box = new THREE.Box3();
  for (const g of geos) { if (!g.attributes.position) continue; g.computeBoundingBox(); box.union(g.boundingBox); }
  return {
    group, uni, box, mouth: V3(0.5 + b.rl, P.yc(-b.rl), 0),
    // 材質は破棄しない：破棄するとシェーダーが捨てられ、次の魚で再コンパイルになる
    dispose() { geos.forEach((g) => g.dispose()); eg.dispose(); skin.dispose(); finT.dispose(); },
  };
}

// アンモナイト：等角螺旋の殻と、口からのびる腕
function buildAmmonite(renderer, sp, q) {
  const body = new Mesh(), soft = new Mesh(), turns = 3.35, A = turns * Math.PI * 2, k = 0.145, R0 = 0.40;
  const NU = q.fishSeg[0] * 3, NV = Math.round(q.fishSeg[1] * 0.7);
  const cen = (a) => { const r = R0 * Math.exp(k * (a - A)); return [r, r * 0.50]; };
  const end = -0.15;
  body.grid(NU, NV, (u, v) => {
    const a = u * A, [r, w] = cen(a), th = v * Math.PI * 2;
    const rib = 0.045 * Math.sin((a * 26) / 6.283 * 1.7 + 0) * smooth(0.02, 0.3, u);
    const c = Math.cos(th), s = Math.sin(th), rr = w * (1 + rib * (0.4 + 0.6 * Math.abs(s) + 0.4 * Math.max(0, c)));
    const x = r + c * rr * (c < 0 ? 0.72 : 1), z = s * rr * 0.86, ang = end - A + a;
    return [Math.cos(ang) * x, Math.sin(ang) * x, z, u, v];
  }, true);
  const [r, w] = cen(A), o = V3(Math.cos(end) * r, Math.sin(end) * r, 0), fw = V3(-Math.sin(end), Math.cos(end), 0), out = V3(Math.cos(end), Math.sin(end), 0), rnd = mulberry(3);
  // 殻口の軟体
  soft.tube([-0.10, 0, 0.05, 0.10, 0.145, 0.165].map((d) => o.clone().addScaledVector(fw, d)), [w * 0.9, w * 0.9, w * 0.88, w * 0.76, w * 0.5, 0.002], 30, (u, v) => [v * 0.98, u * 0.4], 0.84);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3, base = o.clone().addScaledVector(fw, 0.12).addScaledVector(out, Math.cos(a) * w * 0.44).add(V3(0, 0, Math.sin(a) * w * 0.42)), pts = [], rad = [], L = 0.42 + rnd() * 0.24, cu = (rnd() - 0.35) * 2.2;
    const p = base.clone(), d = fw.clone().multiplyScalar(0.55).addScaledVector(out, 0.75 + Math.cos(a) * 0.35).add(V3(0, 0, Math.sin(a) * 0.5)).normalize(), ax = V3(rnd() - 0.5, rnd() - 0.5, 1.2).normalize();
    for (let j = 0; j <= 22; j++) { const t = j / 22; pts.push(p.clone()); rad.push(0.021 * (1 - 0.92 * Math.pow(t, 0.8))); d.applyAxisAngle(ax, (cu * (0.4 + t * 1.8)) / 22); d.y -= 0.05 * (1 - t); d.normalize(); p.addScaledVector(d, L / 22); }
    soft.tube(pts, rad, 10, (u, v) => [v * 0.98 + i + 1, 0.4 + u * 0.6]);
  }
  const info = { rl: 0, ml: 0.0001, mv: -5, et: -5, ev: 0.5, er: 0.01, op: -1, seed: 5, asp: 1, cols: 26 * 1.7 * turns / 1.7 };
  const skin = bakeSkin(renderer, sp, q.skin, info);
  const uni = { uPhase: { value: 0 }, uAmp: { value: 0.25 }, uFlat: { value: 0 }, uCurl: { value: 0 } };
  const bg = body.build(), sg = soft.build();
  const bm = new THREE.MeshPhysicalMaterial({ map: skin.map, normalMap: skin.normal, roughnessMap: skin.orm, metalnessMap: skin.orm, roughness: 0.8, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 1, iridescenceIOR: 1.55, iridescenceThicknessRange: [220, 620], side: THREE.DoubleSide, envMapIntensity: 1.15 });
  const sm = new THREE.MeshPhysicalMaterial({ color: '#a4553a', roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
  sm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPhase,uAmp;varying vec2 vQ;').replace('#include <begin_vertex>', 'vec3 transformed=position;vQ=uv;{float k=max(uv.y-.4,0.)*1.6;transformed+=vec3(cos(uPhase*.5+uv.y*5.+floor(uv.x)),0.,sin(uPhase*.6+uv.y*4.+floor(uv.x)*2.))*k*k*.05;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <map_fragment>', '{float n=sin(vQ.x*76.9)*sin(vQ.y*90.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.36,.22),smoothstep(.2,.9,n)*.7);diffuseColor.rgb*=.8+.3*sin(vQ.y*46.);}');
  };
  const er = 0.043, em = new THREE.MeshPhysicalMaterial({ map: irisTexture('#e8c25a'), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 }), geos = [bg, sg], group = new THREE.Group();
  group.add(new THREE.Mesh(bg, bm), new THREE.Mesh(sg, sm));
  for (const side of [1, -1]) {
    const g = new THREE.SphereGeometry(er, 24, 18), n = V3(0, 0, side).addScaledVector(fw, 0.35).normalize(), p = o.clone().addScaledVector(fw, 0.075).add(V3(0, 0, side * w * 0.70));
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), n)); g.translate(p.x, p.y, p.z);
    group.add(new THREE.Mesh(g, em)); geos.push(g);
  }
  for (const m of group.children) m.frustumCulled = false;
  const box = new THREE.Box3();
  for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); }
  return { group, uni, box, mouth: o.clone().addScaledVector(fw, 0.2), dispose() { geos.forEach((g) => g.dispose()); skin.dispose(); } };
}
