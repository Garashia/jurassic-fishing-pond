// 水面：平面反射・深度に応じた屈折と吸収・波紋・泡・夜光
import * as THREE from 'three';
import { U, pick } from '../core/env.js';
import { SKY, FOG } from '../core/glsl.js';

const WAVES = [
  // 方向 x,z  波長  振幅
  [0.8, 0.6, 7.3, 0.030], [-0.35, 0.94, 4.7, 0.022], [0.97, -0.22, 3.1, 0.013], [0.2, -0.98, 2.1, 0.008], [-0.9, -0.42, 1.45, 0.005],
];
const WAVE_GLSL = WAVES.map(([x, z, l, a]) => {
  const k = (Math.PI * 2) / l, w = Math.sqrt(9.8 * k) * 0.72;
  return `{float p=dot(vec2(${x.toFixed(3)},${z.toFixed(3)}),x)*${k.toFixed(4)}-t*${w.toFixed(4)};h+=${a.toFixed(4)}*sin(p);g+=${(a * k).toFixed(5)}*cos(p)*vec2(${x.toFixed(3)},${z.toFixed(3)});}`;
}).join('\n');

// CPU 側（浮き・水しぶきの基準）
export function waveHeight(x, z, t) {
  let h = 0;
  for (const [dx, dz, l, a] of WAVES) {
    const k = (Math.PI * 2) / l, w = Math.sqrt(9.8 * k) * 0.72;
    h += a * Math.sin((dx * x + dz * z) * k - t * w);
  }
  return h;
}

export const RIPPLES = 10;

export class Water {
  constructor(q) {
    this.ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -100, 0));
    this.next = 0;
    const NA = q.water[0], NR = q.water[1], pos = [], idx = [];
    for (let j = 0; j <= NR; j++) {
      const r = 0.4 + 120 * (Math.exp((j / NR) * 4.2) - 1) / (Math.exp(4.2) - 1);
      for (let i = 0; i <= NA; i++) {
        const a = (i / NA - 0.5) * Math.PI * 1.75;
        pos.push(Math.sin(a) * r, 0, 11 - Math.cos(a) * r);
        if (i < NA && j < NR) {
          const p = j * (NA + 1) + i;
          idx.push(p, p + 1, p + NA + 1, p + 1, p + NA + 2, p + NA + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.uniforms = {
      ...pick('uTime', 'uSunDir', 'uSunCol', 'uSkyLUT', 'uNight', 'uFogDensity', 'uFogHeight', 'uFogTint', 'uMist', 'uGlare', 'uWaterN', 'uNoiseTex', 'uWaterTint', 'uWaterSigma', 'uCaustics'),
      tScene: { value: null }, tDepth: { value: null }, tRefl: { value: null },
      uTexM: { value: new THREE.Matrix4() },
      uInvPV: { value: new THREE.Matrix4() },
      uRes: { value: new THREE.Vector2(1, 1) },
      uRip: { value: this.ripples },
      uLamp: { value: new THREE.Vector4(0, 0, 0, 0) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform float uTime;uniform mat4 uTexM;varying vec3 vW;varying vec4 vT;varying vec2 vG;
        void main(){vec2 x=position.xz;float t=uTime,h=0.;vec2 g=vec2(0);
          ${WAVE_GLSL}
          float f=exp(-length(x-vec2(0,8))*.02);
          vec3 p=vec3(x.x,h*f,x.y);vG=g*f;vW=p;vT=uTexM*vec4(p.x,0.,p.z,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: /* glsl */ `
        ${SKY}${FOG}
        varying vec3 vW;varying vec4 vT;varying vec2 vG;
        uniform sampler2D tScene,tDepth,tRefl,uWaterN,uNoiseTex,uCaustics;uniform mat4 uInvPV;uniform vec2 uRes;uniform vec3 uWaterTint,uWaterSigma;
        uniform vec4 uRip[${RIPPLES}];uniform vec4 uLamp;
        vec3 wpos(vec2 uv,float z){vec4 p=uInvPV*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
        vec2 wn(vec2 p){return texture2D(uWaterN,p).xy*2.-1.;}
        void main(){
          vec2 suv=gl_FragCoord.xy/uRes;vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
          vec2 x=vW.xz;float t=uTime;
          float gust=.45+.9*smoothstep(.35,.68,texture2D(uNoiseTex,x*.011+vec2(t*.006,t*.002)).r);
          float far=smoothstep(6.,70.,dist);
          vec2 g=vG;
          g+=wn(x*.071+vec2(t*.0085,t*.0062))*.10*gust;
          g+=wn(x*.193+vec2(-t*.0121,t*.0158))*.085*gust;
          g+=wn(x*.47+vec2(t*.031,-t*.022))*.055*gust*(1.-far*.6);
          g+=wn(x*1.27+vec2(-t*.05,-t*.041))*.032*gust*(1.-far);
          // 波紋
          float glow=0.,rh=0.;
          for(int i=0;i<${RIPPLES};i++){vec4 r=uRip[i];float a=t-r.z;if(a<0.||a>7.)continue;vec2 d=x-r.xy;float l=length(d)+1e-4;
            float c=.95,fr=l-c*a;float wd=.16+.13*a;float env=exp(-fr*fr/(wd*wd))*exp(-a*.62)*r.w/(1.+l*.35);float k=15./(1.+a*.55);
            g+=d/l*cos(fr*k)*env*.62;rh+=sin(fr*k)*env;glow+=env*(.6+.4*sin(fr*k));}
          vec3 N=normalize(vec3(-g.x,1.,-g.y));
          float nv=max(dot(N,V),0.);
          // 屈折
          float d0=texture2D(tDepth,suv).r;vec3 w0=wpos(suv,d0);float th0=length(w0-vW);
          vec2 off=vec2(N.x,N.z*.6)*(.085*clamp(th0*.35,0.,1.)/(1.+dist*.05));
          vec2 ruv=clamp(suv+off,vec2(.001),vec2(.999));float d1=texture2D(tDepth,ruv).r;vec3 w1=wpos(ruv,d1);
          if(w1.y>.02||dot(w1-vW,V)>0.){ruv=suv;w1=w0;}
          vec3 under=texture2D(tScene,ruv).rgb;float th=length(w1-vW);float dep=max(vW.y-w1.y,0.);
          // 吸収と水中散乱
          vec3 sig=uWaterSigma;vec3 trans=exp(-sig*(th*.62+dep*.75));
          vec3 zen=skyAt(vec3(0,1,0));float sunUp=max(uSunDir.y,0.);
          vec3 amb=zen*1.3+uSunCol*.10*sunUp+skyAt(vec3(0.,.15,-1.))*.25;
          vec3 scat=uWaterTint*amb*1.25;
          float sss=pow(max(dot(V,-normalize(uSunDir+N*.35)),0.),4.);scat+=vec3(.02,.12,.07)*uSunCol*sss*.16;
          vec3 body=under*trans+scat*(1.-exp(-(th*.8+dep)*.24));
          // 反射
          vec2 rp=vT.xy/vT.w;vec2 ro=N.xz*vec2(.075,.12)*(.35+.65*smoothstep(0.,12.,dist));
          vec3 refl=texture2D(tRefl,clamp(rp+ro,vec2(.002),vec2(.998))).rgb;
          float F=.02+.98*pow(1.-nv,5.);F=mix(F,F*.82,far);
          vec3 c=mix(body,refl,F);
          // 太陽・月のきらめき（遠いほど法線の分散を粗さへ）
          vec2 gl=g+wn(x*2.9+vec2(t*.09,t*.05))*.055+wn(x*6.7-vec2(t*.11,-t*.13))*.045*(1.-far*.5);
          vec3 Ng=normalize(vec3(-gl.x,1.,-gl.y));vec3 H=normalize(uSunDir+V);float nh=max(dot(Ng,H),0.);
          float a=.0035+.020*far;float a2=a*a/.12;float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
          float Fs=.02+.98*pow(1.-max(dot(H,V),0.),5.);
          float vis=1./(4.*max(.12,uSunDir.y+.08+nv));
          c+=uSunCol*min(D*Fs*vis,60.)*smoothstep(-.02,.06,uSunDir.y);
          // 灯りの反射
          if(uLamp.w>0.){vec3 L=vec3(uLamp.x,uLamp.y,uLamp.z)-vW;float ld=length(L);L/=ld;vec3 Hl=normalize(L+V);float s=pow(max(dot(Ng,Hl),0.),420.);c+=vec3(1.,.55,.22)*uLamp.w*s*3.5/(1.+ld*.25);c+=body*vec3(1.,.6,.3)*uLamp.w*.5/(1.+ld*ld*.35);}
          // 泡：岸・波紋
          float edge=max(vW.y-w0.y,0.);float nf=texture2D(uNoiseTex,x*.31+vec2(t*.013,0.)).r,nf2=texture2D(uNoiseTex,x*.83-vec2(0.,t*.02)).b;
          float band=.5+.5*sin(edge*26.-t*1.25+nf*7.);
          float foam=smoothstep(.20,.0,edge+(nf-.5)*.16)*smoothstep(.35,.8,nf2*.75+band*.42);
          foam=max(foam*.75,smoothstep(.35,1.1,rh*1.1+nf2*.35)*.35);
          foam*=step(w0.y,vW.y);
          vec3 fcol=(zen*1.1+uSunCol*(.10+.35*sunUp))*.85;
          c=mix(c,fcol,clamp(foam,0.,1.)*.72*(1.-far*.7));
          // 夜は波紋と汀が青く光る
          if(uNight>.5){float sp=smoothstep(.62,.95,texture2D(uNoiseTex,x*1.9+vec2(t*.02,-t*.03)).a);
            float shore=smoothstep(.34,.0,edge+(nf-.5)*.2)*step(w0.y,vW.y)*(.35+.65*band);
            float b=clamp(glow*1.5,0.,1.6)*(.45+1.1*sp)+shore*.40*(.25+sp)*smoothstep(.4,.62,nf);
            c+=vec3(.025,.36,.62)*b*.95;}
          c=applyFog(c,cameraPosition,vW);
          gl_FragColor=vec4(c,1.);}`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;

    this.cam = new THREE.PerspectiveCamera();
    this.clip = new THREE.Vector4();
  }

  ripple(x, z, strength = 1, delay = 0) {
    this.ripples[this.next].set(x, z, U.uTime.value + delay, strength);
    this.next = (this.next + 1) % RIPPLES;
  }

  // y=0 について対称なカメラ（three の Reflector と同じ手順）
  setupReflection(camera) {
    const c = this.cam, p = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(p);
    c.position.set(p.x, -p.y, p.z);
    c.up.set(0, 1, 0).applyMatrix4(rot);
    c.up.y *= -1;
    c.lookAt(look.x, -look.y, look.z);
    c.near = camera.near;
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    this.uniforms.uTexM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // 水面下を切り落とす斜めのニア面
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.02).applyMatrix4(c.matrixWorldInverse);
    const v = this.clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = c.projectionMatrix.elements;
    const qx = (Math.sign(v.x) + e[8]) / e[0], qy = (Math.sign(v.y) + e[9]) / e[5], qw = (1 + e[10]) / e[14];
    v.multiplyScalar(2 / (v.x * qx + v.y * qy - v.z + v.w * qw));
    e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    return c;
  }
}
