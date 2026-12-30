// 空：大気散乱 LUT・体積雲・太陽/月/星・環境光
import * as THREE from 'three';
import { U } from '../core/env.js';
import { NOISE, SKY } from '../core/glsl.js';
import { makeRT, drawFS, fsMaterial } from '../core/bake.js';

const D2R = Math.PI / 180;

// 時間帯ごとの光。az は正面(-z)を 0 とした右回りの角度
export const TIMES = {
  dawn: { label: '朝', az: -27, el: 9, E: 4.6, exposure: 0.98, sky: 0.62, cover: 0.42, fog: 0.0021, mist: 0.62, tint: [0.98, 1.0, 1.04], lamp: 0.5, turb: 1.1, glare: 0.75 },
  day: { label: '昼', az: 52, el: 47, E: 5.6, exposure: 1.0, sky: 0.5, cover: 0.47, fog: 0.0010, mist: 0.0, tint: [1, 1, 1], lamp: 0, turb: 0.8, glare: 1 },
  dusk: { label: '夕', az: 11, el: 5.0, E: 5.6, exposure: 1.02, sky: 0.8, cover: 0.55, fog: 0.0013, mist: 0.12, tint: [1.0, 0.86, 0.86], lamp: 1, turb: 1.5, glare: 0.6 },
  night: { label: '夜', az: 9.5, el: 16.8, E: 0.55, exposure: 1.5, sky: 1, cover: 0.36, fog: 0.0016, mist: 0.34, tint: [0.85, 1, 1.15], lamp: 1, night: 1, turb: 0.8, glare: 0.8 },
};

const ATM = /* glsl */ `
const float RE=6371e3,RA=6471e3;const vec3 BR=vec3(5.5e-6,13.0e-6,22.4e-6);const vec3 BO=vec3(.65e-6,1.881e-6,.085e-6);
uniform float uTurb;
vec2 rsi(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 od){float bm=8.4e-6*uTurb;return exp(-(BR*od.x+vec3(bm*1.1)*od.y+BO*od.z));}
`;

const LUT_FRAG = ATM + /* glsl */ `
uniform vec3 uLight;uniform vec3 uScale;uniform vec3 uGlow;uniform vec3 uGround;
vec3 dirOf(vec2 uv){float a=(uv.x-.5)*6.2831853;float y=uv.y*2.-1.;float e=sign(y)*y*y*1.5707963;return vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));}
vec3 scatter(vec3 rd){vec3 ro=vec3(0,RE+60.,0);vec2 a=rsi(ro,rd,RA);float t1=a.y;vec2 g=rsi(ro,rd,RE);if(g.x>0.&&g.x<g.y)t1=min(t1,g.x);
 const int N=20;float dt=t1/float(N);vec3 od=vec3(0),sr=vec3(0),sm=vec3(0),ms=vec3(0);
 for(int i=0;i<N;i++){vec3 p=ro+rd*(float(i)+.5)*dt;float h=length(p)-RE;vec3 d=dens(h)*dt;od+=d;
  vec2 l=rsi(p,uLight,RA);float ld=l.y/7.;vec3 lo=vec3(0);bool sh=false;
  for(int j=0;j<7;j++){float lh=length(p+uLight*(float(j)+.5)*ld)-RE;if(lh<-200.){sh=true;}lo+=dens(max(lh,0.))*ld;}
  vec3 tr=ext(od+lo);if(sh)tr*=0.;sr+=d.x*tr;sm+=d.y*tr;ms+=(d.x*BR+d.y*8.4e-6)*ext(od+lo*.35)*.11;}
 float mu=dot(rd,uLight),gg=.76;float pr=.0596831*(1.+mu*mu);
 float pm=.1193662*((1.-gg*gg)*(1.+mu*mu))/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
 return 21.*(sr*BR*pr+sm*8.4e-6*uTurb*pm+ms);}
void main(){vec3 d=dirOf(vUv);
 vec3 c=scatter(normalize(vec3(d.x,max(d.y,.002),d.z)))*uScale+uGlow*(1.+2.2*exp(-max(d.y,0.)*5.));
 if(d.y<0.)c=mix(c,uGround*(.35+.65*max(c.g,c.b))*2.,smoothstep(0.,-.22,d.y));
 gl_FragColor=vec4(c,1.);}`;

const NOISE3D_FRAG = NOISE + /* glsl */ `
uniform float uZ;
float wn(vec3 p,float per){vec3 i=floor(p),f=p-i;float d=1.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z);vec3 o=h33(mod(i+g,per)+13.);vec3 r=g+o-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float pn(vec3 p,float per){vec3 i=floor(p),f=p-i;vec3 u=f*f*(3.-2.*f);float r=0.;
 for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=normalize(h33(mod(i+c,per)+7.)-.5);vec3 w=mix(1.-u,u,c);r+=dot(g,f-c)*w.x*w.y*w.z;}return r;}
float rm(float x,float a,float b,float c,float d){return c+(x-a)/(b-a)*(d-c);}
void main(){vec3 p=vec3(vUv,uZ);
 float pf=0.,a=.5,s=4.;for(int i=0;i<4;i++){pf+=a*pn(p*s,s);s*=2.;a*=.5;}pf=clamp(pf*1.1+.5,0.,1.);
 float w1=wn(p*4.,4.),w2=wn(p*8.,8.),w3=wn(p*16.,16.),w4=wn(p*24.,24.);
 float wf=w1*.625+w2*.25+w3*.125;
 float pw=clamp(rm(pf,0.,1.,wf*.9,1.),0.,1.);
 gl_FragColor=vec4(pw,w2*.6+w3*.3+w4*.1,w3*.6+w4*.4,pf);}`;

const CLOUD_AZ = 105 * D2R, CLOUD_EL = 78 * D2R;
const CLOUD_MAP = /* glsl */ `
const float CAZ=${CLOUD_AZ.toFixed(5)},CEL=${CLOUD_EL.toFixed(5)};
vec2 cloudUV(vec3 d){float e=asin(clamp(d.y,0.,1.))/CEL;return vec2(atan(d.x,-d.z)/(2.*CAZ)+.5,sqrt(e+.0036)*1.0-.06+.0);}
vec3 cloudDir(vec2 uv){float a=(uv.x-.5)*2.*CAZ;float q=uv.y+.06;float e=max(q*q-.0036,0.)*CEL;return vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));}
`;

const CLOUD_FRAG = NOISE + SKY + CLOUD_MAP + /* glsl */ `
precision highp sampler3D;
uniform sampler3D uN3;uniform vec3 uLight,uLightCol;uniform float uCover,uT,uNight;uniform int uSteps;
const float H0=1100.,H1=3300.,RR=900e3;
float shell(float ry,float H){float b=RR*ry;return -b+sqrt(b*b+2.*RR*H+H*H);}
float alt(vec3 p){return length(p+vec3(0,RR,0))-RR;}
float dn(vec3 p,float h,bool hi){
 vec3 w=vec3(uT*6.,0.,uT*2.);vec3 q=(p+w)*.000115;
 float big=texture(uN3,vec3(q.xz*.31+.13,.37)).a;
 float cov=clamp(uCover+(big-.5)*1.15,0.,1.);
 float pr=smoothstep(0.,.1,h)*smoothstep(1.,.25+.35*big,h);
 float b=texture(uN3,q*vec3(1.,1.5,1.)).r;
 float d=clamp((b*pr-(1.-cov))/max(cov,.05),0.,1.);
 if(hi&&d>0.){vec3 e=texture(uN3,q*5.3+vec3(.2,uT*.0006,.1)).rgb;float er=mix(e.g,1.-e.g,clamp(h*3.,0.,1.))*.65+e.b*.35;d=clamp((d-er*.36)/(1.-er*.36),0.,1.);}
 return d*(.45+.9*h);}
float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
void main(){vec3 rd=cloudDir(vUv);vec3 bg=skyAt(rd);
 vec3 col=vec3(0);float T=1.;
 float t0=shell(rd.y,H0),t1=shell(rd.y,H1);t1=min(t1,t0+16000.);
 if(t0<90000.){
  int N=uSteps;float dt=(t1-t0)/float(N);float t=t0+dt*h12(gl_FragCoord.xy);
  float mu=dot(rd,uLight);float ph=mix(hg(mu,.72),hg(mu,-.18),.38)+.045;
  vec3 aT=skyAt(vec3(0,1,0))*1.25+skyAt(normalize(vec3(uLight.x,.25,uLight.z)))*.25;vec3 aB=skyAt(normalize(vec3(rd.x,.12,rd.z)))*.42;
  float tw=0.,ws=0.;
  for(int i=0;i<96;i++){if(i>=N||T<.015)break;vec3 p=rd*t;float h=(alt(p)-H0)/(H1-H0);float d=dn(p,h,true);
   if(d>.002){float od=0.,ls=70.;vec3 lp=p;for(int j=0;j<6;j++){lp+=uLight*ls;float lh=(alt(lp)-H0)/(H1-H0);if(lh>1.||lh<0.)break;od+=dn(lp,lh,j<2)*ls;ls*=1.7;}
    float sig=.0105;
    float be=exp(-od*sig)+.32*exp(-od*sig*.28)+.12*exp(-od*sig*.07);
    float pw=1.-.75*exp(-d*7.);
    vec3 L=uLightCol*be*ph*pw*9.+mix(aB,aT,clamp(h*1.2,0.,1.))*(.55+.45*pw);
    float a=1.-exp(-d*sig*dt*1.4);col+=T*a*L;tw+=t*a*T;ws+=a*T;T*=1.-a;}
   t+=dt;}
  if(ws>0.){float dist=tw/ws;float f=1.-exp(-dist*.000030);col=mix(col,bg*(1.-T),f);}
  float fade=smoothstep(.0,.035,rd.y);col*=fade;T=mix(1.,T,fade);
 }
 // 高層の巻雲
 float tc=shell(rd.y,8200.);vec2 c=(rd*tc).xz*.000028+vec2(uT*.0004,0.);
 vec2 wq=vec2(texture(uN3,vec3(c*.7,.1)).a,texture(uN3,vec3(c*.7,.6)).a)-.5;
 float s=texture(uN3,vec3(c*vec2(.55,2.4)+wq*.55,.8)).a;float s2=texture(uN3,vec3(c*vec2(2.1,8.)+wq*1.4,.25)).a;
 float ci=smoothstep(.5,.86,s*.72+s2*.32)*.5*smoothstep(.02,.16,rd.y);
 float mu2=max(dot(rd,uLight),0.);
 vec3 cc=uLightCol*(.16+.5*pow(mu2,10.))*1.1+bg*.9;
 col+=T*ci*cc;T*=1.-ci;
 gl_FragColor=vec4(col,T);}`;

const DOME_FRAG = NOISE + SKY + CLOUD_MAP + /* glsl */ `
varying vec3 vD;uniform sampler2D uCA,uCB;uniform float uMix,uDisk,uNight,uTime;uniform vec3 uSunDir,uSunCol;
vec3 stars(vec3 d){vec3 c=vec3(0);vec3 q=d*92.;
 for(int k=0;k<2;k++){vec3 i=floor(q);vec3 r=h33(i+float(k)*31.);vec3 f=fract(q)-.5-(r-.5)*.62;float s=r.x*r.y;
  float b=smoothstep(.075,.0,length(f))*pow(s,6.)*10.;float tw=.75+.25*sin(uTime*(2.+r.z*5.)+r.y*40.);
  c+=b*tw*mix(vec3(1.,.82,.62),vec3(.68,.82,1.),r.z);q*=1.63;}
 float band=dot(d,normalize(vec3(.55,.42,.72)));float n=fbmT(d.xz*5.+d.y*3.,vec2(256.),6);float n2=fbmT(d.xz*11.+7.,vec2(256.),5);
 float mw=exp(-band*band*16.)*(.55+n*1.0)*(1.-.75*smoothstep(-.05,.3,n2)*exp(-band*band*90.));
 c+=max(mw,0.)*vec3(.115,.12,.17)*.62;return c;}
void main(){vec3 d=normalize(vD);vec3 c=skyAt(d);
 float mu=dot(d,uSunDir);
 if(uNight>.5){c+=stars(d)*smoothstep(0.,.25,d.y);
  float r=acos(clamp(mu,-1.,1.))/.024;if(r<1.&&uDisk>.5){vec3 X=normalize(cross(uSunDir,vec3(0,1,0))),Y=cross(X,uSunDir);vec2 m=vec2(dot(d,X),dot(d,Y))/.024;
   float cr=fbmT(m*2.3+4.,vec2(64.),5);vec3 v=voro(m*2.6+9.,vec2(64.),1.);float sh=.78+.42*cr-.18*smoothstep(.35,.1,v.x);
   c=mix(c,vec3(1.,.96,.88)*sh*3.4*(.55+.45*sqrt(1.-r*r)),smoothstep(1.,.95,r));}
  c+=vec3(.55,.66,.85)*(pow(max(mu,0.),260.)*.35+pow(max(mu,0.),24.)*.035)*uDisk;
 }else{float ds=smoothstep(.99988,.99993,mu);c+=uDisk*uSunCol*(ds*95.+pow(max(mu,0.),1800.)*3.2+pow(max(mu,0.),180.)*.35);}
 if(d.y>0.){vec2 uv=cloudUV(d);vec4 k=mix(texture2D(uCA,uv),texture2D(uCB,uv),uMix);c=c*k.a+k.rgb;}
 gl_FragColor=vec4(c,1.);}`;

function opticalTransmittance(dir, turb) {
  const RE = 6371e3, RA = 6471e3;
  const o = new THREE.Vector3(0, RE + 80, 0);
  const b = o.dot(dir), c = o.lengthSq() - RA * RA;
  const t = -b + Math.sqrt(b * b - c);
  const N = 64, dt = t / N, p = new THREE.Vector3();
  let r = 0, m = 0, z = 0;
  for (let i = 0; i < N; i++) {
    p.copy(o).addScaledVector(dir, (i + 0.5) * dt);
    const h = Math.max(0, p.length() - RE);
    r += Math.exp(-h / 8000) * dt;
    m += Math.exp(-h / 1200) * dt;
    z += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * dt;
  }
  const bm = 8.4e-6 * 1.1 * turb;
  return [5.5e-6, 13e-6, 22.4e-6].map((br, i) => Math.exp(-(br * r + bm * m + [0.65e-6, 1.881e-6, 0.085e-6][i] * z)));
}

export class Sky {
  constructor(renderer, q) {
    this.renderer = renderer;
    this.lut = makeRT(384, 192, { wrapS: THREE.RepeatWrapping });
    U.uSkyLUT.value = this.lut.texture;
    this.lutMat = fsMaterial(LUT_FRAG, {
      uLight: { value: new THREE.Vector3() },
      uScale: { value: new THREE.Vector3(1, 1, 1) },
      uGlow: { value: new THREE.Vector3() },
      uGround: { value: new THREE.Vector3(0.05, 0.09, 0.075) },
      uTurb: { value: 1 },
    });

    // 雲用 3D ノイズ
    const S = q.cloudNoise;
    this.n3 = new THREE.WebGL3DRenderTarget(S, S, S, { depthBuffer: false });
    const nt = this.n3.texture;
    nt.format = THREE.RGBAFormat;
    nt.minFilter = nt.magFilter = THREE.LinearFilter;
    nt.wrapS = nt.wrapT = nt.wrapR = THREE.RepeatWrapping;
    nt.generateMipmaps = false;
    const nm = fsMaterial(NOISE3D_FRAG, { uZ: { value: 0 } });
    for (let z = 0; z < S; z++) {
      nm.uniforms.uZ.value = (z + 0.5) / S;
      drawFS(renderer, nm, this.n3, z);
    }
    nm.dispose();

    const [cw, ch] = q.cloudSize;
    this.cloudRT = [0, 1, 2].map(() => makeRT(cw, ch, { wrapS: THREE.MirroredRepeatWrapping }));
    this.cloudMat = fsMaterial(CLOUD_FRAG, {
      uSkyLUT: U.uSkyLUT,
      uN3: { value: nt },
      uLight: U.uSunDir,
      uLightCol: { value: new THREE.Vector3() },
      uCover: { value: 0.5 },
      uT: { value: 0 },
      uNight: U.uNight,
      uSteps: { value: q.cloudSteps },
    });
    this.tiles = q.cloudTiles;
    this.tile = 0;
    this.domeU = {
      uSkyLUT: U.uSkyLUT, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uNight: U.uNight, uTime: U.uTime,
      uCA: { value: this.cloudRT[0].texture },
      uCB: { value: this.cloudRT[1].texture },
      uMix: { value: 0 },
      uDisk: { value: 1 },
    };
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 24),
      new THREE.ShaderMaterial({
        uniforms: this.domeU,
        vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
        fragmentShader: DOME_FRAG,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthFunc: THREE.LessEqualDepth,
      })
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 100; // 不透明物のあとに描いて塗りを節約
    this.envScene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null;
    this.clock = 0;
  }

  setTime(key) {
    const T = TIMES[key], az = T.az * D2R, el = T.el * D2R;
    const dir = U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const tr = opticalTransmittance(dir, T.turb);
    const night = T.night ? 1 : 0;
    U.uNight.value = night;
    const col = night ? [0.62, 0.78, 1.0] : tr;
    U.uSunCol.value.setRGB(col[0] * T.E, col[1] * T.E, col[2] * T.E);
    U.uSunE.value = T.E;
    U.uFogDensity.value = T.fog;
    U.uMist.value = T.mist;
    U.uFogTint.value.setRGB(...T.tint);
    U.uGlare.value = T.glare;
    const l = this.lutMat.uniforms;
    l.uLight.value.copy(dir);
    l.uTurb.value = T.turb;
    l.uScale.value.setScalar(night ? 0.052 : T.sky);
    l.uGlow.value.set(...(night ? [0.0016, 0.0030, 0.0062] : [0, 0, 0]));
    drawFS(this.renderer, this.lutMat, this.lut);
    this.cloudMat.uniforms.uCover.value = T.cover;
    const cl = opticalTransmittance(new THREE.Vector3(dir.x, dir.y + (key === 'dusk' ? -0.028 : 0.02), dir.z).normalize(), T.turb);
    const cm = Math.max(...cl);
    if (key === 'dusk') cl.forEach((v, i) => (cl[i] = (v / cm) * 0.62));
    this.cloudMat.uniforms.uLightCol.value.set(...(night ? [0.2, 0.27, 0.4] : cl)).multiplyScalar(night ? 0.5 : T.E * 0.62 * T.sky * 1.35);
    // 雲は切り替え時に全面を焼く
    for (const i of [0, 1]) {
      this.cloudMat.uniforms.uT.value = this.clock + i * 14;
      this.cloudRT[i].scissorTest = false;
      drawFS(this.renderer, this.cloudMat, this.cloudRT[i]);
    }
    this.clock += 28;
    this.tile = 0;
    this.domeU.uCA.value = this.cloudRT[0].texture;
    this.domeU.uCB.value = this.cloudRT[1].texture;
    this.domeU.uMix.value = 0;
    this.updateEnv();
    return T;
  }

  updateEnv() {
    const parent = this.dome.parent;
    this.envScene.add(this.dome);
    this.domeU.uDisk.value = 0;
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 10);
    if (old) old.dispose();
    this.domeU.uDisk.value = 1;
    if (parent) parent.add(this.dome);
  }

  // 一フレームに一枚の短冊だけ焼き、三枚目が仕上がったら順に入れ替える
  update() {
    const rt = this.cloudRT[2], n = this.tiles, w = rt.width;
    const x0 = Math.floor((this.tile / n) * w), x1 = Math.floor(((this.tile + 1) / n) * w);
    this.cloudMat.uniforms.uT.value = this.clock;
    rt.scissorTest = true;
    rt.scissor.set(x0, 0, x1 - x0, rt.height);
    drawFS(this.renderer, this.cloudMat, rt);
    this.tile++;
    this.domeU.uMix.value = this.tile / n;
    if (this.tile >= n) {
      this.tile = 0;
      this.clock += 14;
      const [a, b, c] = this.cloudRT;
      this.cloudRT = [b, c, a];
      this.domeU.uCA.value = b.texture;
      this.domeU.uCB.value = c.texture;
      this.domeU.uMix.value = 0;
    }
  }
}
