// 画面の部品：操作ボタン、目盛り、釣果カード、図鑑、設定
import { ALL, FISH, RARITY, TIME_KEYS, ZONES } from '../fish/species.js';
import { save, found } from './save.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TIME_NAMES = ['朝', '昼', '夕', '夜'];
export const numberOf = (sp) => (sp.extra ? '番外' : 'No. ' + String(FISH.indexOf(sp) + 1).padStart(2, '0'));
export const sizeText = (cm) => (cm >= 100 ? (cm / 100).toFixed(2) + ' m' : cm + ' cm');

// 紙の上でも読める濃さのレア度色
const ON_PAPER = ['#4f7a3d', '#2b6ea3', '#7a4fb5', '#c2402a', '#a8760f'];

const ACT = {
  idle: ['長押しで投げる', '長く押すほど遠く、深い場所へ。はなすと投げます。'],
  charge: ['はなして投げる', ''],
  cast: ['それっ', ''],
  wait: ['待つ', '浮きがしっかり沈んだら、すぐ押そう。'],
  bite: ['いまだ！ 押す', ''],
  fight: ['押して巻く', '緑の範囲をたもつ。魚が走ったら、はなしてゆるめる。'],
  leap: ['', ''],
  show: ['', ''],
};

// 出やすい場所と時間をひとことで
export function hintOf(sp) {
  const top = (a, names) => { const m = Math.max(...a); return a.map((v, i) => (v >= m * 0.8 ? names[i] : '')).filter(Boolean); };
  const z = top(sp.zone, ZONES), t = top(sp.time, TIME_NAMES);
  return `${z.length === 3 ? 'どこでも' : z.join('・')}／${t.length === 4 ? 'いつでも' : t.join('・')}`;
}

export class Hud {
  constructor(on) {
    this.on = on; // { press, release, tap, time, sound, volume, quality, reset, again, view, dialog }
    this.act = $('act');
    this.gauge = $('gauge');
    this.fill = $('fill');
    this.needle = $('needle');
    this.ticks = $('ticks');
    this.bind();
    this.buildDex();
    this.refresh();
  }

  bind() {
    const { on, act } = this;
    // 押す・はなす（ボタンでも、水面の上でも）
    let id = null;
    const down = (e) => {
      if (e.button || id !== null) return;
      id = e.pointerId;
      act.classList.add('down');
      on.press();
    };
    const up = (e) => { if (e.pointerId !== id) return; id = null; act.classList.remove('down'); on.release(); };
    act.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    act.addEventListener('contextmenu', (e) => e.preventDefault());
    act.addEventListener('click', (e) => { if (e.detail === 0) on.tap(); }); // 支援技術からの操作
    const view = $('view');
    let last = null;
    view.addEventListener('contextmenu', (e) => e.preventDefault());
    view.addEventListener('pointerdown', (e) => {
      if (document.body.dataset.state === 'show') { last = [e.pointerId, e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); } else down(e);
    });
    view.addEventListener('pointermove', (e) => {
      on.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      if (last && last[0] === e.pointerId) { on.drag(e.clientX - last[1], e.clientY - last[2], true); last = [e.pointerId, e.clientX, e.clientY]; }
    });
    const end = (e) => { if (last && last[0] === e.pointerId) { last = null; on.drag(0, 0, false); } };
    view.addEventListener('pointerup', end);
    view.addEventListener('pointercancel', end);
    // キーボード
    const key = (e) => (e.code === 'Space' || e.code === 'Enter') && !document.querySelector('dialog[open]') && (e.target === document.body || e.target === act);
    let held = false;
    window.addEventListener('keydown', (e) => {
      if (!key(e)) return;
      if (document.body.dataset.state === 'show') return;
      e.preventDefault();
      if (e.repeat || held) return;
      held = true;
      act.classList.add('down');
      on.press();
    });
    window.addEventListener('keyup', (e) => {
      if (!held || (e.code !== 'Space' && e.code !== 'Enter')) return;
      e.preventDefault();
      held = false;
      act.classList.remove('down');
      on.release();
    });
    window.addEventListener('blur', () => { id = null; held = false; act.classList.remove('down'); on.release(); });

    TIME_KEYS.forEach((k, i) => {
      const b = el('button', '', TIME_NAMES[i]);
      b.type = 'button';
      b.dataset.k = k;
      b.addEventListener('click', () => on.time(k));
      $('times').append(b);
    });
    $('sound').addEventListener('click', () => on.sound());
    $('volume').addEventListener('input', (e) => on.volume(e.target.value / 100));
    for (const [k, n] of [['auto', '自動'], ['low', '軽い'], ['medium', 'ふつう'], ['high', '最高']]) {
      const b = el('button', '', n);
      b.type = 'button';
      b.dataset.k = k;
      b.addEventListener('click', () => on.quality(k));
      $('quality').append(b);
    }
    // 引き合いの指がそのまま残っていても閉じないよう、少し待ってから受け付ける
    $('again').addEventListener('click', () => on.again());
    $('toDex').addEventListener('click', () => { on.again(true); this.openDex(); });
    $('openDex').addEventListener('click', () => { on.again(true); this.openDex(); });
    $('openSet').addEventListener('click', () => { $('sure').hidden = true; $('reset').hidden = false; $('set').showModal(); on.dialog(); });
    for (const d of [$('dex'), $('set')]) {
      d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
      d.addEventListener('close', () => on.dialog());
    }
    $('reset').addEventListener('click', () => { $('sure').hidden = false; $('reset').hidden = true; $('resetNo').focus(); });
    $('resetNo').addEventListener('click', () => { $('sure').hidden = true; $('reset').hidden = false; $('reset').focus(); });
    $('resetYes').addEventListener('click', () => { on.reset(); this.refresh(); $('set').close(); this.message('記録を消しました。'); });
    $('filter').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      for (const x of $('filter').children) x.setAttribute('aria-pressed', x === b);
      this.filter = b.dataset.f;
      this.applyFilter();
    });
  }

  get dialogOpen() { return !!document.querySelector('dialog[open]'); }

  // ---- 進行表示 ----------------------------------------------------------
  state(s, game) {
    document.body.dataset.state = s;
    const [a, h] = ACT[s];
    $('actText').textContent = a;
    $('hint').textContent = h;
    if (s !== 'idle' && s !== 'show') this.message('');
    if (s === 'wait') this.message(`${ZONES[game.zone]}に落ちた`);
    if (s === 'bite') this.message('かかった！');
    this.gauge.hidden = s !== 'charge' && s !== 'fight';
    $('timer').style.transform = 'scaleX(0)';
    const busy = s !== 'idle' && s !== 'show';
    for (const b of $('times').children) b.disabled = busy;
    $('openDex').disabled = $('openSet').disabled = busy;
    if (s === 'charge') {
      this.gauge.dataset.mode = 'charge';
      this.gauge.dataset.level = '';
      this.ticks.replaceChildren(...ZONES.map((z) => el('span', '', z)));
    }
    if (s === 'fight') {
      this.gauge.dataset.mode = 'fight';
      this.ticks.replaceChildren(el('span', '', '糸の張り'), el('span', 'sel', ''));
      this.metres = Math.max(3, Math.round(6 - game.cast.z));
    }
    this.card(s === 'show' ? game.shown : null);
  }
  power(p, zone) {
    this.fill.style.transform = `scaleX(${p})`;
    this.needle.style.left = p * 100 + '%';
    [...this.ticks.children].forEach((e, i) => e.classList.toggle('sel', i === zone));
  }
  // 浮きの真上に「！」を出す
  mark(v) { $('mark').style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`; }
  window(k) { $('timer').style.transform = `scaleX(${Math.min(1, 1 - k)})`; }
  fight(f, hold) {
    this.fill.style.transform = `scaleX(${Math.min(1, f.tension)})`;
    const lv = f.tension > 0.82 ? 'high' : f.tension < 0.32 ? 'low' : 'ok';
    if (this.gauge.dataset.level !== lv) this.gauge.dataset.level = lv;
    const m = `あと ${Math.max(0, f.dist * this.metres).toFixed(0)} m`, w = f.run && f.pull > 0.25 ? '魚が走った！' : lv === 'high' ? '切れそう！' : lv === 'low' ? 'ゆるんでいる' : '';
    if (this.ticks.lastChild.textContent !== m) this.ticks.lastChild.textContent = m;
    if (this._w !== w) { this._w = w; $('message').textContent = w; }
    const t = hold ? '巻いている' : '押して巻く';
    if ($('actText').textContent !== t) $('actText').textContent = t;
  }
  message(t) { this._w = t; $('message').textContent = t; }

  // ---- 釣果カード --------------------------------------------------------
  card(x) {
    const c = $('card');
    c.hidden = !x;
    if (!x) return;
    const { sp, cm, res } = x;
    $('cNo').textContent = numberOf(sp);
    $('cRare').textContent = RARITY[sp.rare].name;
    $('cRare').style.setProperty('--rare', ON_PAPER[sp.rare]);
    $('cName').textContent = sp.name;
    $('cLatin').textContent = sp.latin;
    $('cSize').textContent = cm ? sizeText(cm) : '大きさの記録なし';
    $('cBest').textContent = !res ? `これまでに ${save.counts[sp.id]} 匹` : res.first ? `+${sp.points} 点` : res.isBest ? `自己最大！ +${sp.points} 点` : `+${sp.points} 点（最大 ${sizeText(save.best[sp.id])}）`;
    $('cBest').className = res?.isBest ? 'new' : '';
    $('cText').textContent = sp.text;
    $('cGroup').textContent = sp.group;
    $('cEra').textContent = sp.era;
    $('cPlace').textContent = sp.place;
    $('stamp').hidden = !res?.first;
    $('again').textContent = res ? 'もう一度釣る' : '釣りにもどる';
    c.firstElementChild.scrollTop = 0;
    this.refresh();
    if (res) {
      const n = found(FISH);
      this.message(`${sp.name}、${$('cSize').textContent}を釣った！${res.first ? ' 新発見。' : ''}${res.first && n === FISH.length ? ' 51種すべてそろった！' : ''}`);
    }
    $('cName').focus({ preventScroll: true });
  }

  refresh() {
    $('total').textContent = save.total;
    $('score').textContent = save.score.toLocaleString('ja-JP');
    const n = found(FISH);
    $('count').textContent = $('dexCount').textContent = n;
    $('openDex').setAttribute('aria-label', `図鑑 51種のうち${n}種`);
    for (const [sp, r] of this.rows) {
      const c = save.counts[sp.id] || 0;
      r.b.disabled = !c;
      r.name.textContent = c ? sp.name : '？？？';
      r.info.textContent = c ? `${c} 匹${save.best[sp.id] ? '　最大 ' + sizeText(save.best[sp.id]) : ''}` : hintOf(sp);
    }
    this.applyFilter();
  }

  // ---- 図鑑 --------------------------------------------------------------
  buildDex() {
    this.rows = new Map();
    this.filter = 'all';
    for (const sp of ALL) {
      const li = el('li'), b = el('button'), n = el('span', 'n'), cv = el('canvas'), rare = el('i', '', RARITY[sp.rare].name);
      b.type = 'button';
      rare.style.setProperty('--rare', RARITY[sp.rare].color);
      n.append(el('span', '', numberOf(sp)), rare);
      cv.width = 320; cv.height = 200;
      cv.setAttribute('aria-hidden', 'true');
      const name = el('strong'), info = el('small');
      b.append(n, cv, name, info);
      li.append(b);
      $('grid').append(li);
      b.addEventListener('click', () => { $('dex').close(); this.on.view(sp); });
      this.rows.set(sp, { li, b, cv, name, info, done: false });
    }
  }
  applyFilter() {
    let n = 0;
    for (const [sp, r] of this.rows) {
      const c = !!save.counts[sp.id], ok = this.filter === 'all' || (this.filter === 'got') === c;
      r.li.hidden = !ok;
      n += ok;
    }
    $('none').hidden = n > 0;
    $('none').textContent = this.filter === 'got' ? 'まだ何も釣れていません。入り江に投げてみよう。' : 'ぜんぶ見つけました。おめでとう！';
  }
  openDex() {
    this.refresh();
    $('dex').showModal();
    this.on.dialog();
  }
  // 図鑑を開いている間に、見えている札から順に肖像を撮る
  nextThumb() {
    if (!$('dex').open) return null;
    let first = null;
    for (const [sp, r] of this.rows) {
      if (r.done || r.li.hidden) continue;
      const q = r.li.getBoundingClientRect();
      if (q.bottom > 0 && q.top < innerHeight) { r.done = true; return [sp, r.cv]; }
      first ??= [sp, r];
    }
    if (first) { first[1].done = true; return [first[0], first[1].cv]; }
    return null;
  }

  settings({ time, sound, volume, quality }) {
    for (const b of $('times').children) b.setAttribute('aria-pressed', b.dataset.k === time);
    for (const b of $('quality').children) b.setAttribute('aria-pressed', b.dataset.k === quality);
    $('sound').setAttribute('aria-pressed', sound);
    $('volume').value = Math.round(volume * 100);
  }
}
