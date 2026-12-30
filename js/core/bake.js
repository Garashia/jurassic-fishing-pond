// フルスクリーン描画と、手続きテクスチャの焼き込み
import * as THREE from 'three';
import { FSQ_VERT, NOISE } from './glsl.js';

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mesh = new THREE.Mesh(geo, undefined);
mesh.frustumCulled = false;
const scene = new THREE.Scene();
scene.add(mesh);
scene.matrixWorldAutoUpdate = false;

export function fsMaterial(frag, uniforms = {}, opt = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: FSQ_VERT,
    fragmentShader: 'varying vec2 vUv;\n' + frag,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...opt,
  });
}

export function drawFS(renderer, material, target, layer = 0) {
  const prev = renderer.getRenderTarget();
  mesh.material = material;
  renderer.setRenderTarget(target, layer);
  renderer.render(scene, cam);
  renderer.setRenderTarget(prev);
}

export function makeRT(w, h, o = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    ...o,
  });
  rt.texture.generateMipmaps = !!o.generateMipmaps;
  return rt;
}

const cache = new Map();
export function bake(renderer, size, frag, uniforms = {}, o = {}) {
  const [w, h] = Array.isArray(size) ? size : [size, size];
  const rt = makeRT(w, h, {
    type: o.half ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter,
    generateMipmaps: o.mip !== false,
    wrapS: o.wrap ?? THREE.RepeatWrapping,
    wrapT: o.wrap ?? THREE.RepeatWrapping,
    anisotropy: o.aniso ?? 4,
  });
  // 同じシェーダーは使い回す（魚を作るたびのコンパイルを避ける）
  let m = cache.get(frag);
  if (!m) cache.set(frag, (m = fsMaterial(NOISE + frag, Object.fromEntries(Object.keys(uniforms).map((k) => [k, { value: null }])))));
  for (const k in uniforms) m.uniforms[k].value = uniforms[k].value;
  drawFS(renderer, m, rt);
  return rt;
}

// 高さマップ(R)から法線(RG)+粗さ(B)+遮蔽(A) を作る
export function bakeNormal(renderer, size, heightTex, strength, roughExpr = '.85') {
  const [w, h] = Array.isArray(size) ? size : [size, size];
  return bake(
    renderer,
    size,
    `uniform sampler2D uH;uniform vec2 uPx;uniform float uS;
    void main(){vec2 p=vUv;float c=texture2D(uH,p).r;
     float l=texture2D(uH,p-vec2(uPx.x,0)).r,r=texture2D(uH,p+vec2(uPx.x,0)).r,d=texture2D(uH,p-vec2(0,uPx.y)).r,u=texture2D(uH,p+vec2(0,uPx.y)).r;
     vec3 n=normalize(vec3((l-r)*uS,(d-u)*uS,1.));
     float av=0.;for(int i=0;i<8;i++){float a=float(i)*.785;av+=texture2D(uH,p+vec2(cos(a),sin(a))*uPx*9.).r;}
     float ao=clamp(1.-(av/8.-c)*2.2,.25,1.);
     float h=c;float rough=${roughExpr};
     gl_FragColor=vec4(n.xy*.5+.5,rough,ao);}`,
    { uH: { value: heightTex }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, uS: { value: strength } }
  );
}
