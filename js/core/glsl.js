// シェーダー断片
export const NOISE = /* glsl */ `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// 周期 per でタイルする勾配ノイズ
float gn(vec2 p,vec2 per){vec2 i=floor(p),f=p-i;vec2 u=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=mod(i,per),b=mod(i+1.,per);
 #define GR(c,d) dot(normalize(h22(c+3.7)-.5+1e-4),d)
 float n=mix(mix(GR(a,f),GR(vec2(b.x,a.y),f-vec2(1,0)),u.x),mix(GR(vec2(a.x,b.y),f-vec2(0,1)),GR(b,f-1.),u.x),u.y);
 return n*1.4;}
float fbmT(vec2 p,vec2 per,int o){float s=0.,a=.5;for(int i=0;i<9;i++){if(i>=o)break;s+=a*gn(p,per);p*=2.;per*=2.;p+=per*.37;a*=.5;}return s;}
// タイルするボロノイ x:最近 y:二番目 z:セル乱数
vec3 voro(vec2 p,vec2 per,float jit){vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 c=mod(i+g,per);vec2 o=(h22(c+11.3)-.5)*jit+.5;float d=length(g+o-f);
 if(d<a){b=a;a=d;id=h12(c+5.1);}else if(d<b)b=d;}return vec3(a,b,id);}
`;

export const SKY = /* glsl */ `
#define PI_ 3.14159265
uniform sampler2D uSkyLUT;
vec2 skyUV(vec3 d){float e=asin(clamp(d.y,-1.,1.))/(PI_*.5);
 return vec2(atan(d.x,-d.z)/(2.*PI_)+.5,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 skyAt(vec3 d){return texture2D(uSkyLUT,skyUV(d)).rgb;}
`;

// 高さで薄くなる霧に、太陽方向の散乱を足した空気遠近
export const FOG = /* glsl */ `
uniform float uFogDensity,uFogHeight,uMist,uTime,uNight,uGlare;uniform vec3 uFogTint,uSunDir,uSunCol;
float fogAmount(vec3 ro,vec3 wp){vec3 v=wp-ro;float d=length(v);
 float k=1./uFogHeight,dy=v.y;float a=exp(-max(ro.y,0.)*k);
 float f=abs(dy*k)>1e-3?(1.-exp(-dy*k))/(dy*k):1.;
 float t=uFogDensity*d*a*f+uFogDensity*.055*d;
 float m=uMist*.020*d*exp(-max(ro.y,0.)*.55)*(abs(dy*.55)>1e-3?(1.-exp(-dy*.55))/(dy*.55):1.);
 return 1.-exp(-t-m*smoothstep(10.,60.,d));}
vec3 fogColor(vec3 dir){vec3 h=normalize(vec3(dir.x,max(dir.y,.015)*.35+.03,dir.z));vec3 c=skyAt(h);
 float g=max(dot(dir,uSunDir),0.);
 return c*uFogTint+uSunCol*(pow(g,8.)*.10+pow(g,48.)*.18)*uGlare*(1.-uNight*.8);}
vec3 applyFog(vec3 c,vec3 ro,vec3 wp){float a=fogAmount(ro,wp);return mix(c,fogColor(normalize(wp-ro)),a);}
`;

export const FSQ_VERT = /* glsl */ `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
