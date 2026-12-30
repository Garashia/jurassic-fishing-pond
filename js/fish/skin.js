// 魚の皮膚とひれのテクスチャ焼き込み
import * as THREE from 'three';
import { bake, bakeNormal } from '../core/bake.js';

export const SCALE = { smooth: 0, ganoid: 1, cycloid: 2, denticle: 3, shell: 4 };
export const PAT = { none: 0, bars: 1, lines: 2, spots: 3, rings: 4, mottle: 5, net: 6, saddle: 7, band: 8, tail: 9, mask: 10 };

const COMMON = /* glsl */ `
uniform vec3 cB,cS,cL,cA;uniform vec4 pt,sc,hd,ey;uniform float rl,metal,seed,op,gill,latV,asp;
const vec2 P=vec2(512.);
float rnd;
// 鱗。戻り値は高さ、rnd に鱗ごとの乱数
float scales(vec2 q){rnd=.5;
 if(sc.x<.5)return .5+.18*fbmT(q*vec2(1.2,2.),P,4);
 if(sc.x<1.5){q.x-=q.y*.34;vec2 id=floor(q),f=fract(q)-.5;rnd=h12(id+seed);float d=max(abs(f.x),abs(f.y));
  return .26+smoothstep(.5,.43,d)*(.40+.16*rnd-f.x*.20)+.045*gn(q*7.,P);}
 if(sc.x<2.5){float c=floor(q.x);float fx=q.x-c;
  for(int k=-1;k<=0;k++){float cc=c+float(k);float sh=mod(cc,2.)*.5;float r=floor(q.y+sh);vec2 o=vec2(fx-float(k),(fract(q.y+sh)-.5)*1.06);float d=length(o*vec2(.86,1.55));
   if(d<1.02||k==0){rnd=h12(vec2(cc,r)+seed);return smoothstep(1.04,.84,d)*(.62+.22*rnd)+.26*(1.-o.x)*.6+.05*sin(o.x*40.)*.5;}}
  return .3;}
 if(sc.x<3.5){vec3 v=voro(q*1.6,P,.9);rnd=v.z;return .4+.4*smoothstep(.6,.1,v.x);}
 float r=sin(q.x*6.2831);rnd=.5+.5*r;return .5+.42*r*smoothstep(1.02,.55,abs(vUv.y-.5)*2.)+.05*gn(q*vec2(8.,2.),P);}
float opE(float V){return op-.52*(V-.47)*(V-.47);}
void setup(out float T,out float V){T=vUv.x*(1.+rl)-rl;V=1.-vUv.y;}
`;

const HEIGHT = COMMON + /* glsl */ `
void main(){float T,V;setup(T,V);
 float b=sc.x>3.5?1.:smoothstep(0.,.006,T-opE(V));
 vec2 q=vec2((T-op)*sc.z,V*sc.y);float s=scales(q);float r=rnd;float h=mix(.45,s,sc.w)*b;
 // 頭骨の縫合線と装飾
 vec3 v=voro(vec2(T*22.,V*6.)+vec2(fbmT(vec2(T*30.,V*8.),P,3))*.7,P,1.);float su=smoothstep(.0,.10,v.y-v.x);
 float orn=gn(vec2(T*170.,V*62.),P)*.5+.5;float hh=.42+hd.y*(.30*su+.10*v.z+.16*orn*su)+.05*fbmT(vec2(T*60.,V*20.),P,4);
 h+=(1.-b)*(hh+.14*smoothstep(opE(V)-.05,opE(V)-.004,T));
 // 側線
 h-=b*(1.-step(3.5,sc.x))*smoothstep(.013,.002,abs(V-latV-.02*sin(T*3.)))*(.28+.2*sin(q.x*6.2831));
 // えら孔
 for(int i=0;i<5;i++){if(gill<.5)break;float x=op-.012-float(i)*.021+(V-.5)*.05;h-=.6*smoothstep(.0042,.0,abs(T-x))*smoothstep(.13,.09,abs(V-gill+1.));}
 // 口
 float m=smoothstep(.022,.0,abs(V-hd.w))*smoothstep(hd.z,hd.z*.88,T);h-=m*.7;
 // 眼のまわり
 float d=length(vec2(T-ey.x,(V-ey.y)*asp))/ey.z;h+=.22*smoothstep(1.75,1.25,d)*smoothstep(.9,1.15,d);
 gl_FragColor=vec4(h,r,b,m);}`;

const COLOR = COMMON + /* glsl */ `uniform sampler2D uH;
float pattern(float T,float V,float n){int k=int(pt.x+.5);float w=pt.z;
 if(k==1)return smoothstep(w,w-.22,abs(fract(T*pt.y+n*.16+sin(V*5.)*.04)-.5)*2.)*smoothstep(.98,.70,V);
 if(k==2)return smoothstep(w,w-.25,abs(fract(V*pt.y+n*.05)-.5)*2.)*smoothstep(.10,.2,T)*smoothstep(.86,.7,V);
 if(k==3){vec3 v=voro(vec2(T*pt.y,V*pt.y*asp)+n*.3,P,.75);return smoothstep(w,w-.09,v.x+(v.z-.5)*.16)*smoothstep(.85,.6,V);}
 if(k==4){vec3 v=voro(vec2(T*pt.y,V*pt.y*asp)+n*.4,P,.7);float r=w+(v.z-.5)*.12;return max(smoothstep(.11,.045,abs(v.x-r)),smoothstep(.10,.05,v.x)*.6)*smoothstep(.85,.62,V);}
 if(k==5)return smoothstep(-.05,.2,fbmT(vec2(T*pt.y,V*pt.y*asp)+seed,P,5)+w-.5)*smoothstep(.95,.6,V);
 if(k==6){vec3 v=voro(vec2(T*pt.y,V*pt.y*asp)+n*.5,P,.95);return smoothstep(w,w*.35,v.y-v.x)*smoothstep(.88,.66,V);}
 if(k==7)return smoothstep(w,w-.25,abs(fract(T*pt.y+n*.2)-.5)*2.)*smoothstep(.44+n*.14,.24,V);
 if(k==8)return smoothstep(w,w*.55,abs(V-latV+n*.025))*smoothstep(-.02,.12,T);
 if(k==9)return smoothstep(w-.16,w+.16,T+n*.06);
 if(k==10)return smoothstep(.042,.02,abs(T-ey.x+(V-ey.y)*.10))+smoothstep(.05,.025,abs(T-w))*smoothstep(1.,.8,V);
 return 0.;}
void main(){float T,V;setup(T,V);vec4 H=texture2D(uH,vUv);float b=H.b;
 float n=fbmT(vec2(T*7.,V*4.)+seed*3.,P,6);float n2=fbmT(vec2(T*40.,V*22.)+seed,P,4);
 vec3 c=mix(cB,cS,smoothstep(.13,.40,V+n*.12));c=mix(c,cL,smoothstep(.56,.84,V+n*.07));
 float p=clamp(pattern(T,V,n),0.,1.)*pt.w;if(sc.x>3.5)p=smoothstep(.2,.75,sin(T*pt.y+n*2.)*.5+.5+n*.4)*pt.w;
 c=mix(c,cA,p);
 c*=1.+n*.26+n2*.16;
 float s=mix(1.,smoothstep(.22,.60,H.r),sc.w*b);
 c*=mix(1.,.34+.66*s,.85)*mix(1.,.80+.40*H.g,b*step(.5,sc.x));
 // 頭は骨の質感で少し濃く
 vec3 hc=mix(c,mix(cB,cS,.45)*1.05,.42*hd.y);hc*=.72+.5*smoothstep(.35,.75,H.r);c=mix(hc,c,b);
 c*=mix(.42,1.,smoothstep(.0,.013,abs(T-opE(V)-.002)+smoothstep(.40,.52,abs(V-.47))*.02));
 for(int i=0;i<5;i++){if(gill<.5)break;float x=op-.012-float(i)*.021+(V-.5)*.05;c*=1.-.8*smoothstep(.0045,.0,abs(T-x))*smoothstep(.13,.09,abs(V-gill+1.));}
 c=mix(c,vec3(.10,.018,.014),H.a*.95);
 float lp=smoothstep(.06,.03,abs(V-hd.w))*smoothstep(hd.z*1.05,hd.z*.9,T)*(1.-H.a);c=mix(c,c*1.25+.02,lp*.5);
 float d=length(vec2(T-ey.x,(V-ey.y)*asp))/ey.z;c*=mix(.22,1.,smoothstep(.95,1.32,d));
 c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.88);gl_FragColor=vec4(max(c,vec3(.002)),1.);}`;

const ORM = COMMON + /* glsl */ `uniform sampler2D uH;
void main(){float T,V;setup(T,V);vec4 H=texture2D(uH,vUv);float s=smoothstep(.25,.62,H.r);
 float side=smoothstep(.08,.35,V)*(1.-.35*smoothstep(.8,1.,V));
 float ro=mix(.62,.26,s*sc.w)+.10*fbmT(vec2(T*50.,V*24.),P,3);if(sc.x>2.5&&sc.x<3.5)ro=.58;if(sc.x<.5)ro=.46;ro=mix(ro,.9,H.a);
 float me=metal*side*mix(.55,1.,s)*(.75+.5*H.g)*(1.-H.a);
 gl_FragColor=vec4(clamp(.45+.75*H.r,0.,1.),clamp(ro,.12,1.),clamp(me,0.,.95),1.);}`;

const FIN = /* glsl */ `uniform vec3 cF,cE,cA;uniform vec4 fp;uniform float seed,solid;uniform int uMode;const vec2 P=vec2(512.);
void main(){float u=vUv.x*24.,v=vUv.y;float f1=abs(fract(u)-.5)*2.;float f2=abs(fract(u*2.+.5)-.5)*2.;float sp=smoothstep(.40,.62,v+.08*sin(floor(u)*3.));
 float ray=mix(smoothstep(.62,.18,f1),smoothstep(.78,.30,f2),sp);float seg=smoothstep(.10,.28,abs(fract(v*34.+floor(u)*.37)-.5)*2.);
 float h=ray*(.82+.18*seg)*(1.-.45*v);float n=fbmT(vec2(vUv.x*7.,v*5.)+seed,P,5);
 if(uMode==0){gl_FragColor=vec4(h,0.,0.,1.);return;}
 vec3 c=mix(cF,cE,smoothstep(.18,1.,v+n*.25));
 float k=0.;if(fp.x>.5&&fp.x<1.5)k=smoothstep(fp.z,fp.z-.2,abs(fract(v*fp.y+n*.3)-.5)*2.);else if(fp.x>1.5){vec3 q=voro(vec2(vUv.x*fp.y*1.7,v*fp.y)+n*.4,P,.8);k=smoothstep(fp.z,fp.z-.12,q.x);}
 c=mix(c,cA,k*fp.w);c*=(.60+.55*ray)*(1.+n*.35);
 float a=mix(mix(.66,.30,v),.97,ray);a=mix(a,1.,solid);
 float tip=.90+.10*ray+.03*n;a*=smoothstep(tip,tip-.035,v)*smoothstep(1.,.985,v);a=mix(a,1.,smoothstep(.12,.0,v));
 gl_FragColor=vec4(max(c,vec3(.002)),a);}`;

const col = (h) => ({ value: new THREE.Color(h) });
const v4 = (a, d = [0, 0, 0, 0]) => ({ value: new THREE.Vector4(...(a ?? d)) });

export function bakeSkin(renderer, sp, size, info) {
  const s = sp.skin, U = {
    cB: col(s.back), cS: col(s.side), cL: col(s.belly), cA: col(s.acc ?? s.back),
    pt: v4(s.pat ? [PAT[s.pat[0]], ...s.pat.slice(1)] : null),
    sc: v4([SCALE[s.scale ?? 'cycloid'], s.rows ?? 18, info.cols, s.amt ?? 1]),
    hd: v4([0, s.bone ?? 0.5, info.ml, info.mv]),
    ey: v4([info.et, info.ev, info.er, 0]),
    rl: { value: info.rl }, metal: { value: s.metal ?? 0.35 }, seed: { value: info.seed }, op: { value: info.op },
    gill: { value: s.gill ? 1 + (s.gill === true ? 0.5 : s.gill) : 0 }, latV: { value: s.lat ?? 0.45 }, asp: { value: info.asp },
  };
  const o = { wrap: THREE.ClampToEdgeWrapping, half: true, aniso: 8 };
  const H = bake(renderer, size, HEIGHT, U, o);
  H.texture.wrapS = H.texture.wrapT = THREE.ClampToEdgeWrapping;
  const uH = { value: H.texture };
  const map = bake(renderer, size, COLOR, { ...U, uH }, o);
  const orm = bake(renderer, size, ORM, { ...U, uH }, { ...o, half: false });
  const nor = bakeNormal(renderer, size, H.texture, (size[0] / 1024) * (s.relief ?? 1) * 2.4);
  nor.texture.wrapS = nor.texture.wrapT = THREE.ClampToEdgeWrapping;
  nor.texture.anisotropy = 8;
  H.dispose();
  return { map: map.texture, orm: orm.texture, normal: nor.texture, dispose() { map.dispose(); orm.dispose(); nor.dispose(); } };
}

export function bakeFin(renderer, sp, size) {
  const s = sp.skin, f = s.fin ?? {}, U = {
    cF: col(f.base ?? s.side), cE: col(f.edge ?? s.back), cA: col(f.acc ?? s.acc ?? s.back), fp: v4(f.pat), seed: { value: 3.1 }, solid: { value: f.solid ?? 0 }, uMode: { value: 0 },
  };
  const H = bake(renderer, [size, size / 2], FIN, U, { half: true });
  const nor = bakeNormal(renderer, [size, size / 2], H.texture, 1.6);
  U.uMode.value = 1;
  const map = bake(renderer, [size, size / 2], FIN, U, { half: true });
  map.texture.wrapT = nor.texture.wrapT = THREE.ClampToEdgeWrapping;
  H.dispose();
  return { map: map.texture, normal: nor.texture, dispose() { map.dispose(); nor.dispose(); } };
}
