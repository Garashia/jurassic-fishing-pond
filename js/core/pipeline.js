// 描画パイプライン
//  反射 → 不透明(HDR,MSAA) → 霧を合成しつつ転写 → 水・粒子 → (釣果: 背景ぼかし+魚) → ブルーム/光芒 → トーンマップ → FXAA
import * as THREE from 'three';
import { U, pick } from './env.js';
import { SKY, FOG, NOISE } from './glsl.js';
import { makeRT, drawFS, fsMaterial } from './bake.js';

const BLIT = SKY + FOG + /* glsl */ `
uniform sampler2D tC,tD;uniform mat4 uInvPV;uniform vec3 uCam;uniform float uFlip;
void main(){float z=texture2D(tD,vUv).r;vec3 c=texture2D(tC,vUv).rgb;
 if(z<.999999){vec4 p=uInvPV*vec4(vUv*2.-1.,z*2.-1.,1.);vec3 w=p.xyz/p.w;if(w.y>-.05)c=applyFog(c,uCam,w);}
 c=min(c,vec3(400.));
 #ifdef DEPTH
 gl_FragDepth=z;
 #endif
 gl_FragColor=vec4(c,1.);}`;

const DOWN = /* glsl */ `
uniform sampler2D t;uniform vec2 px;uniform float uFirst;
vec3 s(vec2 o){return min(texture2D(t,vUv+o*px).rgb,vec3(120.));}
float kw(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b))*.25);}
void main(){vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),e=s(vec2(0));
 vec3 f=s(vec2(-2,-2)),g=s(vec2(0,-2)),h=s(vec2(2,-2)),i=s(vec2(-2,0)),j=s(vec2(2,0)),k=s(vec2(-2,2)),l=s(vec2(0,2)),m=s(vec2(2,2));
 if(uFirst>.5){vec3 A=(a+b+c+d)*.25,B=(f+g+i+e)*.25,C=(g+h+e+j)*.25,D=(i+e+k+l)*.25,E=(e+j+l+m)*.25;
  float wa=kw(A)*.5,wb=kw(B)*.125,wc=kw(C)*.125,wd=kw(D)*.125,we=kw(E)*.125;
  vec3 o=(A*wa+B*wb+C*wc+D*wd+E*we)/(wa+wb+wc+wd+we);float lum=dot(o,vec3(.2126,.7152,.0722));o*=smoothstep(.55,2.6,lum)*.9+.1;gl_FragColor=vec4(o,1.);}
 else gl_FragColor=vec4((a+b+c+d)*.125+(g+i+j+l)*.0625+(f+h+k+m)*.03125+e*.125,1.);}`;

const UP = /* glsl */ `
uniform sampler2D t,tB;uniform vec2 px;uniform float uMix;
void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)*px).rgb*w;}
 gl_FragColor=vec4(texture2D(tB,vUv).rgb+c/16.*uMix,1.);}`;

const RAYS = NOISE + /* glsl */ `
uniform sampler2D tD,tC;uniform vec2 uSun;uniform float uAsp,uInt;
void main(){vec2 d=uSun-vUv;float l=length(d*vec2(uAsp,1.));float j=h12(gl_FragCoord.xy);vec3 s=vec3(0);
 vec2 st=d/32.*.92;vec2 p=vUv+st*j;float w=1.;
 for(int i=0;i<32;i++){float z=texture2D(tD,p).r;vec2 q=(p-uSun)*vec2(uAsp,1.);if(z>=.999999&&p.y<1.){vec3 c=min(texture2D(tC,p).rgb,vec3(6.));s+=c*w*exp(-dot(q,q)*9.);}w*=.965;p+=st;}
 gl_FragColor=vec4(s/32.*uInt*exp(-l*1.5),1.);}`;

// 黄金角スパイラルの玉ボケ
const BOKEH = NOISE + /* glsl */ `
uniform sampler2D t;uniform vec2 px;uniform float uR;
void main(){vec3 s=vec3(0);float W=0.;float a0=h12(gl_FragCoord.xy)*.9;
 for(int i=0;i<TAPS;i++){float f=float(i)+.5;float r=sqrt(f/float(TAPS));float a=f*2.39996+a0;vec3 c=min(texture2D(t,vUv+vec2(cos(a),sin(a))*r*uR*px).rgb,vec3(30.));
  float w=1.+max(c.r,max(c.g,c.b))*1.1;w*=.75+.35*r;s+=c*w;W+=w;}
 gl_FragColor=vec4(s/W,1.);}`;

// ボケの粒子感を 9 点でならしながら写す
const COPY = `uniform sampler2D t;uniform float uDim;uniform vec2 px;void main(){vec2 q=vUv-.5;vec3 c=texture2D(t,vUv).rgb;
 if(uDim>0.){c*=.2;for(int i=0;i<8;i++){float a=float(i)*.7854+.4;c+=texture2D(t,vUv+vec2(cos(a),sin(a))*px*(i%2==0?1.6:3.1)).rgb*.1;}}
 gl_FragColor=vec4(c*mix(1.,1.-dot(q,q)*1.3,uDim),1.);}`;

export const GRADE = /* glsl */ `
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
vec3 grade(vec3 c){c=aces(c*1.65);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.10);
 c=mix(c,c*c*(3.-2.*c),.16);return clamp(c,0.,1.);}
vec3 toSRGB(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}`;

const FINAL = NOISE + GRADE + /* glsl */ `
uniform sampler2D t,tBloom,tRays;uniform float uExp,uBloom,uRays,uTime,uVig,uFlash,uAsp,uNight;
void main(){vec2 q=vUv-.5;float r2=dot(q,q);vec2 ca=q*r2*.0045;
 vec3 c=vec3(texture2D(t,vUv+ca).r,texture2D(t,vUv).g,texture2D(t,vUv-ca).b);
 c+=texture2D(tBloom,vUv).rgb*uBloom;c+=texture2D(tRays,vUv).rgb*uRays;
 c*=uExp;c*=1.-uVig*smoothstep(.10,.62,r2);
 if(uNight>0.){float l=dot(c,vec3(.12,.58,.30));float k=uNight*smoothstep(.75,.02,l)*.62;c=mix(c,l*vec3(.66,.92,1.42),k);} // 暗所では色が抜けて青へ寄る
 c=toSRGB(grade(c));c+=uFlash;
 c+=(h12(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.011;
 gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`;

const FXAA = /* glsl */ `
uniform sampler2D t;uniform vec2 px;uniform float uSharp;
void main(){vec4 m=texture2D(t,vUv);float n=texture2D(t,vUv+vec2(0,px.y)).a,s=texture2D(t,vUv-vec2(0,px.y)).a,e=texture2D(t,vUv+vec2(px.x,0)).a,w=texture2D(t,vUv-vec2(px.x,0)).a;
 float mn=min(m.a,min(min(n,s),min(e,w))),mx=max(m.a,max(max(n,s),max(e,w))),rg=mx-mn;
 if(rg<max(.045,mx*.10)){vec3 b=(texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb+texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb)*.25;gl_FragColor=vec4(clamp(m.rgb+(m.rgb-b)*uSharp,0.,1.),1.);return;}
 float nw=texture2D(t,vUv+px*vec2(-1,1)).a,ne=texture2D(t,vUv+px).a,sw=texture2D(t,vUv-px).a,se=texture2D(t,vUv+px*vec2(1,-1)).a;
 vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float rd=max((nw+ne+sw+se)*.03125,.0078);float rc=1./(min(abs(d.x),abs(d.y))+rd);d=clamp(d*rc,-8.,8.)*px;
 vec3 A=.5*(texture2D(t,vUv+d*(1./3.-.5)).rgb+texture2D(t,vUv+d*(2./3.-.5)).rgb);
 vec4 b1=texture2D(t,vUv-d*.5),b2=texture2D(t,vUv+d*.5);vec3 B=A*.5+.25*(b1.rgb+b2.rgb);float lb=dot(B,vec3(.299,.587,.114));
 gl_FragColor=vec4((lb<mn||lb>mx)?A:B,1.);}`;

export class Pipeline {
  constructor(renderer, q) {
    this.renderer = renderer;
    this.q = q;
    this.bloomN = q.bloomLevels;
    const fog = pick('uSkyLUT', 'uFogDensity', 'uFogHeight', 'uMist', 'uGlare', 'uTime', 'uNight', 'uFogTint', 'uSunDir', 'uSunCol');
    const blitU = () => ({ ...fog, tC: { value: null }, tD: { value: null }, uInvPV: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() } });
    this.mBlit = fsMaterial(BLIT, blitU(), { defines: { DEPTH: 1 }, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.mBlitR = fsMaterial(BLIT, blitU());
    this.mDown = fsMaterial(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mUp = fsMaterial(UP, { t: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() }, uMix: { value: 0.9 } });
    this.mRays = fsMaterial(RAYS, { tD: { value: null }, tC: { value: null }, uSun: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uInt: { value: 1 } });
    this.mBokeh = fsMaterial(BOKEH, { t: { value: null }, px: { value: new THREE.Vector2() }, uR: { value: 10 } }, { defines: { TAPS: q.bokehTaps } });
    this.mCopy = fsMaterial(COPY, { t: { value: null }, uDim: { value: 0 }, px: { value: new THREE.Vector2() } });
    this.mFinal = fsMaterial(FINAL, {
      t: { value: null }, tBloom: { value: null }, tRays: { value: null }, uExp: { value: 1 }, uBloom: { value: q.bloom }, uRays: { value: 1 },
      uTime: U.uTime, uNight: U.uNight, uVig: { value: 0.42 }, uFlash: { value: 0 }, uAsp: { value: 1 },
    });
    this.mFxaa = fsMaterial(FXAA, { t: { value: null }, px: { value: new THREE.Vector2() }, uSharp: { value: 0.22 } });
    this.exposure = 1;
    this.blur = 0;
    this.sun = new THREE.Vector3();
    this.rts = [];
  }

  setSize(w, h) {
    w = Math.max(16, Math.round(w));
    h = Math.max(16, Math.round(h));
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.dispose();
    const q = this.q, add = (rt) => (this.rts.push(rt), rt);
    const depth = (W, H) => {
      const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
      d.format = THREE.DepthFormat;
      return d;
    };
    this.rtScene = add(makeRT(w, h, { depthBuffer: true, samples: q.samples, depthTexture: depth(w, h) }));
    this.rtMain = add(makeRT(w, h, { depthBuffer: true, samples: 0 }));
    const rw = Math.round(w * q.reflScale), rh = Math.round(h * q.reflScale);
    this.rtRefl0 = add(makeRT(rw, rh, { depthBuffer: true, depthTexture: depth(rw, rh) }));
    this.rtRefl = add(makeRT(rw, rh));
    this.rtBlur = add(makeRT(Math.ceil(w / 2), Math.ceil(h / 2)));
    this.rtHero = add(makeRT(w, h, { depthBuffer: true, samples: q.heroSamples }));
    this.rtRays = add(makeRT(Math.ceil(w / 4), Math.ceil(h / 4)));
    this.rtLdr = add(makeRT(w, h, { type: THREE.UnsignedByteType }));
    this.down = [];
    this.up = [];
    let bw = w, bh = h;
    for (let i = 0; i < this.bloomN; i++) {
      bw = Math.max(2, bw >> 1);
      bh = Math.max(2, bh >> 1);
      this.down.push(add(makeRT(bw, bh)));
      if (i < this.bloomN - 1) this.up.push(add(makeRT(bw, bh)));
    }
  }

  dispose() {
    for (const r of this.rts) {
      r.depthTexture?.dispose();
      r.dispose();
    }
    this.rts = [];
  }

  render({ world, fx, camera, water, hero }) {
    const r = this.renderer;
    r.autoClear = true;
    r.shadowMap.needsUpdate = (this.n = (this.n ?? -1) + 1) % this.q.shadowEvery === 0;
    // 1. 反射
    const rc = water.setupReflection(camera);
    rc.layers.set(0);
    if (!this.q.reflDetail) rc.layers.disable(1);
    else rc.layers.enable(1);
    r.setRenderTarget(this.rtRefl0);
    r.render(world, rc);
    const br = this.mBlitR.uniforms;
    br.tC.value = this.rtRefl0.texture;
    br.tD.value = this.rtRefl0.depthTexture;
    br.uInvPV.value.multiplyMatrices(rc.matrixWorld, rc.projectionMatrixInverse);
    br.uCam.value.setFromMatrixPosition(rc.matrixWorld);
    drawFS(r, this.mBlitR, this.rtRefl);
    // 2. 不透明物
    r.setRenderTarget(this.rtScene);
    r.render(world, camera);
    // 3. 霧をかけて転写（深度も書き戻す）
    const b = this.mBlit.uniforms;
    b.tC.value = this.rtScene.texture;
    b.tD.value = this.rtScene.depthTexture;
    b.uInvPV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    b.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    drawFS(r, this.mBlit, this.rtMain);
    // 4. 水と透過物
    const w = water.uniforms;
    w.tScene.value = this.rtScene.texture;
    w.tDepth.value = this.rtScene.depthTexture;
    w.tRefl.value = this.rtRefl.texture;
    w.uInvPV.value.copy(b.uInvPV.value);
    w.uRes.value.set(this.w, this.h);
    r.autoClear = false;
    r.setRenderTarget(this.rtMain);
    r.render(fx, camera);
    r.autoClear = true;
    let src = this.rtMain.texture;
    // 5. 釣果の見せ場
    if (hero && (this.blur > 0.001 || hero.scene.visible)) {
      if (this.blur > 0.001) {
        this.mBokeh.uniforms.t.value = src;
        this.mBokeh.uniforms.px.value.set(1 / this.w, 1 / this.h);
        this.mBokeh.uniforms.uR.value = this.blur * Math.min(this.w, this.h) * 0.030;
        drawFS(r, this.mBokeh, this.rtBlur);
      }
      this.mCopy.uniforms.t.value = this.blur > 0.001 ? this.rtBlur.texture : src;
      this.mCopy.uniforms.uDim.value = this.blur * 0.8;
      this.mCopy.uniforms.px.value.set(2 / this.w, 2 / this.h);
      r.setRenderTarget(this.rtHero);
      r.clear();
      drawFS(r, this.mCopy, this.rtHero);
      r.autoClear = false;
      r.setRenderTarget(this.rtHero);
      r.render(hero.scene, hero.camera);
      r.autoClear = true;
      src = this.rtHero.texture;
    }
    // 6. ブルーム
    let prev = src, pw = this.w, ph = this.h;
    this.down.forEach((d, i) => {
      const m = this.mDown.uniforms;
      m.t.value = prev;
      m.px.value.set(1 / pw, 1 / ph);
      m.uFirst.value = i === 0 ? 1 : 0;
      drawFS(r, this.mDown, d);
      prev = d.texture;
      pw = d.width;
      ph = d.height;
    });
    for (let i = this.up.length - 1; i >= 0; i--) {
      const m = this.mUp.uniforms;
      const s = i === this.up.length - 1 ? this.down[i + 1] : this.up[i + 1];
      m.t.value = s.texture;
      m.tB.value = this.down[i].texture;
      m.px.value.set(1 / s.width, 1 / s.height);
      drawFS(r, this.mUp, this.up[i]);
    }
    // 7. 光芒
    const f = this.mFinal.uniforms;
    this.sun.copy(U.uSunDir.value).multiplyScalar(1000).add(camera.position).project(camera);
    const front = U.uSunDir.value.dot(camera.getWorldDirection(new THREE.Vector3())) > 0.1;
    const off = Math.max(Math.abs(this.sun.x), Math.abs(this.sun.y));
    const ray = front ? Math.max(0, 1 - Math.max(0, off - 0.9) / 0.6) * (1 - U.uNight.value * 0.55) : 0;
    f.uRays.value = ray * (1 - this.blur * 0.6) * U.uGlare.value * 0.8;
    if (ray > 0) {
      const m = this.mRays.uniforms;
      m.tD.value = this.rtScene.depthTexture;
      m.tC.value = this.rtScene.texture;
      m.uSun.value.set(this.sun.x * 0.5 + 0.5, this.sun.y * 0.5 + 0.5);
      m.uAsp.value = this.w / this.h;
      m.uInt.value = 0.62;
      drawFS(r, this.mRays, this.rtRays);
    }
    f.t.value = src;
    f.tBloom.value = this.up[0].texture;
    f.tRays.value = this.rtRays.texture;
    f.uExp.value = this.exposure;
    f.uAsp.value = this.w / this.h;
    drawFS(r, this.mFinal, this.rtLdr);
    this.mFxaa.uniforms.t.value = this.rtLdr.texture;
    this.mFxaa.uniforms.px.value.set(1 / this.w, 1 / this.h);
    drawFS(r, this.mFxaa, null);
  }
}
