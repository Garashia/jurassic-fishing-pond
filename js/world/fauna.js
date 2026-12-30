// 岸辺の恐竜と空の翼竜
import * as THREE from 'three';
import { U, pick } from '../core/env.js';
import { sdfMesh } from '../core/sdf.js';
import { fbm2, smooth, clamp, lerp } from '../core/noise.js';
import { height, shorePoint, HERD, STEGO as STEGO_AT } from './terrain.js';

const both = (l) => l.flatMap((p) => { const q = p.slice(); q[2] *= -1; q[6] *= -1; return [p, q]; });

const BRACHIO = [
  [2.1, 5.55, 0, 1.62, -2.5, 4.75, 0, 1.36], [1.2, 4.9, 0, 1.62, -1.4, 4.3, 0, 1.55],
  [2.9, 6.1, 0, 1.15, 4.3, 7.8, 0, 0.74], [4.3, 7.8, 0, 0.74, 5.35, 9.9, 0, 0.5], [5.35, 9.9, 0, 0.5, 6.2, 11.6, 0, 0.36],
  [6.25, 11.75, 0, 0.36, 7.25, 11.45, 0, 0.22, 0.2], [6.55, 12.02, 0, 0.17, 6.8, 11.8, 0, 0.2, 0.2],
  [-3.0, 4.85, 0, 1.05, -5.6, 4.35, 0, 0.62], [-5.6, 4.35, 0, 0.62, -8.6, 3.5, 0, 0.3], [-8.6, 3.5, 0, 0.3, -12, 2.9, 0, 0.07],
  ...both([
    [2.5, 4.9, 0.85, 0.72, 2.25, 2.9, 1.05, 0.46], [2.25, 2.9, 1.05, 0.46, 2.45, 1.0, 1.05, 0.34, 0.2], [2.45, 1.0, 1.05, 0.34, 2.5, 0.2, 1.05, 0.44, 0.2],
    [-2.4, 4.4, 0.75, 0.95, -1.95, 2.5, 0.98, 0.55], [-1.95, 2.5, 0.98, 0.55, -2.5, 1.0, 1.0, 0.35, 0.2], [-2.5, 1.0, 1.0, 0.35, -2.3, 0.2, 1.0, 0.46, 0.2],
  ]),
];
const STEGO = [
  [1.1, 1.75, 0, 0.62, -0.7, 2.15, 0, 0.86], [-0.7, 2.15, 0, 0.86, -1.9, 1.95, 0, 0.62], [0.2, 1.6, 0, 0.72, -1.0, 1.6, 0, 0.82],
  [1.4, 1.55, 0, 0.42, 2.25, 1.05, 0, 0.24], [2.25, 1.05, 0, 0.24, 2.75, 0.72, 0, 0.17, 0.12], [2.7, 0.72, 0, 0.17, 3.1, 0.55, 0, 0.09, 0.1],
  [-2.1, 1.9, 0, 0.5, -3.4, 1.6, 0, 0.27], [-3.4, 1.6, 0, 0.27, -4.9, 1.5, 0, 0.09],
  ...both([
    [1.0, 1.4, 0.42, 0.36, 0.85, 0.75, 0.6, 0.22, 0.2], [0.85, 0.75, 0.6, 0.22, 1.0, 0.1, 0.55, 0.2, 0.15],
    [-1.3, 1.7, 0.45, 0.52, -1.0, 1.05, 0.55, 0.3, 0.25], [-1.0, 1.05, 0.55, 0.3, -1.35, 0.45, 0.55, 0.18, 0.15], [-1.35, 0.45, 0.55, 0.18, -1.2, 0.1, 0.55, 0.24, 0.12],
  ]),
];

function paint(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

function hideMaterial(vertex, uni) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, pick('uTime', 'uNoiseTex'));
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime,uPh;varying vec3 vO;vec3 rotZ(vec3 p,vec2 c,float a){float s=sin(a),k=cos(a);vec2 q=p.xy-c;return vec3(c+vec2(k*q.x-s*q.y,s*q.x+k*q.y),p.z);}')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;' + vertex);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO;uniform sampler2D uNoiseTex;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{float n=texture2D(uNoiseTex,vO.xy*.23+vO.z*.1).a,k=texture2D(uNoiseTex,vO.xy*.9+vO.z*.4).b;diffuseColor.rgb*=.62+.5*n+.3*k;}');
  };
  return m;
}

const SAURO_V = /* glsl */ `
 float t=uTime*.16+uPh;
 float nk=smoothstep(2.6,11.5,position.y*.72+position.x*.55-1.6)*step(1.5,position.x);
 transformed=rotZ(transformed,vec2(3.2,6.4),(sin(t)*.16-.10+.12*sin(t*2.3))*nk);
 transformed.z+=sin(t*1.4+1.)*1.5*nk*nk;
 float hd=smoothstep(5.6,6.6,position.x)*step(10.5,position.y);transformed.y+=sin(uTime*1.9+uPh)*.05*hd;
 float tl=smoothstep(-3.,-12.,position.x);transformed.z+=sin(uTime*.55+uPh-position.x*.18)*2.1*tl*tl;transformed.y+=sin(uTime*.37+uPh)*.5*tl;
 transformed*=1.+.006*sin(uTime*.8+uPh)*smoothstep(3.,5.,position.y);`;
const STEGO_V = /* glsl */ `
 float nk=smoothstep(1.2,2.8,position.x);transformed=rotZ(transformed,vec2(1.3,1.6),(-.16+.22*sin(uTime*.21+uPh))*nk);transformed.z+=sin(uTime*.33+uPh)*.35*nk*nk;
 float tl=smoothstep(-1.9,-4.9,position.x);transformed.z+=sin(uTime*.8+uPh)*.8*tl*tl;`;

function stegoArmor() {
  // 背板は左右互い違い、尾の先に二対の棘
  const pos = [], col = [], plate = (x, y, z, h, w, lean) => {
    const o = [[0, 0], [0.5, 0.32], [0.38, 0.72], [0, 1], [-0.42, 0.66], [-0.5, 0.3]], n = o.length;
    const P = (i, s) => [x + o[i][0] * w - o[i][1] * h * 0.12, y + o[i][1] * h, z + lean * o[i][1] * h + s * 0.05 * (1 - o[i][1])];
    const c = [x, y + h * 0.45, z + lean * h * 0.45];
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const a = P(i, s), b = P((i + 1) % n, s), m = [c[0], c[1], c[2] + s * 0.07];
      pos.push(...(s > 0 ? [...a, ...b, ...m] : [...b, ...a, ...m]));
      const e = [0.30, 0.10, 0.045], k = [0.16, 0.085, 0.045];
      col.push(...e, ...e, ...k);
    }
  };
  const ridge = (x) => (x > -0.7 ? lerp(2.0, 2.95, smooth(1.7, -0.7, x)) : lerp(2.95, 1.75, smooth(-0.7, -4.0, x)));
  for (let i = 0; i < 16; i++) {
    const t = i / 15, x = lerp(1.75, -3.7, t), s = i % 2 ? 1 : -1, k = Math.sin(Math.PI * Math.pow(t, 0.85) * 0.92 + 0.12);
    plate(x, ridge(x) - 0.14, s * 0.1, 0.18 + 0.82 * k, 0.2 + 0.68 * k, s * 0.16);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const list = [g];
  for (const [x, dx] of [[-4.2, -0.1], [-4.6, -0.3]]) for (const s of [-1, 1]) {
    const c = new THREE.ConeGeometry(0.055, 0.75, 7);
    c.translate(0, 0.37, 0);
    c.rotateX(s * 1.05);
    c.rotateZ(0.5 - dx);
    c.translate(x, 1.55, 0);
    const u = c.toNonIndexed();
    u.deleteAttribute('uv'); u.deleteAttribute('normal');
    u.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(u.attributes.position.count * 3).fill(0.32), 3));
    list.push(u);
  }
  const n = list.reduce((a, b) => a + b.attributes.position.count, 0), P = new Float32Array(n * 3), C = new Float32Array(n * 3);
  let o = 0;
  for (const l of list) { P.set(l.attributes.position.array, o); C.set(l.attributes.color.array, o); o += l.attributes.position.array.length; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeVertexNormals();
  return out;
}

// ランフォリンクス：細長い翼と、先が菱形の長い尾
function pterosaur() {
  const pos = [], col = [], idx = [];
  const grid = (nu, nv, f, c) => {
    const b = pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      pos.push(...f(i / nu, j / nv)); col.push(...c(i / nu, j / nv));
      if (i < nu && j < nv) { const p = b + i * (nv + 1) + j; idx.push(p, p + 1, p + nv + 1, p + 1, p + nv + 2, p + nv + 1); }
    }
  };
  const body = [[0.46, 0.002], [0.40, 0.012], [0.30, 0.018], [0.24, 0.035], [0.19, 0.042], [0.13, 0.03], [0.08, 0.05], [-0.02, 0.066], [-0.12, 0.045], [-0.2, 0.016], [-0.5, 0.008], [-0.72, 0.006]];
  grid(body.length - 1, 8, (u, v) => { const [x, r] = body[Math.round(u * (body.length - 1))], a = v * Math.PI * 2; return [x, Math.cos(a) * r, Math.sin(a) * r]; }, (u, v) => (Math.cos(v * 6.283) > 0 ? [0.055, 0.040, 0.030] : [0.30, 0.25, 0.19]));
  grid(4, 1, (u, v) => [-0.66 - u * 0.24, (v - 0.5) * 0.15 * Math.sin(Math.PI * Math.pow(u, 0.8)), 0], () => [0.28, 0.10, 0.04]);
  for (const s of [-1, 1]) grid(14, 3, (u, v) => {
    const lead = 0.09 + 0.10 * Math.sin(Math.min(1, u * 2.4) * Math.PI * 0.5) - 0.42 * Math.pow(Math.max(0, u - 0.3), 1.35);
    const ch = 0.24 * Math.pow(1 - u, 0.65) + 0.004;
    return [lead - v * ch, 0.03 - 0.02 * v, s * (0.03 + u * 0.92)];
  }, (u, v) => (v < 0.2 ? [0.07, 0.045, 0.03] : [0.20, 0.115, 0.065]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Fauna {
  constructor(q) {
    this.group = new THREE.Group();
    const cell = q.dinoCell;
    const bg = sdfMesh(BRACHIO, [-12.4, -0.35, -2.6], [7.9, 12.8, 2.6], cell, 0.7);
    paint(bg, (x, y, z, ny) => {
      const n = fbm2(x * 0.7, y * 0.7 + z, 4), st = smooth(0.1, 0.35, Math.sin(x * 2.1 + n * 4) * 0.5 + n) * smooth(-0.1, 0.6, ny + n * 0.3);
      let c = mix3([0.215, 0.165, 0.105], [0.060, 0.052, 0.030], clamp(smooth(-0.6, 0.55, ny + n * 0.5)));
      c = mix3(c, [0.022, 0.018, 0.012], st * 0.75);
      return y < 0.45 ? mix3(c, [0.07, 0.06, 0.045], 0.6) : c;
    });
    const place = (ang, s, scale, face, ph) => {
      const mat = hideMaterial(SAURO_V, { uPh: { value: ph } }), m = new THREE.Mesh(bg, mat);
      const [x, z] = shorePoint(ang, s);
      m.position.set(x, height(x, z) - 0.1, z);
      m.scale.setScalar(scale);
      m.rotation.y = face;
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    for (const h of HERD) place(...h);

    const sg = sdfMesh(STEGO, [-5.1, -0.2, -1.4], [3.4, 3.3, 1.4], cell * 0.5, 0.3);
    paint(sg, (x, y, z, ny) => { const n = fbm2(x * 1.6, y * 1.6 + z * 2, 4); return mix3([0.23, 0.165, 0.085], [0.075, 0.062, 0.035], clamp(smooth(-0.4, 0.5, ny + n * 0.9))); });
    const sm = hideMaterial(STEGO_V, { uPh: { value: 1 } });
    const st = new THREE.Group();
    for (const g of [sg, stegoArmor()]) { const m = new THREE.Mesh(g, sm); m.castShadow = m.receiveShadow = true; st.add(m); }
    // 左岸で水を飲む
    const best = shorePoint(...STEGO_AT);
    st.position.set(best[0], height(best[0], best[1]) - 0.05, best[1]);
    st.rotation.y = -0.45;
    st.scale.setScalar(1.25);
    this.group.add(st);

    const pg = pterosaur();
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    pm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, pick('uTime'));
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          {float ph=instanceMatrix[3].w*0.+float(gl_InstanceID)*1.7;float gl=smoothstep(-.1,.5,sin(uTime*.31+ph*2.));float sp=abs(position.z);float w=uTime*7.+ph;
           float a=(sin(w)*.62+.10)*gl+.16*(1.-gl);float b=(sin(w-1.1)*.55)*gl+.05;float in_=min(sp,.38),ou=max(sp-.38,0.);
           float sz=sign(position.z);if(sp>.03){transformed.z=sz*(cos(a)*in_+cos(a+b)*ou);transformed.y+=sin(a)*in_+sin(a+b)*ou;}transformed.y-=sin(w)*.025*gl;}`);
    };
    this.pt = new THREE.InstancedMesh(pg, pm, 7);
    this.pt.frustumCulled = false;
    this.group.add(this.pt);
    this.o = new THREE.Object3D();
    this.update(0);
  }

  update() {
    const t = U.uTime.value, o = this.o;
    for (let i = 0; i < 7; i++) {
      const near = i < 3, R = near ? 17 + i * 6 : 48 + i * 11, sp = (near ? 0.17 : 0.075) * (i % 2 ? -1 : 1) * (1 - i * 0.03), a = t * sp + i * 2.3;
      const cx = near ? -3 + i * 5 : 8 - i * 6, cz = near ? -30 - i * 7 : -80 - i * 8, y = (near ? 9 + i * 2.3 : 22 + i * 4) + Math.sin(t * 0.33 + i * 2) * (near ? 1.7 : 4);
      o.position.set(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R * 0.7);
      const vx = -Math.sin(a) * Math.sign(sp), vz = Math.cos(a) * 0.7 * Math.sign(sp);
      o.rotation.set(0, Math.atan2(-vz, vx), 0);
      o.rotateX(0.42 * Math.sign(sp));
      o.rotateZ(Math.cos(t * 0.33 + i * 2) * 0.12);
      o.scale.setScalar(near ? 1.15 : 1.9);
      o.updateMatrix();
      this.pt.setMatrixAt(i, o.matrix);
    }
    this.pt.instanceMatrix.needsUpdate = true;
  }
}
