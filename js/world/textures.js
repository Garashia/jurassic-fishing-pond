// 地面・樹皮・木材・水面のテクスチャを GPU で焼く
import * as THREE from 'three';
import { bake, bakeNormal } from '../core/bake.js';
import { U } from '../core/env.js';

function material(renderer, size, heightFrag, colorFrag, strength, rough) {
  const h = bake(renderer, size, heightFrag, {}, { half: true });
  const color = bake(renderer, size, 'uniform sampler2D uH;\n' + colorFrag, { uH: { value: h.texture } });
  const normal = bakeNormal(renderer, size, h.texture, strength, rough);
  h.dispose();
  return { color: color.texture, normal: normal.texture };
}

export function bakeTextures(renderer, q) {
  const S = q.texSize;
  const T = {};
  // 岩：層理と割れ目
  T.rock = material(
    renderer, S,
    `void main(){vec2 p=vUv;vec2 w=vec2(fbmT(p*4.,vec2(4.),5),fbmT(p*4.+2.3,vec2(4.),5));
     float n=fbmT(p*6.+w*.8,vec2(6.),7)*.5+.5;vec3 v=voro(p*vec2(5.,7.)+w*1.1,vec2(5.,7.),1.);vec3 v2=voro(p*vec2(13.,17.)+w*1.8,vec2(13.,17.),1.);
     float cr=smoothstep(.0,.09,v.y-v.x),cr2=smoothstep(.0,.13,v2.y-v2.x);
     float st=sin((p.y*22.+w.x*2.6)*6.2831)*.5+.5;
     float h=.45*n+.22*v.z*cr+.14*v2.z+.035*st;h*=.55+.45*cr;h*=.85+.15*cr2;
     gl_FragColor=vec4(h,cr,v.z,n);}`,
    `void main(){vec4 H=texture2D(uH,vUv);float n=fbmT(vUv*9.,vec2(9.),6)*.5+.5;float l=fbmT(vUv*5.+3.,vec2(5.),6);
     vec3 c=mix(vec3(.075,.068,.058),vec3(.245,.222,.185),smoothstep(.12,.78,H.r));
     c=mix(c,vec3(.205,.150,.098),smoothstep(.45,.75,n)*.5);
     c*=.82+.36*H.b;
     c=mix(c,vec3(.060,.078,.030),smoothstep(.10,.34,l)*.75);
     c=mix(c,vec3(.27,.27,.20),smoothstep(.62,.72,n)*smoothstep(.2,.0,abs(l-.05))*.35);
     c*=.45+.55*H.g;
     gl_FragColor=vec4(sqrt(c),H.r);}`,
    S / 90, '.92-.28*h'
  );
  // 林床：苔と落ち葉
  T.soil = material(
    renderer, S,
    `void main(){vec2 p=vUv;float n=fbmT(p*8.,vec2(8.),7)*.5+.5;float h=n*.45;
     for(int k=0;k<4;k++){float s=14.+float(k)*7.;vec2 q=p*s;vec2 i=floor(q);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y);vec2 id=mod(g,s);vec2 r=h22(id+float(k)*19.);vec2 o=g+r-q;float a=h12(id+3.)*6.2831;
       vec2 e=vec2(dot(o,vec2(cos(a),sin(a))),dot(o,vec2(-sin(a),cos(a))));float d=length(e*vec2(1.25,3.6+r.x*3.));
       if(r.y>.35)h=max(h,(.50+.13*float(k)*r.x+.10*r.x)*smoothstep(.72,.60,d)-abs(e.y)*.35);}}
     float m=smoothstep(.02,.3,fbmT(p*5.+1.7,vec2(5.),5));float mo=fbmT(p*60.,vec2(60.),3)*.5+.5;h=mix(h,.55+mo*.22,m*.85);
     gl_FragColor=vec4(h,m,n,1.);}`,
    `void main(){vec4 H=texture2D(uH,vUv);float t=fbmT(vUv*22.,vec2(22.),4)*.5+.5;
     vec3 lf=mix(vec3(.050,.032,.017),vec3(.150,.090,.040),smoothstep(.3,.75,H.r)*t*1.5);
     lf=mix(lf,vec3(.16,.115,.045),smoothstep(.62,.7,t)*.5);
     vec3 ms=mix(vec3(.020,.040,.010),vec3(.095,.142,.030),smoothstep(.5,.78,H.r));ms=mix(ms,vec3(.12,.125,.03),t*.28);
     vec3 c=mix(lf,ms,H.g*.9);gl_FragColor=vec4(sqrt(c),H.r);}`,
    S / 130, '.96-.12*h'
  );
  // 汀の砂利
  T.sand = material(
    renderer, S,
    `void main(){vec2 p=vUv;float h=fbmT(p*vec2(5.,9.),vec2(5.,9.),6)*.16+.22;h+=fbmT(p*110.,vec2(110.),2)*.05;
     for(int k=0;k<3;k++){float s=9.+float(k)*13.;vec3 v=voro(p*s+float(k)*2.,vec2(s),.8);float keep=step(.52-.12*float(k),v.z);
      float r=.30+.2*fract(v.z*7.);h=max(h,keep*(.34+.34*fract(v.z*13.))*sqrt(max(0.,1.-pow(v.x/r,2.))));}
     gl_FragColor=vec4(h,0.,0.,1.);}`,
    `void main(){float h=texture2D(uH,vUv).r;float n=fbmT(vUv*7.,vec2(7.),6)*.5+.5;vec3 v=voro(vUv*22.+2.,vec2(22.),.8);
     vec3 c=mix(vec3(.17,.135,.09),vec3(.30,.245,.165),n);vec3 st=mix(vec3(.12,.115,.105),vec3(.34,.30,.24),fract(v.z*5.));
     c=mix(c,st,smoothstep(.28,.4,h));c*=.62+.6*smoothstep(.1,.5,h);gl_FragColor=vec4(sqrt(c),h);}`,
    S / 130, '.95-.25*h'
  );
  const S2 = S / 2;
  T.bark = material(
    renderer, S2,
    `void main(){vec2 p=vUv;float w=fbmT(p*vec2(4.,8.),vec2(4.,8.),5);vec3 v=voro(p*vec2(8.,18.)+w*vec2(1.2,2.),vec2(8.,18.),1.);
     float h=smoothstep(0.,.42,v.y-v.x)*.6+.25*(fbmT(p*vec2(28.,14.),vec2(28.,14.),4)*.5+.5)+.12*v.z;gl_FragColor=vec4(h,v.z,0.,1.);}`,
    `void main(){vec4 H=texture2D(uH,vUv);float n=fbmT(vUv*6.,vec2(6.),5)*.5+.5;vec3 c=mix(vec3(.026,.019,.013),vec3(.135,.098,.066),H.r);
     c=mix(c,vec3(.075,.095,.035),smoothstep(.5,.75,n)*.6);gl_FragColor=vec4(sqrt(c*(.8+.4*H.g)),H.r);}`,
    S2 / 70, '.95-.1*h'
  );
  // 桟橋の古材（U が木目方向）
  T.wood = material(
    renderer, S2,
    `void main(){vec2 p=vUv;float k=0.;vec3 v=voro(p*vec2(2.,4.),vec2(2.,4.),.7);float kn=smoothstep(.22,.0,v.x)*step(.62,v.z);
     float w=fbmT(p*vec2(2.,6.),vec2(2.,6.),4)*.9+kn*.7;float g=sin((p.y*26.+w*3.)*6.2831)*.5+.5;
     float f=fbmT(p*vec2(6.,120.),vec2(6.,120.),4)*.5+.5;float cr=smoothstep(.36,.30,fbmT(p*vec2(3.,34.)+4.,vec2(3.,34.),4)*.5+.5);
     gl_FragColor=vec4(.35*g+.5*f-.45*cr+.1,kn,cr,1.);}`,
    `void main(){vec4 H=texture2D(uH,vUv);float n=fbmT(vUv*5.,vec2(5.),5)*.5+.5;vec3 c=mix(vec3(.070,.050,.034),vec3(.270,.215,.155),smoothstep(.1,.85,H.r));
     c=mix(c,vec3(.22,.205,.175),n*.45);c=mix(c,vec3(.045,.028,.018),H.g*.8);c=mix(c,vec3(.07,.09,.035),smoothstep(.62,.8,n)*.55);
     c*=1.-.7*H.b;gl_FragColor=vec4(sqrt(c),H.r);}`,
    S2 / 110, '.88-.2*h'
  );
  // 水面の細波（法線 + 高さ）
  {
    const h = bake(renderer, S2,
      `void main(){vec2 p=vUv;float s=0.;
       for(int i=0;i<34;i++){float f=float(i);float a=(h11(f+2.)-.5)*3.6+.6;float k=floor(2.+pow(h11(f+9.),1.7)*22.);vec2 d=floor(vec2(cos(a),sin(a))*k+.5);
        float ph=6.2831*(dot(d,p)+h11(f+30.));float w=sin(ph+sin(ph)*.35);s+=pow(w*.5+.5,1.6)*1.5/pow(length(d)+1.,1.12);}
       s+=fbmT(p*10.,vec2(10.),5)*.22;gl_FragColor=vec4(s*.32,0.,0.,1.);}`, {}, { half: true });
    const n = bakeNormal(renderer, S2, h.texture, S2 / 60, 'clamp(h,0.,1.)');
    h.dispose();
    n.texture.anisotropy = 8;
    U.uWaterN.value = n.texture;
  }
  // 水底の光の網
  U.uCaustics.value = bake(renderer, S2,
    `float ca(vec2 p,float s,float sd){vec2 w=vec2(fbmT(p*4.+sd,vec2(4.),4),fbmT(p*4.+sd+5.,vec2(4.),4))*.55;vec3 v=voro(p*s+w*s*.22,vec2(s),.92);return pow(clamp(1.-(v.y-v.x)*1.9,0.,1.),5.);}
     void main(){gl_FragColor=vec4(ca(vUv,6.,0.),ca(vUv,9.,3.),ca(vUv,6.,7.),1.);}`).texture;
  // 汎用ノイズ
  U.uNoiseTex.value = bake(renderer, 512,
    `void main(){gl_FragColor=vec4(fbmT(vUv*4.,vec2(4.),7)*.5+.5,fbmT(vUv*8.+3.,vec2(8.),7)*.5+.5,1.-voro(vUv*9.,vec2(9.),1.).x,fbmT(vUv*32.,vec2(32.),4)*.5+.5);}`).texture;
  return T;
}
