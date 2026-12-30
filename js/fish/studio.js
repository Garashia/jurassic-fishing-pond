// 釣果のお披露目と、図鑑サムネイルの撮影
import * as THREE from 'three';
import { U } from '../core/env.js';
import { makeRT, drawFS, fsMaterial } from '../core/bake.js';
import { GRADE } from '../core/pipeline.js';
import { buildFish } from './model.js';

export class Studio {
  constructor(renderer, q) {
    this.renderer = renderer;
    this.q = q;
    this.scene = new THREE.Scene();
    this.scene.visible = false;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    this.key = new THREE.DirectionalLight(0xffffff, 3);
    this.rim = new THREE.DirectionalLight(0xffffff, 2);
    this.scene.add(this.key, this.rim, this.key.target, this.rim.target);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
  }

  // 現在の時間帯の光を反映する
  light(env, time) {
    this.scene.environment = env;
    const c = U.uSunCol.value, m = Math.max(c.r, c.g, c.b, 1e-3), n = time === 'night', d = time === 'dusk';
    this.scene.environmentIntensity = { dawn: 1.35, day: 1.55, dusk: 1.35, night: 4.2 }[time];
    this.key.color.set(n ? '#ffc98c' : d ? '#ffd9b0' : '#fff3e2');
    this.key.intensity = { dawn: 2.9, day: 3.5, dusk: 2.7, night: 1.9 }[time];
    this.key.position.set(-1.6, 2.6, 3.4);
    this.rim.color.setRGB(c.r / m, c.g / m, c.b / m);
    this.rim.intensity = { dawn: 4.5, day: 2.6, dusk: 6, night: 2.6 }[time];
    this.rim.position.set(1.8, 1.5, -3);
  }

  clear() {
    if (this.fish) { this.pivot.remove(this.fish.group); this.fish.dispose(); this.fish = null; }
    this.scene.visible = false;
  }

  // 画角に収まるよう大きさをそろえて置く。大きい種ほど画面を占める
  show(fish, sp, aspect, cm) {
    this.clear();
    this.fish = fish;
    this.sp = sp;
    const s = fish.box.getSize(new THREE.Vector3()), c = fish.box.getCenter(new THREE.Vector3());
    fish.group.position.copy(c).negate();
    fish.group.scale.setScalar(1);
    fish.group.rotation.set(0, 0, 0);
    this.pivot.add(fish.group);
    this.size = s;
    this.pivot.scale.setScalar(1);
    this.fill = 0.60 + 0.24 * Math.min(1, Math.max(0, Math.log10(cm / 5) / 2.4));
    this.frame(aspect);
    this.scene.visible = true;
  }

  frame(aspect) {
    if (!this.fish) return;
    const cam = this.camera, s = this.size, wide = aspect > 1.05;
    cam.aspect = aspect;
    cam.fov = 28;
    const t = Math.tan((cam.fov * Math.PI) / 360), h = this.sp.flat ? s.z * 0.75 : s.y;
    // 横長では情報カードの分だけ左へ、縦長では上へ寄せる
    // style.css の #card と同じ幅を空ける
    const cw = innerHeight <= 480 ? Math.min(360, innerWidth * 0.42) : Math.min(370, innerWidth * 0.34);
    const card = wide ? (cw + innerWidth * 0.02 + 16) / innerWidth : 0;
    const availW = wide ? 0.95 - card : 0.92, availH = wide ? 0.74 : 0.40;
    const d = Math.max((s.x * 1.03) / (2 * t * aspect * availW), h / (2 * t * availH)) / Math.min(1, this.fill + 0.22);
    cam.position.set(0, 0, d);
    cam.lookAt(0, 0, 0);
    const W = 1000 * aspect, H = 1000;
    cam.setViewOffset(W, H, wide ? W * card * 0.5 : 0, wide ? -H * 0.01 : H * 0.17, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  // 図鑑用の小さな肖像（透過 PNG 相当の canvas）
  thumbnail(sp, canvas) {
    const r = this.renderer, W = 320, H = 200;
    if (!this.tRT) {
      this.tRT = makeRT(W, H, { depthBuffer: true, samples: 4 });
      this.tOut = makeRT(W, H, { type: THREE.UnsignedByteType });
      this.tMat = fsMaterial(GRADE + 'uniform sampler2D t;void main(){vec4 c=texture2D(t,vec2(vUv.x,1.-vUv.y));gl_FragColor=vec4(toSRGB(grade(c.rgb/max(c.a,1e-3)*.95)),clamp(c.a,0.,1.));}', { t: { value: this.tRT.texture } });
      this.tScene = new THREE.Scene();
      const k = new THREE.DirectionalLight('#fff4e4', 3.6), b = new THREE.DirectionalLight('#cfe6ff', 2.4);
      k.position.set(-1.4, 2.6, 3); b.position.set(1.6, 1, -3);
      this.tScene.add(k, b);
      this.tCam = new THREE.PerspectiveCamera(20, W / H, 0.05, 20);
    }
    const f = buildFish(r, sp, { ...this.q, fishSeg: [72, 30], skin: [512, 256] }), s = f.box.getSize(new THREE.Vector3()), c = f.box.getCenter(new THREE.Vector3());
    const g = new THREE.Group();
    g.add(f.group);
    f.group.position.copy(c).negate();
    f.uni.uPhase.value = 1.1;
    f.uni.uAmp.value = 0.5;
    g.rotation.set(sp.flat ? 1.05 : 0.10, -0.32, 0);
    this.tScene.add(g);
    this.tScene.environment = this.scene.environment;
    this.tScene.environmentIntensity = 1.5;
    const t = Math.tan((10 * Math.PI) / 180), h = sp.flat ? s.z * 1.08 : s.y;
    this.tCam.position.z = Math.max((s.x * 1.02) / (2 * t * (W / H)), (h * 1.1) / (2 * t)) * 1.03;
    this.tCam.updateMatrixWorld();
    const old = r.getClearAlpha(), oc = r.getClearColor(new THREE.Color());
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.tRT);
    r.clear();
    r.render(this.tScene, this.tCam);
    drawFS(r, this.tMat, this.tOut);
    const px = new Uint8Array(W * H * 4);
    r.readRenderTargetPixels(this.tOut, 0, 0, W, H, px);
    r.setClearColor(oc, old);
    r.setRenderTarget(null);
    this.tScene.remove(g);
    f.dispose();
    canvas.width = W; canvas.height = H;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), W, H), 0, 0);
  }
}
