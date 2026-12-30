// ジュラ紀の植生（草はまだ地球に無いので、下草はすべてシダ・トクサ・ソテツ類）
import * as THREE from 'three';
import { pick } from '../core/env.js';
import { mulberry, fbm2, smooth, lerp } from '../core/noise.js';
import { height, slope, shoreDist, shorePoint, HERD, STEGO } from './terrain.js';

// ---- 葉のテクスチャ ------------------------------------------------------
// 形（アルファ）と色を別々に描いてから合成し、縁の黒ずみを防ぐ
function leafTexture(W, H, drawMask, colorAt, seed) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c.getContext('2d', { willReadFrequently: true });
  };
  const m = mk();
  m.fillStyle = '#fff'; m.strokeStyle = '#fff'; m.lineCap = 'round'; m.lineJoin = 'round';
  const s = mk(); // 明暗
  s.fillStyle = '#808080'; s.fillRect(0, 0, W, H); s.lineCap = 'round';
  drawMask(m, s, mulberry(seed));
  const a = m.getImageData(0, 0, W, H).data, b = s.getImageData(0, 0, W, H).data;
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4;
      const c = colorAt(x / W, 1 - y / H, b[i] / 255);
      out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = a[i + 3];
    }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const mixc = (a, b, t) => a.map((v, i) => Math.max(0, Math.min(255, v + (b[i] - v) * t)));

function leaflet(g, s, x, y, ang, len, w, shade) {
  for (const [c, k] of [[g, 0], [s, 1]]) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(0, -w * 0.35);
    c.quadraticCurveTo(len * 0.45, -w, len, 0);
    c.quadraticCurveTo(len * 0.45, w, 0, w * 0.35);
    c.closePath();
    if (k) {
      const v = Math.round(255 * shade), gr = c.createLinearGradient(0, -w, 0, w);
      gr.addColorStop(0, `rgb(${v + 26},${v + 26},${v + 26})`);
      gr.addColorStop(0.5, `rgb(${v - 30},${v - 30},${v - 30})`);
      gr.addColorStop(1, `rgb(${v},${v},${v})`);
      c.fillStyle = gr;
    }
    c.fill();
    c.restore();
  }
}
const stem = (g, s, pts, w) => {
  for (const [c, col] of [[g, '#fff'], [s, '#f0f0f0']]) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
    c.stroke();
  }
};

function makeTextures(S) {
  const W = S / 2, H = S;
  const green = (base, tip, stemC) => (u, v, sh) => {
    const c = mixc(base, tip, v * 0.8);
    const k = 0.45 + sh * 1.1;
    return sh > 0.92 ? stemC : c.map((x) => Math.min(255, x * k));
  };
  return {
    // 二回羽状のシダ
    fern: leafTexture(W, H, (g, s, r) => {
      const n = 26;
      stem(g, s, [[W / 2, H], [W / 2, H * 0.02]], W * 0.014);
      for (let i = 0; i < n; i++) {
        const t = i / n, y = H * (0.95 - t * 0.93);
        const L = W * 0.49 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.17)), 0.75) * (1 - t * 0.25);
        for (const d of [-1, 1]) {
          const a = -0.34 - t * 0.35, m = 13;
          const yy = y + (d > 0 ? H * 0.012 : 0);
          stem(g, s, [[W / 2, yy], [W / 2 + d * Math.cos(a) * L, yy + Math.sin(a) * L]], W * 0.006);
          for (let j = 1; j <= m; j++) {
            const q = j / m, px = W / 2 + d * Math.cos(a) * L * q, py = yy + Math.sin(a) * L * q;
            const l = H * 0.0215 * (1 - q * 0.72) * (0.85 + r() * 0.3) * (0.6 + 0.4 * Math.min(1, L / (W * 0.3)));
            for (const e of [-1, 1]) leaflet(g, s, px, py, a * (d > 0 ? 1 : -1) + (d > 0 ? 0 : Math.PI) + e * 1.12, l * 1.25, l * 0.34, 0.42 + r() * 0.22);
          }
        }
      }
    }, green([44, 74, 24], [104, 134, 44], [104, 92, 46]), 1),
    // 一回羽状の硬い葉（ソテツ・ベネチテス類）
    cycad: leafTexture(W, H, (g, s, r) => {
      stem(g, s, [[W / 2, H], [W / 2, H * 0.03]], W * 0.022);
      const n = 46;
      for (let i = 0; i < n; i++) {
        const t = i / n, y = H * (0.93 - t * 0.9), L = W * 0.48 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)), 0.6);
        for (const d of [-1, 1]) leaflet(g, s, W / 2, y, d > 0 ? -0.5 - t * 0.5 : Math.PI + 0.5 + t * 0.5, L * (0.94 + r() * 0.1), H * 0.0066, 0.44 + r() * 0.2);
      }
    }, green([36, 68, 40], [92, 124, 58], [128, 118, 58]), 2),
    // ナンヨウスギの枝
    conifer: leafTexture(W, H, (g, s, r) => {
      stem(g, s, [[W / 2, H], [W / 2, H * 0.05]], W * 0.03);
      const twig = (x, y, a, L, dep) => {
        const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
        stem(g, s, [[x, y], [ex, ey]], W * 0.011);
        const n = Math.floor(L / (H * 0.0075));
        for (let i = 0; i < n; i++) {
          const q = i / n, l = H * 0.018 * (1 - q * 0.4);
          for (const e of [-1, 1]) leaflet(g, s, x + (ex - x) * q, y + (ey - y) * q, a + e * (0.85 + r() * 0.3), l, l * 0.17, 0.34 + r() * 0.3);
        }
        if (dep) for (let i = 1; i < 5; i++) for (const e of [-1, 1]) twig(x + (ex - x) * i / 5.4, y + (ey - y) * i / 5.4, a + e * 0.75, L * 0.36 * (1 - i * 0.1), 0);
      };
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        for (const d of [-1, 1]) twig(W / 2, H * (0.94 - t * 0.84), -Math.PI / 2 + d * (0.98 - t * 0.35), W * 0.52 * Math.sin(Math.PI * (0.24 + t * 0.66)), 1);
      }
      twig(W / 2, H * 0.3, -Math.PI / 2, H * 0.27, 0);
    }, green([30, 54, 27], [74, 100, 42], [84, 66, 44]), 3),
    // トクサ
    horsetail: leafTexture(W / 2, H, (g, s, r) => {
      const w = W / 2;
      stem(g, s, [[w / 2, H], [w / 2, H * 0.03]], w * 0.085);
      for (let i = 1; i < 13; i++) {
        const y = H * (1 - i / 13.2), k = 1 - i / 15;
        s.strokeStyle = '#303030'; s.lineWidth = H * 0.006;
        s.beginPath(); s.moveTo(w * 0.44, y); s.lineTo(w * 0.56, y); s.stroke();
        for (let j = 0; j < 7; j++) for (const d of [-1, 1]) {
          const L = w * 0.47 * k * (0.55 + r() * 0.45), a = 0.25 + j * 0.13;
          for (const c of [g, s]) {
            const v = 105 + r() * 60;
            c.strokeStyle = c === g ? '#fff' : `rgb(${v},${v},${v})`;
            c.lineWidth = w * 0.017;
            c.beginPath(); c.moveTo(w / 2, y);
            c.quadraticCurveTo(w / 2 + d * L * 0.6, y - Math.sin(a) * L * 0.25, w / 2 + d * L * Math.cos(a * 0.4), y - Math.sin(a) * L * 1.25);
            c.stroke();
          }
        }
      }
    }, green([38, 66, 28], [88, 112, 48], [74, 96, 44]), 4),
  };
}

// ---- 形状 -----------------------------------------------------------------
class Mesher {
  constructor() { this.p = []; this.n = []; this.uv = []; this.b = []; this.i = []; }
  get count() { return this.p.length / 3; }
  // 付け根 o から方位 az・仰角 el へ伸び、droop で垂れる葉
  frond(o, az, el, len, wid, droop, segs, { fold = 0.25, twist = 0, bend0 = 0, crown = null } = {}) {
    const base = this.count, dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), side0 = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
    const p = o.clone(), up = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3(), v = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let j = 0; j <= segs; j++) {
      const q = j / segs, a = el - droop * q * q;
      t.copy(dir).multiplyScalar(Math.cos(a)); t.y = Math.sin(a);
      if (j) p.addScaledVector(t, len / segs);
      up.crossVectors(side0, t).negate();
      if (up.y < 0 && Math.abs(a) < 1.5) up.negate();
      side.copy(side0).applyAxisAngle(t, twist * q);
      up.applyAxisAngle(t, twist * q);
      for (const s of [-1, 0, 1]) {
        v.copy(p).addScaledVector(side, (s * wid) / 2).addScaledVector(up, -Math.abs(s) * fold * wid * 0.5);
        this.p.push(v.x, v.y, v.z);
        nn.copy(up).addScaledVector(side, s * fold * 0.9);
        if (crown) nn.lerp(v.clone().sub(crown).normalize(), 0.45);
        nn.normalize();
        this.n.push(nn.x, nn.y, nn.z);
        this.uv.push(0.5 + s * 0.5, 0.004 + q * 0.99);
        this.b.push(bend0 + (1 - bend0) * q * q);
      }
      if (j) for (const k of [0, 1]) {
        const a0 = base + (j - 1) * 3 + k, b0 = a0 + 3;
        this.i.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      }
    }
  }
  tube(pts, radii, sides, vScale = 1, bend = () => 0) {
    const base = this.count, d = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
    let L = 0;
    pts.forEach((c, j) => {
      d.copy(pts[Math.min(j + 1, pts.length - 1)]).sub(pts[Math.max(j - 1, 0)]).normalize();
      X.set(1, 0, 0.01).cross(d).normalize();
      Y.crossVectors(d, X);
      if (j) L += c.distanceTo(pts[j - 1]);
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), r = radii[j];
        const n = X.clone().multiplyScalar(x).addScaledVector(Y, y);
        this.p.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r);
        this.n.push(n.x, n.y, n.z);
        this.uv.push((k / sides) * 2, L * vScale);
        this.b.push(bend(j / (pts.length - 1)));
        if (j && k < sides) {
          const p = base + (j - 1) * (sides + 1) + k, q = p + sides + 1;
          this.i.push(p, p + 1, q, p + 1, q + 1, q);
        }
      }
    });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aBend', new THREE.Float32BufferAttribute(this.b, 1));
    g.setIndex(this.i);
    return g;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- 材質 -----------------------------------------------------------------
const WIND = /* glsl */ `
#ifdef USE_INSTANCING
 vec3 wo=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float isc=length(instanceMatrix[1].xyz);
#else
 vec3 wo=vec3(0.);float isc=1.;
#endif
 {float g=.5+.5*sin(uTime*.45+wo.x*.06+wo.z*.045);float a=aBend*uWind*(.35+.65*g);
  transformed.x+=sin(uTime*1.3+wo.x*.7+position.y*.6+position.z*1.3)*a*.085;transformed.z+=cos(uTime*1.07+wo.z*.6+position.x*1.1)*a*.07;
  transformed.y+=sin(uTime*2.7+wo.x+position.x*2.+position.z*2.)*a*.035;transformed.x+=a*g*.09;}`;

function leafMaterial(map, { trans = 0.9, rough = 0.55, cut = 0.42, mip = 0.24, a2c = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0, side: THREE.DoubleSide, alphaTest: cut, envMapIntensity: 0.85 });
  m.alphaToCoverage = a2c;
  const u = { ...pick('uTime', 'uWind', 'uSunCol'), uTrans: { value: trans }, uMip: { value: mip } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBend;uniform float uTime,uWind;varying float vH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WIND + '\nvH=aBend;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTrans,uMip;varying float vH;')
      .replace('#include <alphatest_fragment>', /* glsl */ `
        {vec2 tx=vMapUv*vec2(textureSize(map,0));float md=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx)))));
         diffuseColor.a*=1.+md*uMip;
         #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(fwidth(diffuseColor.a),1e-4)+.5,0.,1.);if(diffuseColor.a<.01)discard;
         #else
          if(diffuseColor.a<alphaTest)discard;diffuseColor.a=1.;
         #endif
        }`)
      // 逆光で葉が透ける
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        {vec3 L=directionalLights[0].direction;float sh=1.;
         #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
          sh=receiveShadow?getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]):1.;
         #endif
         float th=clamp(dot(-normal,L)*.7+.3,0.,1.)*.55+pow(clamp(dot(normalize(vViewPosition),-L),0.,1.),5.)*1.1;
         vec3 tc=diffuseColor.rgb*vec3(1.35,1.25,.45);
         reflectedLight.directDiffuse+=directionalLights[0].color*tc*th*uTrans*mix(.25,1.,sh)*RECIPROCAL_PI*1.6;}
        #endif`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=.42+.58*vH;reflectedLight.indirectSpecular*=.3+.5*vH;');
  };
  return m;
}

function barkMaterial(T, tint = 0xffffff) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tB: { value: T.bark.color }, tN: { value: T.bark.normal }, ...pick('uTime', 'uWind') });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBend;uniform float uTime,uWind;varying vec2 vB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv;' + WIND);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tB,tN;varying vec2 vB;')
      .replace('#include <map_fragment>', '{vec3 c=texture2D(tB,vB).rgb;diffuseColor.rgb*=c*c;}')
      .replace('#include <normal_fragment_maps>', `{vec2 b=(texture2D(tN,vB).xy*2.-1.)*1.2;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec2 ux=dFdx(vB),uy=dFdy(vB);
        vec3 t=px*uy.y-py*ux.y,bt=-px*uy.x+py*ux.x;float q=inversesqrt(max(max(dot(t,t),dot(bt,bt)),1e-12));normal=normalize(normal+t*q*b.x*faceDirection+bt*q*b.y*faceDirection);}`);
  };
  m.defines = { ...m.defines, USE_UV: 1 };
  return m;
}

// ---- 植物の設計図 -----------------------------------------------------------
function treeFern(r, lod) {
  const leaf = new Mesher(), wood = new Mesher(), H = 3.6 + r() * 2.2, lean = (r() - 0.5) * 0.9;
  const pts = [], rad = [], N = lod ? 3 : 8;
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push(V(lean * t * t, H * t - 0.3 * (1 - t), lean * 0.4 * t * t)); rad.push(lerp(0.24, 0.115, Math.pow(t, 0.7)) * (1 + 0.5 * Math.max(0, 0.12 - t) * 8 * 0.4)); }
  wood.tube(pts, rad, lod ? 5 : 9, 0.75, (t) => t * 0.1);
  const top = pts[N], crown = V(top.x, top.y - 1.2, top.z), n = lod ? 9 : 19;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 * 2.618 + r() * 0.3, k = i / n;
    leaf.frond(top.clone(), a, 1.12 - k * 0.95 + r() * 0.12, 2.5 + r() * 0.7, 1.02, 1.25 + k * 0.55, lod ? 3 : 7, { fold: 0.2, twist: (r() - 0.5) * 0.5, crown });
  }
  return { leaf: leaf.build(), wood: wood.build() };
}
function groundFern(r, lod) {
  const leaf = new Mesher(), n = lod ? 7 : 12;
  for (let i = 0; i < n; i++) leaf.frond(V(0, -0.05, 0), (i / n) * Math.PI * 2 + r() * 0.6, 0.95 + r() * 0.35 - (i % 3) * 0.2, 0.85 + r() * 0.45, 0.4, 1.3 + r() * 0.5, lod ? 3 : 6, { twist: (r() - 0.5) * 0.6 });
  return { leaf: leaf.build() };
}
function cycad(r, lod) {
  const leaf = new Mesher(), wood = new Mesher(), H = 0.35 + r() * 1.1, n = lod ? 12 : 26, pts = [], rad = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(V(0, H * t - 0.25, 0)); rad.push(0.24 * (1 + 0.35 * Math.sin(t * Math.PI)) * (t > 0.9 ? 0.75 : 1)); }
  wood.tube(pts, rad, 9, 0.9);
  for (let i = 0; i < n; i++) { const k = i / n; leaf.frond(V(0, H - 0.3, 0), i * 2.399, 1.35 - k * 1.15 + r() * 0.1, 1.35 + r() * 0.4, 0.36, 0.75 + k * 0.4, lod ? 3 : 6, { fold: 0.5 }); }
  return { leaf: leaf.build(), wood: wood.build() };
}
// 傘状の樹冠をもつナンヨウスギ
function araucaria(r, lod) {
  const leaf = new Mesher(), wood = new Mesher(), H = 17 + r() * 7, N = lod ? 4 : 10, pts = [], rad = [], lean = (r() - 0.5) * 1.6;
  const at = (t) => V(lean * t * t, H * t - 0.6 * (1 - t), lean * 0.5 * Math.sin(t * 2));
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push(at(t)); rad.push(lerp(0.46, 0.08, t) * (1 + 0.6 * Math.exp(-t * 26))); }
  wood.tube(pts, rad, lod ? 5 : 10, 0.35, (t) => t * 0.15);
  const start = 0.40 + r() * 0.2, tiers = lod ? 9 : 17;
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1), t = lerp(start, 0.985, k), o = at(t), nb = lod ? 5 : 8;
    const L = (2.6 + 2.5 * Math.sin(Math.PI * (0.18 + k * 0.72))) * (1 - k * 0.34);
    for (let j = 0; j < nb; j++) {
      if (r() < 0.14) continue;
      const a = (j / nb) * Math.PI * 2 + i * 1.3 + r() * 0.6, up = lerp(-0.18, 0.62, k * k) + r() * 0.16;
      const crown = o.clone().add(V(0, -1.6, 0)), l = L * (0.72 + r() * 0.45);
      leaf.frond(o.clone(), a, up, l, l * (lod ? 0.40 : 0.33), -0.5 + r() * 0.25, lod ? 1 : 3, { fold: 0.3, twist: (r() - 0.5) * 0.9, bend0: 0.1, crown });
      if (!lod) leaf.frond(o.clone().add(V(Math.cos(a) * l * 0.35, Math.sin(up) * l * 0.35, Math.sin(a) * l * 0.35)), a + (r() < 0.5 ? 0.6 : -0.6), up + 0.1, l * 0.6, l * 0.24, -0.5, 2, { fold: 0.3, twist: (r() - 0.5) * 0.9, bend0: 0.3, crown });
    }
  }
  return { leaf: leaf.build(), wood: wood.build() };
}
function horsetail(r) {
  const leaf = new Mesher(), n = 13;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.55, h = 1.1 + r() * 1.3, o = V(Math.cos(a) * d, -0.7, Math.sin(a) * d);
    for (const k of [0, 1.57]) leaf.frond(o.clone(), a + k, 1.5 - r() * 0.1, h + 0.7, 0.26, 0.12, 3, { fold: 0 });
  }
  return { leaf: leaf.build() };
}

// ---- 配置 -----------------------------------------------------------------
export function buildFlora(T, q) {
  const group = new THREE.Group(), r = mulberry(20240152), tex = makeTextures(q.leafTex), a2c = q.samples > 0;
  const mats = {
    fern: leafMaterial(tex.fern, { trans: 1.0, a2c }), cycad: leafMaterial(tex.cycad, { trans: 0.6, rough: 0.38, a2c }),
    conifer: leafMaterial(tex.conifer, { trans: 0.45, rough: 0.6, cut: 0.4, mip: 0.1, a2c }), horsetail: leafMaterial(tex.horsetail, { trans: 0.8, a2c }),
    bark: barkMaterial(T, 0xffffff),
  };
  const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color(), eul = new THREE.Euler();
  const put = (design, mat, list, { shadow = true, layer = 0 } = {}) => {
    if (!list.length) return;
    for (const [part, m] of [['leaf', mats[mat]], ['wood', mats.bark]]) {
      if (!design[part]) continue;
      const im = new THREE.InstancedMesh(design[part], m, list.length);
      list.forEach((o, i) => {
        qt.setFromEuler(eul.set(o.tx ?? 0, o.ry, o.tz ?? 0));
        im.setMatrixAt(i, mtx.compose(V(o.x, o.y, o.z), qt, sc.setScalar(o.s)));
        if (part === 'leaf') im.setColorAt(i, col.setHSL(0.24 + o.h * 0.05, 0.46, (0.56 + o.l * 0.24) * (layer ? 0.74 : 1)));
      });
      im.castShadow = shadow && q.shadow > 0;
      im.receiveShadow = shadow;
      im.layers.set(layer);
      im.frustumCulled = false;
      group.add(im);
    }
  };
  const spot = (x, z, s, extra = 0) => ({ x, z, y: height(x, z) - extra, s, ry: r() * 6.283, h: r() - 0.5 + fbm2(x * 0.05, z * 0.05, 3), l: r() - 0.5, tx: (r() - 0.5) * 0.12, tz: (r() - 0.5) * 0.12 });
  // 条件に合う点を拾う。視野の外（背後）には置かない
  const clear = [...HERD.map((h) => [...shorePoint(h[0], h[1]), 7 * h[2]]), [...shorePoint(...STEGO), 5.5], [...shorePoint(STEGO[0] + 1, -1), 5]];
  const scatter = (n, gen, ok, make, tries = 26) => {
    const out = [];
    for (let i = 0; i < n * tries && out.length < n; i++) {
      const [x, z] = gen();
      if (z > 13 && Math.abs(x) < 60) continue;
      if (Math.abs(x) < 2.6 && z > 1) continue;
      if (clear.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr)) continue;
      const s = shoreDist(x, z);
      if (ok(x, z, s)) out.push(make(x, z, s));
    }
    return out;
  };
  const split = (list, k) => Array.from({ length: k }, (_, i) => list.filter((_, j) => j % k === i));
  const D = q.flora;
  // 桟橋から見て夕日と月が昇る隙間
  const inGap = (x, z) => { const a = Math.atan2(x, 7.5 - z) * 57.3; return a > 4.5 + 1.5 * fbm2(z * 0.1, 0, 2) && a < 17; };
  const near = () => { const a = (r() - 0.5) * 4.6, d = 4 + r() * r() * 34; return [Math.sin(a) * d, 7 - Math.cos(a) * d]; };
  const ring = (d0, d1) => () => { const a = (r() - 0.5) * 4.9, d = lerp(d0, d1, Math.pow(r(), 0.8)); return [Math.sin(a) * d, -30 - Math.cos(a) * d]; };

  // 手前の下草
  split(scatter(Math.round(420 * D), near, (x, z, s) => s > 0.35 && s < 16 && slope(x, z) < 1.25, (x, z) => spot(x, z, 0.75 + r() * 0.95)), 3).forEach((l, i) => put(groundFern(mulberry(50 + i)), 'fern', l));
  // 岸全体の下草
  split(scatter(Math.round(1500 * D), ring(24, 82), (x, z, s) => s > 1.2 && s < 26 && slope(x, z) < 1.5, (x, z) => spot(x, z, 1.1 + r() * 1.5)), 2).forEach((l, i) => put(groundFern(mulberry(70 + i), true), 'fern', l, { layer: 1 }));
  // 木生シダ
  split(scatter(Math.round(46 * D), near, (x, z, s) => s > 1.0 && s < 13 && slope(x, z) < 1.1, (x, z) => spot(x, z, 0.75 + r() * 0.5)), 3).forEach((l, i) => put(treeFern(mulberry(90 + i)), 'fern', l));
  split(scatter(Math.round(280 * D), ring(30, 88), (x, z, s) => s > 2.5 && s < 34 && slope(x, z) < 1.2, (x, z) => spot(x, z, 0.8 + r() * 0.65)), 2).forEach((l, i) => put(treeFern(mulberry(110 + i), true), 'fern', l));
  // ソテツ・ベネチテス類
  split(scatter(Math.round(60 * D), near, (x, z, s) => s > 0.8 && s < 12 && slope(x, z) < 1.0, (x, z) => spot(x, z, 0.75 + r() * 0.6)), 2).forEach((l, i) => put(cycad(mulberry(130 + i)), 'cycad', l));
  put(cycad(mulberry(140), true), 'cycad', scatter(Math.round(240 * D), ring(30, 80), (x, z, s) => s > 2.2 && s < 24 && slope(x, z) < 1.2, (x, z) => spot(x, z, 1 + r() * 0.9)), { layer: 1 });
  // トクサの群落（浅瀬から汀）
  const clump = (x, z) => fbm2(x * 0.22 + 5, z * 0.22, 3) > 0.02;
  split([
    ...scatter(Math.round(110 * D), near, (x, z, s) => s > -1.5 && s < 0.7 && clump(x, z) && Math.abs(x) > 6, (x, z) => spot(x, z, 0.75 + r() * 0.5)),
    ...scatter(Math.round(230 * D), ring(26, 60), (x, z, s) => s > -1.6 && s < 0.8 && clump(x, z), (x, z) => spot(x, z, 0.9 + r() * 0.8)),
  ], 2).forEach((l, i) => put(horsetail(mulberry(150 + i)), 'horsetail', l, { shadow: i === 0 }));
  // ナンヨウスギの森
  split(scatter(Math.round(30 * D), ring(30, 62), (x, z, s) => s > 5 && s < 22 && !inGap(x, z) && slope(x, z) < 1.0, (x, z) => spot(x, z, 0.72 + r() * 0.45)), 2).forEach((l, i) => put(araucaria(mulberry(170 + i)), 'conifer', l));
  split(scatter(Math.round(760 * D), ring(48, 200), (x, z, s) => s > 9 && s < 130 && !inGap(x, z) && slope(x, z) < 1.4 && fbm2(x * 0.02, z * 0.02 + 3, 3) > -0.22, (x, z, s) => spot(x, z, 0.62 + r() * 0.55 + smooth(20, 90, s) * 0.2)), 3).forEach((l, i) => put(araucaria(mulberry(190 + i), true), 'conifer', l, { shadow: false }));
  return group;
}
