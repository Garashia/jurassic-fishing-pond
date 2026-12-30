// 水しぶき・光の粒・滝・火山の噴煙
import * as THREE from 'three';
import { U, pick } from '../core/env.js';
import { SKY, FOG, NOISE } from '../core/glsl.js';
import { mulberry, lerp } from '../core/noise.js';
import { height, FALLS, POND, shoreDist } from './terrain.js';

const FOGU = () => pick('uSkyLUT', 'uFogDensity', 'uFogHeight', 'uMist', 'uGlare', 'uTime', 'uNight', 'uFogTint', 'uSunDir', 'uSunCol');

export class Splash {
  constructor(n = 520) {
    this.n = n;
    this.i = 0;
    const g = new THREE.BufferGeometry(), b = (k) => new THREE.BufferAttribute(new Float32Array(n * k), k);
    g.setAttribute('position', b(3));
    g.setAttribute('vel', b(3));
    g.setAttribute('info', b(4)); // 誕生時刻, 寿命, 大きさ, 種類(0:滴 1:霧)
    g.attributes.info.array.fill(-100);
    this.g = g;
    this.u = { ...FOGU(), uH: { value: 800 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `attribute vec3 vel;attribute vec4 info;uniform float uTime,uH;varying float vA,vK;varying vec2 vV;varying vec3 vW;
        void main(){float a=uTime-info.x;float l=a/info.y;vK=info.w;
         if(a<0.||l>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
         float dr=info.w>.5?1.6:.25;vec3 p=position+vel*(1.-exp(-dr*a))/dr+vec3(0.,info.w>.5?-.6:-4.9,0.)*a*a;
         if(info.w<.5&&p.y<0.&&a>.05){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
         vW=p;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
         float s=info.z*(info.w>.5?(.6+l*2.4):(1.-l*.35));gl_PointSize=max(1.,s*uH*projectionMatrix[1][1]*.5/-mv.z);
         vA=info.w>.5?(1.-l)*smoothstep(0.,.12,l)*.26:min(1.,(1.-l)*3.);
         vec3 v=mat3(viewMatrix)*(vel*exp(-dr*a)+vec3(0.,-9.8*a,0.));vV=normalize(v.xy+1e-4);}`,
      fragmentShader: SKY + FOG + /* glsl */ `varying float vA,vK;varying vec2 vV;varying vec3 vW;
        void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;vec3 V=normalize(cameraPosition-vW);vec3 amb=skyAt(vec3(0.,.6,-.8))*.9+skyAt(vec3(0.,1.,0.))*.4;float fw=pow(max(dot(-V,uSunDir),0.),6.);
         if(vK>.5){float d=length(p);float a=smoothstep(1.,.0,d);gl_FragColor=vec4(applyFog(amb+uSunCol*(.10+.9*fw),cameraPosition,vW),a*a*vA);return;}
         vec2 q=vec2(dot(p,vV),dot(p,vec2(-vV.y,vV.x)));float d=length(q*vec2(1.,1.9));if(d>1.)discard;
         float rim=smoothstep(.35,1.,d);float hl=smoothstep(.34,.0,length(q-vec2(.2,.16)));
         vec3 c=amb*(.55+rim*.9)+uSunCol*(hl*2.6+rim*fw*2.2+.05);gl_FragColor=vec4(c,vA*(.42+.5*rim+hl)*smoothstep(1.,.82,d));}`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }
  emit(p, v, life, size, kind, delay = 0) {
    const i = this.i, g = this.g.attributes;
    g.position.setXYZ(i, p.x, p.y, p.z);
    g.vel.setXYZ(i, v.x, v.y, v.z);
    g.info.setXYZW(i, U.uTime.value + delay, life, size, kind);
    this.i = (i + 1) % this.n;
    for (const k of ['position', 'vel', 'info']) g[k].needsUpdate = true;
  }
  burst(x, z, power = 1, n = 60) {
    const p = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, crown = i < n * 0.6, s = Math.sqrt(power);
      const r = 0.05 + Math.random() * 0.12 * s, out = (crown ? 0.7 + Math.random() * 1.0 : Math.random() * 0.5) * s, up = (crown ? 1.4 + Math.random() * 1.9 : 2.2 + Math.random() * 2.8) * s;
      this.emit(p.set(x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r), v.set(Math.cos(a) * out, up, Math.sin(a) * out), 0.9 + Math.random() * 0.8, (0.012 + Math.random() * Math.random() * 0.04) * (0.7 + 0.3 * power), 0);
    }
    for (let i = 0; i < n * 0.14; i++) {
      const a = Math.random() * 6.283;
      this.emit(p.set(x, 0.1, z), v.set(Math.cos(a) * 0.8 * power, 0.6 + Math.random() * power, Math.sin(a) * 0.8 * power), 0.8 + Math.random() * 0.7, 0.30 * power, 1);
    }
  }
}

export function makeMotes(n) {
  const r = mulberry(5), pos = [], ph = [];
  for (let i = 0; i < n; i++) { pos.push((r() - 0.5) * 26, 0.3 + r() * 5.5, 4 - r() * 26); ph.push(r() * 6.283); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
  const u = { ...FOGU(), uH: { value: 800 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float ph;uniform float uTime,uH;varying float vA;varying vec3 vW;void main(){float t=uTime*.35+ph;vec3 p=position+vec3(sin(t*.9+ph)*1.3+sin(t*3.1)*.14,sin(t*.7+ph*2.)*.55+cos(t*4.3)*.06,cos(t*.6+ph)*1.2);vW=p;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(.022*uH*projectionMatrix[1][1]*.5/-mv.z,1.5,9.);vA=.45+.55*sin(uTime*2.3+ph*9.);}`,
    fragmentShader: `uniform vec3 uSunDir,uSunCol;uniform float uNight;varying float vA;varying vec3 vW;void main(){float d=length(gl_PointCoord*2.-1.);vec3 V=normalize(vW-cameraPosition);float g=pow(max(dot(V,uSunDir),0.),4.);gl_FragColor=vec4(uSunCol*(.03+g*.75)*vA*(1.-uNight*.7),1.)*smoothstep(1.,.1,d);}`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 7;
  return m;
}

export function makeFalls() {
  const g = new THREE.Group();
  // 池の中心から滝口へ向かう線上で、崖の縁を探す
  const dir = new THREE.Vector3(FALLS.x - POND.x, 0, FALLS.z - POND.z).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
  let d0 = 20;
  while (shoreDist(POND.x + dir.x * d0, POND.z + dir.z * d0) < 0) d0 += 0.2;
  let dt = d0;
  for (let d = d0; d < d0 + 14; d += 0.2) { dt = d; const h = height(POND.x + dir.x * d, POND.z + dir.z * d), h2 = height(POND.x + dir.x * (d + 1.4), POND.z + dir.z * (d + 1.4)); if (h > 11 && h2 - h < 1.0) break; }
  const top = height(POND.x + dir.x * dt, POND.z + dir.z * dt) + 0.35, pos = [], uv = [], idx = [], N = 60, M = 16, W = 3.4;
  const foot = d0 - 0.8;
  for (let j = 0; j <= N; j++) {
    const t = j / N, fall = Math.max(0, t - 0.10) / 0.9, y0 = top - (top + 0.1) * Math.pow(fall, 1.5);
    const d = lerp(dt + 1.6, foot, Math.min(1, 0.16 * t / 0.1 * (t < 0.1 ? 1 : 0) + (t >= 0.1 ? 0.16 + 0.84 * Math.pow(fall, 0.62) : 0)));
    for (let i = 0; i <= M; i++) {
      const s = i / M - 0.5, w = W * (0.72 + 0.45 * t), bul = (0.25 - s * s) * 1.6 * t;
      const x = POND.x + dir.x * (d - bul) + side.x * s * w, z = POND.z + dir.z * (d - bul) + side.z * s * w;
      pos.push(x, Math.max(y0, Math.min(height(x, z) + 0.18, top)), z);
      uv.push(i / M, t);
      if (i < M && j < N) { const p = j * (M + 1) + i; idx.push(p, p + 1, p + M + 1, p + 1, p + M + 2, p + M + 1); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...FOGU(), ...pick('uNoiseTex') }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: SKY + FOG + /* glsl */ `varying vec2 vU;varying vec3 vW;uniform sampler2D uNoiseTex;
      void main(){float y=pow(vU.y,.72);float t=uTime;float a=texture2D(uNoiseTex,vec2(vU.x*.85,y*.55-t*.38)).r,b=texture2D(uNoiseTex,vec2(vU.x*2.1+.3,y*.95-t*.62)).b,c=texture2D(uNoiseTex,vec2(vU.x*5.,y*1.3-t*.8)).a;
       float n=a*.45+b*.35+c*.30;float ed=smoothstep(0.,.22,vU.x+(a-.5)*.25)*smoothstep(1.,.78,vU.x-(a-.5)*.25);
       float al=smoothstep(.36,.72,n+.12*(1.-vU.y))*ed*smoothstep(0.,.05,vU.y);al=mix(al,ed*.85,smoothstep(.75,1.,vU.y)*.6);
       vec3 amb=skyAt(vec3(0.,1.,0.))*.9+skyAt(vec3(-.5,.3,.6))*.5;vec3 col=(amb+uSunCol*.20)*(.55+.75*n);
       gl_FragColor=vec4(applyFog(col,cameraPosition,vW),al*.92);}`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  g.add(mesh);
  // 滝壺の霧
  const p = [], ph = [], r = mulberry(8), bx = POND.x + dir.x * (foot - 0.6), bz = POND.z + dir.z * (foot - 0.6);
  for (let i = 0; i < 26; i++) { p.push(bx + (r() - 0.5) * 6, r() * 1.2, bz + (r() - 0.5) * 5); ph.push(r()); }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  mg.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({
    uniforms: { ...FOGU(), uH: { value: 800 } }, transparent: true, depthWrite: false,
    vertexShader: `attribute float ph;uniform float uTime,uH;varying float vA;varying vec3 vW;varying float vP;void main(){float l=fract(uTime*.11+ph);vec3 q=position+vec3(sin(ph*40.)*l*2.,l*3.6,cos(ph*31.)*l*1.6);vW=q;vP=ph;vec4 mv=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(2.4+l*4.2)*uH*projectionMatrix[1][1]*.5/-mv.z;vA=sin(l*3.1416)*.15;}`,
    fragmentShader: SKY + FOG + `varying float vA,vP;varying vec3 vW;void main(){float d=length(gl_PointCoord*2.-1.);vec3 c=skyAt(vec3(0.,1.,0.))*1.1+uSunCol*.12;gl_FragColor=vec4(applyFog(c,cameraPosition,vW),pow(max(0.,1.-d),1.5)*vA);}`,
  }));
  mist.frustumCulled = false;
  mist.renderOrder = 4;
  g.add(mist);
  g.userData = { mist, foot: [bx, bz] };
  return g;
}

export function makePlume(at) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500, 1, 1), new THREE.ShaderMaterial({
    uniforms: { ...FOGU() }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: NOISE + SKY + FOG + /* glsl */ `varying vec2 vU;varying vec3 vW;
      float D(vec2 p){float cx=.24+.62*pow(p.y,1.75);float w=.022+.24*pow(p.y,1.05);vec2 q=p*vec2(5.5,5.5)-vec2(.10,.42)*uTime*.055;q+=.55*vec2(fbmT(q*.8+uTime*.012,vec2(256.),3),fbmT(q*.8+9.,vec2(256.),3));
       float n=fbmT(q,vec2(256.),6)*.5+.5;float b=1.-abs(p.x-cx)/w;return smoothstep(.12,.75,b*.72+(n-.5)*1.25+.05)*smoothstep(1.,.62,p.y)*smoothstep(1.,.86,p.x);}
      void main(){float d=D(vU);if(d<.004)discard;vec2 L=normalize(vec2(uSunDir.x,uSunDir.y+.35));float s=0.;for(int i=1;i<=4;i++)s+=D(vU+L*float(i)*.017);
       float li=exp(-s*.75);vec3 amb=skyAt(vec3(0.,1.,0.))*.65+skyAt(normalize(vec3(-.3,.15,-1.)))*.25;vec3 c=amb*vec3(.8,.76,.74)+uSunCol*vec3(.30,.27,.25)*li*.62;
       c+=vec3(2.6,.55,.08)*exp(-vU.y*26.)*(.12+uNight*.55);
       gl_FragColor=vec4(applyFog(c,cameraPosition,vW),d*.86*(1.-vU.y*.45));}`,
  }));
  m.position.set(at.x + 750 - 360, at.y + 735, at.z);
  m.renderOrder = 0;
  m.frustumCulled = false;
  return m;
}
