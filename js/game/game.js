// 釣りの進行：待機 → ためる → 投げる → 待つ → アタリ → 引き合い → 跳ねる → お披露目
import * as THREE from 'three';
import { U } from '../core/env.js';
import { clamp, lerp, smooth } from '../core/noise.js';
import { waveHeight } from '../world/water.js';
import { buildFish } from '../fish/model.js';
import { Fight, TAP_WINDOW, chooseFish, rollSize, zoneOf } from './rules.js';
import { save, record } from './save.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CAM = V(0.1, 2.5, 7.6), LOOK = V(-0.2, 1.35, -10), HAND = V(0.62, 1.62, 6.75);
const ease = (a, b, dt, rate) => a + (b - a) * (1 - Math.exp(-dt * rate));

export class Game {
  // hud: 画面側の受け口（ui.js）
  constructor({ world, studio, pipe, camera, audio, hud, renderer, q, reduced }) {
    Object.assign(this, { world, studio, pipe, camera, audio, hud, renderer, q, reduced });
    this.state = 'idle';
    this.t = 0; // この状態に入ってからの秒数
    this.hold = false;
    this.power = 0;
    this.pos = V(-0.3, 0, 3); // 浮き
    this.from = V(0, 0, 0);
    this.cast = V(-1, 0, -9);
    this.dip = 0;
    this.bend = 0.1;
    this.swing = 0; // 竿の振り（後ろが正）
    this.shake = 0;
    this.zoom = 0;
    this.look = LOOK.clone();
    this.cam = CAM.clone();
    this.sway = new THREE.Vector2();
    this.pointer = new THREE.Vector2();
    this.spin = 0;
    this.spinV = 0;
    this.click = 0;
    this.tilt = 0;
    this.v = V(0, 0, 0);
    this.fishPos = V(0, -5, 0);
    this.heading = 0;
    this.world.bobber.visible = false;
  }

  set(state) {
    this.state = state;
    this.t = 0;
    this.hud.state(state, this);
  }

  // ---- 入力 --------------------------------------------------------------
  press() {
    if (this.busy) return;
    this.hold = true;
    this.audio.start();
    if (this.state === 'idle') { this.power = 0; this.set('charge'); }
    else if (this.state === 'wait') this.retrieve();
    else if (this.state === 'bite') this.hook();
  }
  release() {
    if (!this.hold) return;
    this.hold = false;
    if (this.state === 'charge') this.throwLine(this.power);
  }
  // 押しっぱなしにできない操作方法（読み上げソフトなど）向け
  tap() {
    if (this.busy) return;
    this.audio.start();
    if (this.state === 'idle') this.throwLine(0.2 + Math.random() * 0.8);
    else if (this.state === 'fight') this.hold = !this.hold;
    else { this.press(); this.hold = false; }
  }

  throwLine(power) {
    this.power = power;
    this.zone = zoneOf(power);
    this.cast.set(lerp(-0.2, -1.4, power) + (Math.random() - 0.5) * 1.7, 0, lerp(0.5, -23, power));
    this.set('cast');
    this.audio.play('cast');
  }
  retrieve() {
    this.hud.message('まだ早かった！ 浮きが沈むまで待とう。');
    this.audio.play('miss');
    this.reset();
  }
  hook() {
    this.fight = new Fight(this.sp, this.cm);
    this.far = this.pos.clone();
    this.audio.play('thrash', 0.6);
    this.shake = 0.5;
    this.set('fight');
  }
  // 糸を上げて待機に戻る
  reset() {
    this.dropFish();
    this.world.bobber.visible = false;
    this.hold = false;
    this.set('idle');
  }
  dropFish() {
    if (!this.fish) return;
    this.world.scene.remove(this.holder);
    this.fish.dispose();
    this.fish = null;
  }

  // 魚は水中で待っている間に組み立て、そのまま引き合い・お披露目まで使い回す
  spawnFish() {
    const sp = this.sp, f = (this.fish = buildFish(this.renderer, sp, this.q));
    this.holder = new THREE.Group();
    this.holder.add(f.group);
    f.group.traverse((o) => { o.frustumCulled = false; });
    // 大物も入り江に収まる見かけの大きさに丸める
    this.len = clamp(0.34 + Math.pow(this.cm / 100, 0.62) * 0.95, 0.4, 5.2);
    this.holder.scale.setScalar(this.len);
    this.world.scene.add(this.holder);
    this.approach = Math.random() * Math.PI * 2;
    this.fishPos.set(this.cast.x + Math.cos(this.approach) * 6, -2.4, this.cast.z - 2 + Math.sin(this.approach) * 4);
  }

  // ---- 毎フレーム --------------------------------------------------------
  update(dt) {
    this.t += dt;
    const { world, audio, hud } = this, T = U.uTime.value, bob = world.bobber;
    let dipT = 0, bendT = 0.10, swingT = 0, zoomT = 0, lineSag = 0.35;
    const wave = () => waveHeight(this.pos.x, this.pos.z, T);

    switch (this.state) {
      case 'charge': {
        // 行ったり来たりする目盛り。離した瞬間の強さで距離が決まる
        const x = (this.t / 1.35) % 2;
        this.power = x < 1 ? x : 2 - x;
        swingT = 0.55 + 0.45 * this.power;
        bendT = 0.05;
        hud.power(this.power, zoneOf(this.power));
        break;
      }
      case 'cast': {
        const wait = 0.16, fly = lerp(0.75, 1.35, this.power), k = clamp((this.t - wait) / fly);
        swingT = this.t < wait + 0.05 ? -0.75 : -0.35 * (1 - k);
        bendT = this.t < wait + 0.1 ? 0.5 : 0.12;
        if (this.t < wait) { this.from.copy(world.rod.tip); this.pos.copy(world.rod.tip); this.pos.y -= 0.4; }
        else {
          bob.visible = true;
          this.pos.lerpVectors(this.from, this.cast, k);
          this.pos.y = lerp(this.from.y, 0, k * k) + Math.sin(k * Math.PI) * lerp(1.0, 3.4, this.power);
          lineSag = 0.2 - k * 0.5;
          zoomT = k;
        }
        if (k >= 1) this.land();
        break;
      }
      case 'wait': this.waitStep(dt); dipT = this.nib > 0 ? 0.11 : 0; bendT = this.nib > 0 ? 0.16 : 0.10; zoomT = 1; break;
      case 'bite':
        dipT = 0.42 + Math.sin(this.t * 23) * 0.09;
        bendT = 0.34 + Math.sin(this.t * 19) * 0.05;
        zoomT = 1.25;
        lineSag = 0.02;
        this.fishAt(this.pos.x, -0.75, this.pos.z, dt, 9, 6);
        if (Math.random() < dt * 5) world.water.ripple(this.pos.x, this.pos.z, 0.55);
        hud.window(1 - this.t / TAP_WINDOW);
        if (this.t > TAP_WINDOW) { hud.message('逃げられた！ 次はきっと。'); audio.play('miss'); this.reset(); }
        break;
      case 'fight': this.fightStep(dt); dipT = 0.14 + this.fight.pull * 0.12; bendT = 0.30 + Math.min(1, this.fight.tension) * 0.62; zoomT = 1; lineSag = 0.02; swingT = this.hold ? 0.02 : -0.1; break;
      case 'leap': this.leapStep(dt); zoomT = 1.1; bendT = 0.45 * (1 - this.t); swingT = 0.5; lineSag = 0.1; break;
      case 'show': this.showStep(dt); break;
    }

    // 浮き
    const airborne = this.state === 'cast' || this.state === 'leap';
    this.dip = ease(this.dip, dipT, dt, dipT > this.dip ? 22 : 7);
    this.tilt = ease(this.tilt, airborne ? 0.6 : dipT * 1.4, dt, 8);
    if (bob.visible) {
      bob.scale.setScalar(1.55 * (1 + 0.5 * clamp((-this.pos.z - 2) / 20))); // 遠くでも見失わない大きさ
      bob.position.set(this.pos.x, airborne ? this.pos.y : wave() + 0.03 - this.dip, this.pos.z);
      bob.rotation.set(-this.tilt + Math.sin(T * 1.7) * 0.05, 0, Math.sin(T * 1.3 + 1) * 0.06 + (this.lateral || 0) * 0.16);
    }
    // 竿と糸
    this.swing = ease(this.swing, swingT, dt, this.state === 'cast' ? 15 : 7);
    this.bend = ease(this.bend, bendT, dt, 10);
    const breath = this.reduced ? 0 : Math.sin(T * 0.9) * 0.008;
    const side = this.state === 'fight' ? clamp((this.pos.x - 0.3) * -0.04, -0.25, 0.25) : 0;
    const dir = V(-0.10 + side, 0.66 + this.swing * 0.95 + breath, -1 + Math.max(0, this.swing) * 1.05);
    const target = bob.visible ? this.pos : V(HAND.x - 0.4, 0, HAND.z - 5.2);
    const pull = target.clone().sub(world.rod.tip.lengthSq() ? world.rod.tip : HAND).normalize();
    world.rod.update(HAND, dir, pull, this.bend + (this.state === 'fight' && this.fight.run ? Math.sin(T * 31) * 0.015 : 0));
    const end = bob.visible ? bob.position.clone().add(V(0, 0.29, 0)) : world.rod.tip.clone().add(V(Math.sin(T * 1.1) * 0.03, -0.75, Math.sin(T * 0.8) * 0.03));
    world.line.mesh.visible = this.state !== 'show';
    world.line.update(world.rod.tip, end, bob.visible ? lineSag : 0);

    this.moveCamera(dt, zoomT);
    if (this.state === 'bite') hud.mark(this.v.set(this.pos.x, 0.75, this.pos.z).project(this.camera));
    audio.update(dt);
  }

  land() {
    const { x, z } = this.cast;
    this.pos.set(x, 0, z);
    this.world.water.ripple(x, z, 0.9);
    this.world.water.ripple(x, z, 0.5, 0.35);
    this.world.splash.burst(x, z, 0.35, 26);
    this.audio.play('plop');
    this.sp = chooseFish(this.zone, this.world.time, save);
    this.cm = rollSize(this.sp);
    this.waitFor = 1.9 + Math.random() * 3.2;
    // 本命の前の、ちょんとした前アタリ
    this.nibbles = Math.random() < 0.6 ? [this.waitFor * (0.45 + Math.random() * 0.12)] : [];
    if (this.waitFor > 3.6 && Math.random() < 0.6) this.nibbles.push(this.waitFor * 0.78);
    this.nib = 0;
    this.set('wait');
  }

  waitStep(dt) {
    if (!this.fish && this.t > 0.45) this.spawnFish();
    this.nib = Math.max(0, this.nib - dt);
    if (this.nibbles.length && this.t > this.nibbles[0]) {
      this.nibbles.shift();
      this.nib = 0.16;
      this.world.water.ripple(this.pos.x, this.pos.z, 0.45);
      this.audio.play('nibble');
    }
    if (this.fish) {
      // 影が輪を縮めながら寄ってくる
      const left = clamp((this.waitFor - this.t) / 3), a = this.approach + (1 - left) * 4.2, r = 0.5 + this.len * 0.45 + left * 4.2;
      this.fishAt(this.pos.x + Math.cos(a) * r, lerp(-0.85, -2.1, left) - this.len * 0.08, this.pos.z + Math.sin(a) * r * 0.75, dt, 3.2, 3);
    }
    if (this.t > this.waitFor) {
      this.world.water.ripple(this.pos.x, this.pos.z, 1.2);
      this.world.splash.burst(this.pos.x, this.pos.z, 0.3, 16);
      this.audio.play('bite');
      navigator.vibrate?.([60, 40, 90]);
      this.set('bite');
    }
  }

  // 魚を目標へ泳がせ、進む向きへ頭を回す（モデルは +x が頭）
  fishAt(x, y, z, dt, rate, wag, face = null) {
    if (!this.fish) return;
    const p = this.fishPos, ox = p.x, oz = p.z;
    p.set(ease(p.x, x, dt, rate), ease(p.y, y, dt, rate), ease(p.z, z, dt, rate));
    const dx = p.x - ox, dz = p.z - oz;
    const to = face ?? (dt > 0 && Math.hypot(dx, dz) > dt * 0.12 ? Math.atan2(-dz, dx) : null);
    if (to !== null) {
      let d = to - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, dt * 6);
    }
    this.fish.uni.uPhase.value += dt * wag * 3;
    this.fish.uni.uAmp.value = ease(this.fish.uni.uAmp.value, clamp(wag / 7, 0.4, 1.4), dt, 5);
    this.holder.position.copy(p);
    this.holder.rotation.set(0, this.heading, 0, 'YXZ');
  }

  fightStep(dt) {
    const f = this.fight, T = U.uTime.value, was = f.run, r = f.step(dt, this.hold);
    if (f.run && !was) {
      this.audio.play('thrash', f.power);
      this.shake = Math.min(0.9, 0.25 + f.power * 0.6);
      this.side = Math.random() < 0.5 ? -1 : 1;
      navigator.vibrate?.(30);
    }
    this.lateral = ease(this.lateral || 0, f.run ? (this.side || 1) * (0.7 + f.power) : 0, dt, 2.2);
    const k = clamp(f.dist, 0, 1.12), wob = Math.sin(T * 1.15) * 0.8 * f.power * k;
    this.pos.set(lerp(0.15, this.far.x, k) + (this.lateral * 1.7 + wob) * (0.35 + 0.65 * Math.min(1, k)), 0, lerp(-1.6, this.far.z, k));
    const depth = -0.34 - this.len * 0.05 + Math.sin(T * 6) * 0.06 * f.pull;
    // 糸に引かれて頭はこちら（+z）へ、突っ込むと左右どちらかへ
    const face = -Math.PI / 2 + (this.side || 1) * f.pull * 1.2;
    this.fishAt(this.pos.x, depth, this.pos.z - 0.2 - this.len * 0.3, dt, 8, 5 + f.pull * 9, face);
    // 水面の乱れ
    this.wake = (this.wake || 0) - dt;
    if (this.wake < 0) {
      this.wake = f.run ? 0.16 : 0.42;
      this.world.water.ripple(this.pos.x, this.pos.z, 0.35 + f.pull * 0.8);
      if (f.run) this.world.splash.burst(this.pos.x + (Math.random() - 0.5) * 0.4, this.pos.z - 0.2, 0.25 + f.power * 0.9, Math.round(12 + f.power * 16));
    }
    // リールの音と回転
    this.click -= dt * (this.hold ? 13 : f.pull > 0.4 ? 26 : 0);
    if (this.click < 0) { this.click = 1; this.audio.play(this.hold ? 'click' : 'drag'); }
    this.world.rod.reelTurn((this.hold ? -9 : f.pull * 14) * dt);
    this.hud.fight(f, this.hold);
    if (r === 'caught') this.land2();
    else if (r) {
      this.hud.message(r === 'snap' ? '糸が切れた！ 魚が走ったら、ゆるめよう。' : '糸がたるんで、逃げられた！');
      this.audio.play(r === 'snap' ? 'snap' : 'miss');
      navigator.vibrate?.(120);
      this.reset();
    }
  }

  // 水面から跳ね上がる
  land2() {
    const k = clamp(this.len / 4);
    this.big = k;
    this.start = V(this.pos.x, -0.2, this.pos.z);
    this.world.splash.burst(this.pos.x, this.pos.z, 0.9 + k * 2.2, Math.round(90 + 110 * k));
    this.world.water.ripple(this.pos.x, this.pos.z, 1.8);
    this.world.water.ripple(this.pos.x, this.pos.z, 1.2, 0.25);
    this.audio.play('splash', k);
    this.shake = 0.5 + k;
    this.hold = false;
    this.world.bobber.visible = false;
    this.res = record(this.sp, this.cm);
    this.set('leap');
  }
  leapStep(dt) {
    const D = this.reduced ? 0.35 : 1.0, k = clamp(this.t / D), h = 1.15 + this.len * 0.34;
    this.holder.position.set(lerp(this.start.x, -0.1, k), -0.35 + Math.sin(Math.min(1, k * 0.86) * Math.PI * 0.62) * h, lerp(this.start.z, this.start.z + 3.6, k));
    this.holder.rotation.set(-0.35 + k * 0.5, lerp(0.35, -0.2, k), lerp(1.15, -0.15, k), 'YXZ');
    this.fish.uni.uPhase.value += dt * 17;
    this.fish.uni.uAmp.value = 1.5 * (1 - k * 0.4);
    if (Math.random() < dt * 34 && k < 0.8) {
      const p = this.holder.position;
      this.world.splash.emit(V(p.x + (Math.random() - 0.5) * this.len * 0.8, p.y, p.z), V((Math.random() - 0.5) * 1.4, Math.random() * 1.1, Math.random()), 0.9, 0.012 + Math.random() * 0.02, 0);
    }
    this.pipe.blur = smooth(0.80, 1, k);
    if (!this.reduced) this.flash = smooth(0.72, 1, k) * 0.55;
    if (k >= 1) this.reveal(this.sp, this.cm, this.res);
  }

  // 釣った魚、または図鑑で選んだ魚を手前に大きく見せる
  reveal(sp, cm, res) {
    if (this.fish) { this.world.scene.remove(this.holder); this.holder.remove(this.fish.group); }
    const fish = this.fish || buildFish(this.renderer, sp, this.q);
    this.fish = null;
    this.studio.light(this.world.scene.environment, this.world.time);
    this.studio.show(fish, sp, this.camera.aspect, cm);
    this.spin = 0;
    this.spinV = 0;
    this.pitch = 0;
    this.grab = false;
    this.shown = { sp, cm, res };
    this.set('show');
    if (res) this.audio.play('jingle', sp.rare);
  }
  showStep(dt) {
    const f = this.studio.fish, T = this.t;
    this.pipe.blur = ease(this.pipe.blur, 1, dt, 5);
    this.flash = ease(this.flash || 0, 0, dt, 4.5);
    if (!f) return;
    f.uni.uPhase.value += dt * 3.0;
    f.uni.uAmp.value = ease(f.uni.uAmp.value, 0.45, dt, 2);
    if (!this.grab) {
      this.spin += this.spinV * dt;
      this.spinV *= Math.exp(-dt * 2.2);
      this.pitch = ease(this.pitch, 0, dt, 1.2);
    }
    const pop = this.reduced ? 1 : 1 + Math.exp(-T * 5) * Math.sin(T * 13) * 0.10 - Math.exp(-T * 11) * 0.45;
    const p = this.studio.pivot, idle = this.reduced ? 0 : Math.sin(T * 0.42) * 0.42;
    p.scale.setScalar(pop);
    p.rotation.set((this.studio.sp.flat ? 0.85 : 0.08) + this.pitch, -0.30 + idle + this.spin, this.reduced ? 0 : Math.sin(T * 0.8) * 0.025);
    p.position.y = this.reduced ? 0 : Math.sin(T * 0.9) * 0.012;
  }
  closeShow() {
    if (this.state !== 'show') return;
    this.studio.clear();
    this.pipe.blur = 0;
    this.flash = 0;
    this.reset();
  }
  drag(dx, dy, active) {
    if (this.state !== 'show') return;
    this.grab = active;
    this.spin += dx * 0.009;
    this.pitch = clamp(this.pitch + dy * 0.006, -0.9, 0.9);
    this.spinV = this.spinV * 0.6 + dx * 0.009 * 60 * 0.4 * (active ? 1 : 0);
  }

  // ---- カメラ ------------------------------------------------------------
  moveCamera(dt, zoomT) {
    const cam = this.camera, T = U.uTime.value, tall = cam.aspect < 0.8;
    this.zoom = ease(this.zoom, zoomT, dt, this.state === 'idle' ? 1.8 : 2.6);
    this.shake = Math.max(0, this.shake - dt * 1.4);
    if (!this.reduced) this.sway.lerp(this.pointer, 1 - Math.exp(-dt * 2.2));
    const far = this.state === 'leap' ? 0.62 : clamp((-this.pos.z + 5) / 24), z = Math.min(1, this.zoom);
    const eye = V(CAM.x + this.sway.x * 0.22, CAM.y + this.sway.y * -0.10 + z * 0.12, CAM.z - z * 1.0);
    // 浮きを画面の中央やや下に置く
    const tgt = LOOK.clone().lerp(V(this.pos.x * 0.7, lerp(0.35, 0.75, far), Math.min(-4, this.pos.z)), z * 0.72);
    if (this.state === 'leap') tgt.copy(this.holder.position).add(V(0, 0.15, 0));
    this.look.lerp(tgt, 1 - Math.exp(-dt * 3.2));
    this.cam.lerp(eye, 1 - Math.exp(-dt * 3.5));
    cam.position.copy(this.cam);
    if (!this.reduced) {
      const s = this.shake * this.shake * 0.05;
      cam.position.x += Math.sin(T * 0.31) * 0.025 + Math.sin(T * 47) * s;
      cam.position.y += Math.sin(T * 0.43 + 1) * 0.018 + Math.sin(T * 53 + 2) * s;
    }
    cam.lookAt(this.look);
    const base = tall ? 64 : cam.aspect < 1.2 ? 56 : 50, narrow = lerp(base * 0.88, base * 0.44, far);
    const fov = lerp(base, narrow, clamp(this.zoom, 0, 1.25) * 0.85);
    if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    this.pipe.mFinal.uniforms.uFlash.value = this.flash || 0;
  }
}
