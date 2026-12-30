// 桟橋・ランタン・釣り竿・糸・浮き
import * as THREE from 'three';
import { U, pick } from '../core/env.js';
import { mulberry, lerp } from '../core/noise.js';
import { height } from './terrain.js';

export const DECK = 0.78;

function woodMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tW: { value: T.wood.color }, tN: { value: T.wood.normal } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;varying float vWy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv;vWy=(modelMatrix*vec4(position,1.)).y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tW,tN;varying vec2 vB;varying float vWy;float gR;')
      .replace('#include <map_fragment>', '{vec3 c=texture2D(tW,vB).rgb;diffuseColor.rgb*=c*c*1.15;float wet=smoothstep(.34,.10,vWy);diffuseColor.rgb*=mix(1.,.42,wet);gR=mix(texture2D(tN,vB).z,.25,wet);}')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>', `{vec2 b=(texture2D(tN,vB).xy*2.-1.)*1.3;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec2 ux=dFdx(vB),uy=dFdy(vB);
        vec3 t=px*uy.y-py*ux.y,bt=-px*uy.x+py*ux.x;float q=inversesqrt(max(max(dot(t,t),dot(bt,bt)),1e-12));normal=normalize(normal+t*q*b.x+bt*q*b.y);}`)
      .replace('#include <aomap_fragment>', 'float ao=texture2D(tN,vB).w;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao;');
  };
  return m;
}

export class Pier {
  constructor(T) {
    this.group = new THREE.Group();
    const r = mulberry(77), pos = [], nor = [], uv = [], col = [], idx = [];
    const add = (g, m, uvf, c) => {
      const b = pos.length / 3, p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) {
        const l = v.fromBufferAttribute(p, i).clone();
        const nn = new THREE.Vector3().fromBufferAttribute(n, i);
        uv.push(...uvf(l, nn, g.attributes.uv, i));
        v.applyMatrix4(m); pos.push(v.x, v.y, v.z);
        nn.applyMatrix3(nm).normalize(); nor.push(nn.x, nn.y, nn.z);
        col.push(c, c, c);
      }
      for (const i of g.index.array) idx.push(b + i);
    };
    const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const W = 2.3, Z0 = 3.1, Z1 = 15;
    // 踏み板
    for (let z = Z0; z < Z1; ) {
      const d = 0.17 + r() * 0.05, w = W + (r() - 0.5) * 0.16, o = r() * 9, v0 = r();
      const g = new THREE.BoxGeometry(w, 0.05, d, 10, 1, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { // 角の欠けと反り
        const x = p.getX(i), e = Math.abs(x) > w / 2 - 0.01 ? (r() - 0.5) * 0.035 : 0;
        p.setX(i, x + e); p.setY(i, p.getY(i) + (Math.abs(p.getZ(i)) > d / 2 - 0.01 && p.getY(i) > 0 ? -0.006 : 0) + Math.sin(x * 2 + o) * 0.004);
      }
      g.computeVertexNormals();
      add(g, M((r() - 0.5) * 0.05, DECK + (r() - 0.5) * 0.012, z + d / 2, (r() - 0.5) * 0.03, (r() - 0.5) * 0.025, (r() - 0.5) * 0.008), (l, n) => [(l.x + o) * 0.42, v0 + (Math.abs(n.y) > 0.5 ? l.z : l.y) * 0.9], 0.72 + r() * 0.5);
      z += d + 0.012 + r() * 0.012;
    }
    // 桁
    for (const x of [-0.92, 0.92]) add(new THREE.BoxGeometry(0.13, 0.17, Z1 - Z0 - 0.25), M(x, DECK - 0.115, (Z0 + Z1) / 2 + 0.05), (l, n) => [l.z * 0.42, l.x + l.y], 0.6);
    // 杭
    const posts = [];
    for (const z of [3.35, 6.6, 9.9, 13.2]) for (const x of [-1.16, 1.16]) {
      const y0 = height(x, z) - 0.8, top = DECK + (z < 4 ? (x < 0 ? 1.28 : 0.62) : 0.10 + r() * 0.12), h = top - y0;
      const g = new THREE.CylinderGeometry(0.082, 0.105, h, 14, 8);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.05 * Math.sin(a * 3 + p.getY(i) * 2 + z); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.computeVertexNormals();
      add(g, M(x, y0 + h / 2, z, (r() - 0.5) * 0.05, r() * 6, (r() - 0.5) * 0.05), (l, n, u, i) => (Math.abs(n.y) > 0.9 ? [l.x, l.z] : [l.y * 0.42 + z, u.getX(i) * 0.55]), 0.62 + r() * 0.2);
      posts.push([x, top, z]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const wood = new THREE.Mesh(g, woodMaterial(T));
    wood.castShadow = wood.receiveShadow = true;
    this.group.add(wood);

    // 杭に巻いた縄
    const rope = new THREE.MeshStandardMaterial({ color: 0x8a744e, roughness: 0.95 });
    for (const [x, y] of [[-1.16, DECK + 0.62], [1.16, DECK + 0.38]]) for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.103, 0.0135, 7, 28), rope);
      t.position.set(x, y + i * 0.023, 3.35);
      t.rotation.set(Math.PI / 2 + 0.06, 0.05, 0);
      t.castShadow = true;
      this.group.add(t);
    }

    // ランタン
    const lamp = (this.lamp = new THREE.Group()), iron = new THREE.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.42, metalness: 0.85 });
    const cyl = (rt, rb, h, y, m = iron, s = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m); o.position.y = y; lamp.add(o); return o; };
    cyl(0.074, 0.084, 0.028, -0.135); cyl(0.05, 0.06, 0.03, -0.112); cyl(0.03, 0.082, 0.052, 0.122); cyl(0.014, 0.026, 0.03, 0.16);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, b = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.225, 6), iron); b.position.set(Math.cos(a) * 0.07, -0.012, Math.sin(a) * 0.07); lamp.add(b); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0045, 7, 22), iron); ring.position.y = 0.2; lamp.add(ring);
    this.glass = new THREE.MeshPhysicalMaterial({ color: 0xffe2b0, roughness: 0.12, transparent: true, opacity: 0.22, emissive: 0xff8a30, emissiveIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    // 水面より後に描く必要があるので、ガラスだけ透過物のシーンに置く
    this.glassMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.2, 24).translate(0, -0.005, 0), this.glass);
    this.glassMesh.matrixAutoUpdate = false;
    this.glassMesh.renderOrder = 4;
    this.flame = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.flame.scale.set(1, 2.1, 1); this.flame.position.y = -0.045; lamp.add(this.flame);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.12, 0], [0.05, 0.02, 0], [0.17, 0.075, 0.01], [0.27, 0.03, 0.02], [0.27, 0.0, 0.02]].map((p) => new THREE.Vector3(...p))), 24, 0.0085, 8), iron);
    arm.position.set(-1.16 + 0.07, DECK + 1.17, 3.37); arm.castShadow = true;
    this.group.add(arm);
    lamp.position.set(-1.16 + 0.345, DECK + 0.955, 3.39);
    this.group.add(lamp);
    this.light = new THREE.PointLight(0xff9a45, 0, 16, 1.8);
    this.light.position.copy(lamp.position).add(new THREE.Vector3(0, -0.03, 0.02));
    this.group.add(this.light);
    this.lampPower = 0;
  }

  setLamp(k) {
    this.lampPower = k;
  }

  update(dt) {
    void dt;
    const t = U.uTime.value, f = 0.9 + 0.07 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7 + 1), k = this.lampPower * f;
    this.light.intensity = k * 7.5;
    this.flame.material.color.setRGB(26 * k + 0.05, 11.5 * k + 0.04, 3.2 * k + 0.03);
    this.glass.emissiveIntensity = k * 1.5;
    this.lamp.rotation.z = Math.sin(t * 0.9) * 0.035;
    this.lamp.rotation.x = Math.sin(t * 0.73 + 1) * 0.03;
    this.lamp.updateMatrix();
    this.glassMesh.matrix.copy(this.lamp.matrix);
    this.glassMesh.matrixWorldNeedsUpdate = true;
  }
}

// 竹竿。手元は固定し、張力で先がしなる
const SEG = 40, SIDES = 9;
export class Rod {
  constructor() {
    this.group = new THREE.Group();
    this.len = 3.3;
    this.pos = new Float32Array((SEG + 1) * (SIDES + 1) * 3);
    this.nor = new Float32Array(this.pos.length);
    const idx = [], col = [], c = new THREE.Color();
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, node = Math.abs(((t * 13) % 1) - 0.5) > 0.43 ? 0.42 : 1;
      c.setRGB(...(t < 0.15 ? [0.075, 0.035, 0.02] : [0.50 * node, 0.30 * node, 0.115 * node]));
      if (t > 0.95) c.setRGB(0.6, 0.12, 0.05);
      for (let j = 0; j <= SIDES; j++) { col.push(c.r, c.g, c.b); if (i < SEG && j < SIDES) { const p = i * (SIDES + 1) + j; idx.push(p, p + 1, p + SIDES + 1, p + 1, p + SIDES + 2, p + SIDES + 1); } }
    }
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.18, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.group.add(this.mesh);
    const metal = new THREE.MeshStandardMaterial({ color: 0xb08a52, metalness: 1, roughness: 0.28 });
    this.guides = [0.32, 0.5, 0.66, 0.8, 0.91, 1].map((t) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.021 * (1.25 - t * 0.75), 0.0022, 6, 18), metal);
      m.userData.t = t;
      this.group.add(m);
      return m;
    });
    const reel = (this.reel = new THREE.Group());
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 26), metal); sp.rotation.x = Math.PI / 2;
    for (const z of [-0.028, 0.028]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.007, 30), metal); d.rotation.x = Math.PI / 2; d.position.z = z; reel.add(d); }
    this.crank = new THREE.Group();
    const ca = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.009, 0.006), metal); ca.position.set(0.026, 0, 0.04);
    const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.034, 12), new THREE.MeshStandardMaterial({ color: 0x3a1c10, roughness: 0.4 })); kn.rotation.x = Math.PI / 2; kn.position.set(0.058, 0, 0.056);
    this.crank.add(ca, kn);
    reel.add(sp, this.crank);
    this.group.add(reel);
    this.tip = new THREE.Vector3();
    this.path = Array.from({ length: SEG + 1 }, () => new THREE.Vector3());
    this.bend = 0;
    this._d = new THREE.Vector3();
  }

  // base: 手元 / dir: 竿の向き / pull: 引かれる向き / bend: 0..1
  update(base, dir, pull, bend) {
    this.bend = bend;
    const d = dir.clone().normalize(), p = base.clone(), step = this.len / SEG, T = this._d;
    const axis = new THREE.Vector3().crossVectors(d, pull).normalize();
    const total = Math.min(bend * 1.9, d.angleTo(pull) * 0.94);
    const X = new THREE.Vector3(0, 0, 1).cross(d).normalize(), Y = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      T.copy(d).applyAxisAngle(axis, total * Math.pow(t, 2.1));
      if (i) p.addScaledVector(T, step);
      this.path[i].copy(p);
      X.addScaledVector(T, -X.dot(T)).normalize();
      Y.crossVectors(T, X);
      const node = Math.abs(((t * 13) % 1) - 0.5) > 0.44 ? 1.13 : 1, r = (t < 0.15 ? 0.0165 : lerp(0.0135, 0.0021, Math.pow(t, 0.8))) * node;
      for (let j = 0; j <= SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s;
        this.pos[k] = p.x + nx * r; this.pos[k + 1] = p.y + ny * r; this.pos[k + 2] = p.z + nz * r;
        this.nor[k] = nx; this.nor[k + 1] = ny; this.nor[k + 2] = nz;
        k += 3;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
    const down = new THREE.Vector3(0, -1, 0);
    for (const m of this.guides) {
      const f = m.userData.t * SEG, i = Math.min(SEG - 1, Math.floor(f)), a = this.path[i], b = this.path[i + 1];
      T.copy(b).sub(a).normalize();
      m.position.lerpVectors(a, b, f - i).addScaledVector(down, 0.016);
      m.lookAt(m.position.clone().add(T));
    }
    const rp = this.path[Math.round(SEG * 0.11)];
    this.reel.position.copy(rp).addScaledVector(down, 0.075);
    this.reel.lookAt(this.reel.position.clone().add(new THREE.Vector3().crossVectors(d, down)));
    this.tip.copy(this.path[SEG]).addScaledVector(down, 0.014);
  }
  reelTurn(a) { this.crank.rotation.z += a; }
}

const LSEG = 40;
export class Line {
  constructor() {
    const g = new THREE.BufferGeometry(), side = [], idx = [];
    this.p = new Float32Array((LSEG + 1) * 2 * 3);
    this.q = new Float32Array(this.p.length);
    for (let i = 0; i <= LSEG; i++) { side.push(-1, 1); if (i < LSEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('next', new THREE.BufferAttribute(this.q, 3));
    g.setAttribute('side', new THREE.Float32BufferAttribute(side, 1));
    g.setIndex(idx);
    this.u = { uPx: { value: new THREE.Vector2(1, 1) }, ...pick('uSunCol', 'uSkyLUT', 'uSunDir', 'uNight') };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 next;attribute float side;uniform vec2 uPx;varying float vA;void main(){vec4 a=projectionMatrix*viewMatrix*vec4(position,1.),b=projectionMatrix*viewMatrix*vec4(next,1.);
        vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uPx+1e-5);a.xy+=vec2(-d.y,d.x)/uPx*side*1.5*a.w;vA=side;gl_Position=a;}`,
      fragmentShader: `varying float vA;uniform sampler2D uSkyLUT;uniform vec3 uSunCol;uniform float uNight;void main(){vec3 c=texture2D(uSkyLUT,vec2(.5,.75)).rgb*1.2+uSunCol*.16+.02;gl_FragColor=vec4(c,(1.-vA*vA*.7)*.62);}`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  update(a, b, sag) {
    const v = new THREE.Vector3(), at = (t) => { v.lerpVectors(a, b, t); v.y -= sag * 4 * t * (1 - t) * (0.55 + 0.9 * t); return v; };
    for (let i = 0; i <= LSEG; i++) {
      at(i / LSEG);
      for (const k of [0, 3]) this.p.set([v.x, v.y, v.z], i * 6 + k);
      at(Math.min(1.02, (i + 1) / LSEG));
      for (const k of [0, 3]) this.q.set([v.x, v.y, v.z], i * 6 + k);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.next.needsUpdate = true;
  }
}

export function makeBobber() {
  const g = new THREE.Group();
  const pts = [[0, -0.20], [0.006, -0.20], [0.007, -0.1], [0.022, -0.075], [0.042, -0.035], [0.047, 0], [0.042, 0.035], [0.024, 0.07], [0.009, 0.09], [0.006, 0.2], [0, 0.2]].map((p) => new THREE.Vector2(...p));
  const geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(70), 30), p = geo.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); c.push(...(y > 0.155 ? [1.0, 0.72, 0.05] : y > 0.012 ? [0.86, 0.055, 0.02] : y > -0.004 ? [0.05, 0.04, 0.04] : [0.86, 0.80, 0.66])); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }));
  m.castShadow = true;
  g.add(m);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 12), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  tip.position.y = 0.205;
  g.add(tip);
  g.userData.tip = tip;
  g.scale.setScalar(1.55);
  return g;
}
