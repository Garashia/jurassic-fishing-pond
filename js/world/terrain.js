// 入り江の地形
import * as THREE from 'three';
import { pick } from '../core/env.js';
import { fbm2, ridged2, noise2, smooth, lerp } from '../core/noise.js';

export const POND = { x: 0, z: -35 };
// 正面(-z)から右回りに 15°刻みの岸までの距離
const RADII = [52, 54, 55, 49, 45, 44, 42, 38, 34, 31, 30.5, 36, 45, 34, 29, 30, 33, 39, 45, 49, 53, 56, 55, 52];

function radius(ang) {
  let a = (ang / (Math.PI * 2)) * 24;
  a = ((a % 24) + 24) % 24;
  const i = Math.floor(a), f = a - i;
  const p = (k) => RADII[(i + k + 24) % 24];
  const [y0, y1, y2, y3] = [p(-1), p(0), p(1), p(2)];
  return y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)));
}
const bump = (a, c, w) => {
  let d = Math.abs(a - c);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return smooth(w, w * 0.35, d);
};
const D = Math.PI / 180;

// 岸からの符号つき距離（水中が負）
export function shoreDist(x, z) {
  const dx = x - POND.x, dz = z - POND.z;
  const ang = Math.atan2(dx, -dz);
  return Math.hypot(dx, dz) - radius(ang) + fbm2(x * 0.09, z * 0.09, 4) * 4.2 + noise2(x * 0.4, z * 0.4) * 0.5;
}

// 指定した方角で、岸から s だけ内陸(負なら水中)の点
export function shorePoint(deg, s) {
  const a = deg * D;
  let d = 18;
  while (d < 90 && shoreDist(POND.x + Math.sin(a) * d, POND.z - Math.cos(a) * d) < s) d += 0.2;
  return [POND.x + Math.sin(a) * d, POND.z - Math.cos(a) * d];
}
// 恐竜の立ち位置 [方角, 岸からの距離, 縮尺, 向き, 位相]
export const HERD = [[-27, -1.8, 1.25, -0.5, 0.0], [-7, 2.4, 1.12, 2.75, 2.1], [-17.5, 0.2, 0.55, -0.9, 4.0]];
export const STEGO = [-49, 2.0];

export const FALLS = { x: 36.5, z: -62.5, top: 19.5 };

export function height(x, z) {
  const s = shoreDist(x, z);
  const n = fbm2(x * 0.055 + 9, z * 0.055, 5);
  if (s < 0) return -7.2 * (1 - Math.exp(s / 10)) + n * 0.55 * smooth(0, -5, s) + fbm2(x * 0.35, z * 0.35, 4) * 0.22 * smooth(0, -2, s) - 0.02;
  const ang = Math.atan2(x - POND.x, -(z - POND.z));
  const cliff = bump(ang, 52 * D, 32 * D);
  const rocky = Math.max(cliff, bump(ang, 128 * D, 22 * D) * 0.42);
  // 夕日の沈む方角は谷にして空を開ける
  const gap = bump(ang, 13 * D, 19 * D);
  const beach = 2.5 + 11 * bump(ang, -8 * D, 42 * D) + 3 * bump(ang, 180 * D, 25 * D);
  const hillH = 8 + 12 * bump(ang, -70 * D, 60 * D) + 7 * bump(ang, -14 * D, 40 * D) + 6 * cliff - 6.5 * gap;
  let y = 0.085 * Math.min(s, beach) + 0.05 * s * smooth(0, 3, s) * 0.5;
  const b = Math.max(0, s - beach);
  y += (1 - Math.exp(-b / 26)) * hillH * (0.85 + n * 1.1) + b * 0.03 * (1 - gap);
  const edge = s + n * 7 + noise2(x * 0.16, z * 0.16) * 2.4;
  const chasm = Math.exp(-Math.pow((x - FALLS.x) * 0.75 - (z - FALLS.z) * 0.66, 2) / 5) * cliff;
  y += smooth(2.2 + chasm * 1.5, 6.4 + chasm * 2, edge) * 15.5 * rocky * (0.86 + fbm2(x * 0.12, z * 0.12 + 4, 4) * 0.5) * (1 - chasm * 0.10);
  // 岩棚
  if (rocky > 0.05) {
    const t = y / 2.7 + fbm2(x * 0.2, z * 0.2, 3) * 0.9, f = t - Math.floor(t);
    y = lerp(y, (Math.floor(t) + smooth(0.18, 0.82, f)) * 2.7, 0.52 * rocky * smooth(1.5, 4, y));
  }
  y += fbm2(x * 0.3, z * 0.3, 4) * 0.5 * smooth(0.5, 5, s);
  // 桟橋の付け根はなだらかに
  const pier = Math.exp(-(x * x) / 40 - Math.pow(z - 13, 2) / 30);
  return lerp(y, 0.32 + s * 0.05, pier * 0.9);
}

export function slope(x, z) {
  const e = 0.5;
  const dx = (height(x + e, z) - height(x - e, z)) / (2 * e), dz = (height(x, z + e) - height(x, z - e)) / (2 * e);
  return Math.sqrt(dx * dx + dz * dz);
}

export function groundMaterial(T, { far = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.9 });
  const uni = {
    tRock: { value: T.rock.color }, tRockN: { value: T.rock.normal },
    tSoil: { value: T.soil.color }, tSoilN: { value: T.soil.normal },
    tSand: { value: T.sand.color }, tSandN: { value: T.sand.normal },
    ...pick('uTime', 'uCaustics', 'uNoiseTex', 'uSunDir', 'uSunCol', 'uNight'),
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vWP;varying vec3 vWN;
        uniform sampler2D tRock,tRockN,tSoil,tSoilN,tSand,tSandN,uCaustics,uNoiseTex;uniform float uTime,uNight;uniform vec3 uSunDir,uSunCol;
        vec3 gN;float gR;float gAO;
        vec4 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
        void triN(sampler2D t,vec3 p,vec3 w,vec3 n,float k,out vec3 o,out vec2 ra){
          vec4 a=texture2D(t,p.zy),b=texture2D(t,p.xz),c=texture2D(t,p.xy);
          vec2 na=(a.xy*2.-1.)*k,nb=(b.xy*2.-1.)*k,nc=(c.xy*2.-1.)*k;
          o=normalize(n+vec3(0.,na.y,na.x)*w.x+vec3(nb.x,0.,nb.y)*w.y+vec3(nc.x,nc.y,0.)*w.z);ra=a.zw*w.x+b.zw*w.y+c.zw*w.z;}`)
      .replace('#include <map_fragment>', far ? /* glsl */ `
        {vec3 n=normalize(vWN);vec4 q=texture2D(uNoiseTex,vWP.xz*.0021),q2=texture2D(uNoiseTex,vWP.xz*.013),q3=texture2D(uNoiseTex,vWP.xz*.05);
         float st=1.-n.y;float rk=smoothstep(.30,.52,st+(q2.r-.5)*.35+smoothstep(260.,620.,vWP.y)*.25);
         vec3 f=mix(vec3(.018,.034,.013),vec3(.052,.074,.024),q2.b*.7+q3.r*.5);f=mix(f,vec3(.075,.070,.030),smoothstep(.55,.7,q.g)*.6);f*=.55+.75*q3.b;
         vec4 t=texture2D(tRock,vWP.zy*.012)*abs(n.x)+texture2D(tRock,vWP.xy*.012)*abs(n.z)+texture2D(tRock,vWP.xz*.012)*n.y;
         diffuseColor.rgb=mix(f,t.rgb*t.rgb*1.05,rk);
         gN=normalize(n+vec3(q3.r-.5,0.,q3.g-.5)*1.1*(1.-rk)+vec3(q2.g-.5,0.,q2.r-.5)*.6);gR=.95;gAO=mix(.5+.5*q3.b,1.,rk);}` : /* glsl */ `
        {vec3 n=normalize(vWN);vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;
         vec4 q=texture2D(uNoiseTex,vWP.xz*.017),q2=texture2D(uNoiseTex,vWP.xz*.11);
         float cd=length(vWP-cameraPosition);
         float s1=.24,s2=.061;float fm=smoothstep(14.,60.,cd);
         vec3 pr=vWP*.17;vec4 rk=mix(tri(tRock,pr,w),tri(tRock,vWP*.047,w),.35+.45*fm);
         vec4 so=mix(texture2D(tSoil,vWP.xz*s1),texture2D(tSoil,vWP.xz*s2+.3),.25+.55*fm);
         vec4 sa=mix(texture2D(tSand,vWP.xz*.33),texture2D(tSand,vWP.xz*.09+.2),.2+.5*fm);
         float st=1.-n.y;
         float wr=smoothstep(.20,.42,st+(q2.r-.5)*.22+(rk.a-.5)*.16);
         float ws=smoothstep(1.05,.25,vWP.y+(q.g-.5)*1.1+(q2.g-.5)*.5)*(1.-wr);
         float ha=so.a+(1.-ws)*.9,hb=sa.a+ws*.9;float mx=max(ha,hb)-.22;float b1=max(ha-mx,0.),b2=max(hb-mx,0.);float ms=b2/(b1+b2);
         vec3 cs=so.rgb*so.rgb*mix(vec3(.85,.95,.8),vec3(1.25,1.15,.85),q.r);vec3 cg=sa.rgb*sa.rgb;vec3 cr=rk.rgb*rk.rgb*(.8+.5*q.g);
         cr=mix(cr,vec3(.030,.048,.014),smoothstep(.45,.85,n.y+(q2.b-.5)*.5)*.65);
         vec3 c=mix(mix(cs,cg,ms),cr,wr);
         // 水中と波打ち際は暗く濡れる
         float wet=smoothstep(.42+.2*q2.r,.02,vWP.y);c*=mix(1.,.46,wet);
         float al=smoothstep(-.3,-2.5,vWP.y);c=mix(c,vec3(.055,.072,.030)*(.5+q2.r),al*.62);
         diffuseColor.rgb=c;
         vec3 nr,ng;vec2 ar;triN(tRockN,pr,w,n,1.1,nr,ar);
         vec4 a1=texture2D(tSoilN,vWP.xz*s1),a2=texture2D(tSandN,vWP.xz*.33);vec4 am=mix(a1,a2,ms);vec2 nx=(am.xy*2.-1.)*mix(1.,.45,fm);
         ng=normalize(n+vec3(nx.x,0.,nx.y));
         gN=normalize(mix(ng,nr,wr));gR=mix(mix(am.z,ar.x,wr),.22,wet*.8);gR=mix(gR,1.,smoothstep(.0,-.12,vWP.y));gAO=mix(am.w,ar.y,wr)*(.62+.38*smoothstep(0.,.55,q2.b));}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <aomap_fragment>', /* glsl */ `reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO*gAO;
        ${far ? '' : `if(vWP.y<.05){reflectedLight.directSpecular*=smoothstep(-.12,.02,vWP.y);float dp=-vWP.y;vec2 cp=vWP.xz*.21+uSunDir.xz*dp*.12;
          vec3 k1=texture2D(uCaustics,cp+vec2(uTime*.017,uTime*.011)).rgb,k2=texture2D(uCaustics,cp*1.31-vec2(uTime*.013,-uTime*.019)).rgb;
          vec3 ca=min(k1,k2.gbr);float cc=(ca.r+ca.g+ca.b)*1.6;
          float fd=smoothstep(.02,.5,dp)*exp(-dp*.30)*smoothstep(.02,.35,uSunDir.y);
          reflectedLight.directDiffuse+=reflectedLight.directDiffuse*cc*fd*2.4;}`}`);
  };
  return m;
}

export function buildTerrain(T, q) {
  const group = new THREE.Group();
  // 近景：岸に頂点を寄せた極座標格子
  const NA = q.terrain[0], NR = q.terrain[1];
  const pos = new Float32Array((NA + 1) * (NR + 1) * 3), nor = new Float32Array(pos.length), idx = [];
  let k = 0;
  for (let j = 0; j <= NR; j++) {
    const t = j / NR;
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2, R = radius(a);
      const r = t < 0.36 ? R * Math.pow(t / 0.36, 0.62) : R + (Math.exp((t - 0.36) * 5.2) - 1) * 5.1;
      const x = POND.x + Math.sin(a) * r, z = POND.z - Math.cos(a) * r;
      const e = 0.12 + r * 0.003;
      const y = height(x, z);
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
      const nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e);
      const l = Math.hypot(nx, 2 * e, nz);
      nor[k] = nx / l; nor[k + 1] = (2 * e) / l; nor[k + 2] = nz / l;
      k += 3;
      if (i < NA && j < NR) {
        const p = j * (NA + 1) + i;
        idx.push(p, p + NA + 1, p + 1, p + 1, p + NA + 1, p + NA + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  const near = new THREE.Mesh(g, groundMaterial(T));
  near.material.side = THREE.DoubleSide;
  near.receiveShadow = true;
  near.castShadow = true;
  group.add(near);

  // 遠景：前方だけの扇形。山脈と火山
  const FA = q.far[0], FR = q.far[1], span = 220 * D;
  const VOL = { x: -620, z: -2350, h: 760 };
  const farH = (x, z) => {
    const r = Math.hypot(x, z);
    const e = smooth(150, 900, r);
    let y = 9 + ridged2(x * 0.0016 + 3, z * 0.0016, 6) * 420 * e * smooth(130, 1700, r) + fbm2(x * 0.008, z * 0.008, 5) * 46 * smooth(120, 420, r) + r * 0.03;
    y -= 60 * smooth(3000, 4200, r);
    const dv = Math.hypot(x - VOL.x, z - VOL.z) * (1 + 0.10 * fbm2(x * 0.004, z * 0.004, 4));
    let v = VOL.h * Math.pow(Math.max(0, 1 - dv / 1250), 1.75) * 1.25;
    v = Math.min(v, VOL.h * 0.96 - 70 * smooth(110, 20, dv) + fbm2(x * 0.02, z * 0.02, 3) * 25);
    const gul = ridged2(Math.atan2(x - VOL.x, z - VOL.z) * 5, dv * 0.0016, 4) * 60 * smooth(1100, 500, dv) * smooth(60, 300, dv);
    y = Math.max(y, v - gul + 20);
    // 手前へ谷を開いて火山を見せる
    const va = Math.atan2(x, -z) + 0.25;
    y *= 1 - 0.45 * Math.exp((-va * va) / 0.02) * smooth(2100, 900, r);
    const vs = Math.atan2(x, -z) - 0.21;
    return y * (1 - 0.9 * Math.exp((-vs * vs) / 0.014));
  };
  const fp = [], fi = [];
  for (let j = 0; j <= FR; j++) {
    const r = 118 * Math.pow(4300 / 118, j / FR);
    for (let i = 0; i <= FA; i++) {
      const a = (i / FA - 0.5) * span;
      const x = Math.sin(a) * r, z = -Math.cos(a) * r;
      const b = smooth(118, 175, r);
      fp.push(x, lerp(Math.min(height(x, z), farH(x, z)) - 3, farH(x, z), b), z);
      if (i < FA && j < FR) {
        const p = j * (FA + 1) + i;
        fi.push(p, p + 1, p + FA + 1, p + 1, p + FA + 2, p + FA + 1);
      }
    }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  fg.setIndex(fi);
  fg.computeVertexNormals();
  const farMesh = new THREE.Mesh(fg, groundMaterial(T, { far: true }));
  farMesh.material.side = THREE.DoubleSide;
  farMesh.frustumCulled = false;
  group.add(farMesh);
  group.userData.volcano = new THREE.Vector3(VOL.x, VOL.h * 0.93, VOL.z);
  group.userData.farHeight = farH;
  return group;
}
