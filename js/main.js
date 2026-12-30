// 起動と描画ループ
import * as THREE from 'three';
import { U } from './core/env.js';
import { Pipeline } from './core/pipeline.js';
import { Adaptive, detectTier, getQuality, lowerTier } from './core/quality.js';
import { World, TIMES } from './world/world.js';
import { Studio } from './fish/studio.js';
import { buildFish } from './fish/model.js';
import { byId } from './fish/species.js';
import { Audio } from './game/audio.js';
import { Game } from './game/game.js';
import { Hud } from './game/ui.js';
import { save, persist, resetRecords } from './game/save.js';

const $ = (id) => document.getElementById(id);
const boot = $('boot'), bootText = $('bootText');
const progress = (p, label) => { $('bootBar').style.transform = `scaleX(${p})`; if (label) bootText.textContent = label; };
const fail = (text) => { boot.classList.remove('done'); boot.classList.add('bad'); bootText.textContent = text; };

async function start() {
  const opt = save.opt, canvas = $('view');
  const quality = ['low', 'medium', 'high'].includes(opt.quality) ? opt.quality : 'auto';
  const q = getQuality(quality !== 'auto' ? quality : ['low', 'medium'].includes(opt.autoTier) ? opt.autoTier : detectTier());
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch {
    fail('このブラウザでは 3D を表示できません。WebGL2 に対応した新しいブラウザで開いてください。');
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; fail('描画が止まりました。ページを読み込み直してください。続くときは設定で画質を「軽い」にしてください。'); });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const world = new World(renderer, q);
  await world.build(progress);
  const pipe = new Pipeline(renderer, q), studio = new Studio(renderer, q), adaptive = new Adaptive(q);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 6000);
  camera.layers.enable(1);
  const audio = new Audio(opt.sound !== false, opt.volume ?? 0.8);
  let time = TIMES[opt.time] ? opt.time : 'dawn', game = null, changing = false;

  const show = () => hud.settings({ time, sound: audio.on, volume: audio.volume, quality });
  const applyTime = (k) => { time = k; pipe.exposure = world.setTime(k).exposure; audio.setTime(k); studio.light(world.scene.environment, k); };
  const hud = new Hud({
    press: () => !changing && game.press(),
    release: () => game?.release(),
    tap: () => !changing && game.tap(),
    pointer: (x, y) => game?.pointer.set(x, y),
    drag: (x, y, on) => game?.drag(x, y, on),
    time: async (k) => {
      if (k === time || changing) return;
      changing = true;
      audio.start();
      audio.play('ui');
      game.closeShow();
      $('veil').classList.add('on');
      await new Promise((r) => setTimeout(r, reduced ? 0 : 340));
      applyTime(k);
      opt.time = k;
      persist();
      show();
      await new Promise((r) => setTimeout(r, 60));
      $('veil').classList.remove('on');
      changing = false;
    },
    sound: () => { opt.sound = !audio.on; audio.setOn(opt.sound); audio.start(); persist(); show(); },
    volume: (v) => { opt.volume = v; audio.setVolume(v); audio.start(); persist(); },
    quality: (k) => { if (k === quality) return; opt.quality = k; delete opt.autoTier; persist(); location.reload(); },
    reset: () => { resetRecords(); },
    again: (force) => { if (game.state === 'show' && (force || game.t > 0.8)) { audio.play('ui'); game.closeShow(); $('act').focus({ preventScroll: true }); } },
    view: (sp) => { audio.start(); audio.play('ui'); game.closeShow(); game.reveal(sp, save.best[sp.id] || 0, null); },
    dialog: () => { audio.start(); game.release(); },
  });

  const resize = () => {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, q.dpr);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    const W = w * pr * adaptive.scale, H = h * pr * adaptive.scale;
    pipe.setSize(W, H);
    world.setViewport(Math.round(W), Math.round(H));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    studio.frame(camera.aspect);
  };
  resize();
  addEventListener('resize', resize);

  progress(0.88, '水面に光を落としています');
  await new Promise((r) => setTimeout(r, 0));
  applyTime(time);
  game = new Game({ world, studio, pipe, camera, audio, hud, renderer, q, reduced });
  game.set('idle');
  show();

  // 初めて魚が出る瞬間に止まらないよう、使うシェーダーを先に通しておく
  progress(0.94, '魚を放しています');
  await new Promise((r) => setTimeout(r, 0));
  const f = buildFish(renderer, byId('lep'), q);
  f.group.position.set(0, -1, -4);
  world.scene.add(f.group);
  game.update(0);
  world.update(0);
  const draw = () => pipe.render({ world: world.scene, fx: world.fx, camera, water: world.water, hero: studio });
  draw();
  studio.show(f, byId('lep'), camera.aspect, 40);
  pipe.blur = 1;
  draw();
  pipe.blur = 0;
  studio.clear();

  // それでも重い端末では、影と反射を間引き、次回の画質を一段下げる
  let eased = false;
  const easeOff = () => {
    if (eased) return;
    eased = true;
    q.shadowEvery = 5;
    q.reflDetail = false;
    if (quality !== 'auto' || q.name === 'low') return;
    opt.autoTier = lowerTier(q.name);
    persist();
    if (game.state === 'idle') hud.message('動きが重いので、次に開くときは画質を下げます。');
  };

  let last = performance.now();
  const frame = (now) => {
    if (lost) return;
    requestAnimationFrame(frame);
    const real = (now - last) / 1000;
    last = now;
    if (document.hidden) return;
    if (hud.dialogOpen) { // 図鑑・設定の間は時間を止め、図鑑の肖像だけを撮る
      const n = hud.nextThumb();
      if (n) studio.thumbnail(...n);
      return;
    }
    const dt = Math.min(0.05, Math.max(0, real));
    U.uTime.value += dt;
    game.update(dt);
    world.update(dt);
    draw();
    if (adaptive.tick(real)) resize();
    if (adaptive.slow === 3) easeOff();
  };
  document.addEventListener('visibilitychange', () => { audio.hidden(document.hidden); game.release(); });
  requestAnimationFrame(frame);
  progress(1);
  $('hud').inert = false;
  boot.classList.add('done');
  if (location.hash === '#debug') window.pond = { game, world, pipe, studio, renderer, hud, U, save, frame };
}

start().catch((e) => { console.error(e); fail('読み込みに失敗しました。ページを読み込み直してください。'); });
