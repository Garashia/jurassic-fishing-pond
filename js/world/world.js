// 世界の組み立て
import * as THREE from 'three';
import { U } from '../core/env.js';
import { Sky, TIMES } from './sky.js';
import { bakeTextures } from './textures.js';
import { buildTerrain } from './terrain.js';
import { buildFlora } from './flora.js';
import { Fauna } from './fauna.js';
import { Water } from './water.js';
import { Pier, Rod, Line, makeBobber } from './pier.js';
import { Splash, makeMotes, makeFalls, makePlume } from './particles.js';

export class World {
  constructor(renderer, q) {
    this.renderer = renderer;
    this.q = q;
    this.scene = new THREE.Scene(); // 不透明物
    this.fx = new THREE.Scene(); // 水と透過物
    this.scene.matrixWorldAutoUpdate = true;
  }

  async build(progress) {
    const { renderer, q, scene, fx } = this;
    const step = async (p, label) => { progress(p, label); await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => requestAnimationFrame(r)); };
    await step(0.05, '大気を満たしています');
    this.sky = new Sky(renderer, q);
    await step(0.2, '岩と苔を育てています');
    const T = bakeTextures(renderer, q);
    await step(0.34, '入り江を掘っています');
    const terrain = buildTerrain(T, q);
    scene.add(terrain);
    await step(0.48, 'シダの森を茂らせています');
    scene.add(buildFlora(T, q));
    await step(0.66, '恐竜を呼んでいます');
    this.fauna = new Fauna(q);
    scene.add(this.fauna.group);
    await step(0.78, '桟橋を架けています');
    this.pier = new Pier(T);
    scene.add(this.pier.group);
    this.rod = new Rod();
    scene.add(this.rod.group);
    this.bobber = makeBobber();
    scene.add(this.bobber);
    scene.add(this.sky.dome);

    const sun = (this.sun = new THREE.DirectionalLight(0xffffff, 1));
    if (q.shadow) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      const c = sun.shadow.camera;
      c.left = -46; c.right = 46; c.top = 40; c.bottom = -40; c.near = 10; c.far = 260;
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.045;
      sun.shadow.radius = 2.2;
    }
    scene.add(sun, sun.target);

    this.water = new Water(q);
    fx.add(this.water.mesh);
    this.line = new Line();
    this.splash = new Splash();
    this.motes = makeMotes(q.name === 'low' ? 50 : 130);
    this.falls = makeFalls();
    this.plume = makePlume(terrain.userData.volcano);
    fx.add(this.line.mesh, this.splash.points, this.motes, this.falls, this.plume, this.pier.glassMesh);
  }

  setTime(key) {
    const T = this.sky.setTime(key);
    this.time = key;
    this.scene.environment = this.sky.envRT.texture;
    this.fx.environment = this.scene.environment;
    this.scene.environmentIntensity = key === 'night' ? 1.2 : 1.0;
    const c = U.uSunCol.value, m = Math.max(c.r, c.g, c.b);
    this.sun.color.setRGB(c.r / m, c.g / m, c.b / m);
    this.sun.intensity = m;
    const tgt = new THREE.Vector3(0, 0, -24);
    this.sun.target.position.copy(tgt);
    this.sun.position.copy(U.uSunDir.value).multiplyScalar(130).add(tgt);
    this.pier.setLamp(T.lamp);
    const lp = this.pier.light.position;
    this.water.uniforms.uLamp.value.set(lp.x, lp.y, lp.z, T.lamp);
    this.bobber.userData.tip.material.color.setRGB(...(key === 'night' ? [2.2, 7.5, 3.0] : key === 'dusk' ? [2.6, 0.9, 0.12] : [0.7, 0.42, 0.03]));
    return T;
  }

  setViewport(w, h) {
    this.line.u.uPx.value.set(w, h);
    this.splash.u.uH.value = h;
    this.motes.material.uniforms.uH.value = h;
    this.falls.userData.mist.material.uniforms.uH.value = h;
  }

  update(dt) {
    this.sky.update();
    this.fauna.update();
    this.pier.update(dt);
  }
}
export { TIMES };
