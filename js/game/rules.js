// 抽選とファイトの計算（描画に依存しない）
import { ALL, RARITY, TIME_KEYS } from '../fish/species.js';

export const TAP_WINDOW = 2.2; // アタリの受付時間（旧版と同じ）

// ゾーンの境目は投げる強さ。未発見の種は、空振りが続くほど出やすくなる
export const zoneOf = (power) => (power < 0.36 ? 0 : power < 0.72 ? 1 : 2);

export function weightOf(sp, zone, time, save) {
  const base = RARITY[sp.rare].weight * sp.zone[zone] * sp.time[TIME_KEYS.indexOf(time)];
  return save.counts[sp.id] ? base : base * (2.6 + Math.min(18, (save.since || 0) * 2));
}
export function chooseFish(zone, time, save, rnd = Math.random) {
  const w = ALL.map((f) => weightOf(f, zone, time, save));
  let n = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ALL.length; i++) { n -= w[i]; if (n < 0) return ALL[i]; }
  return ALL[0];
}
export function rollSize(sp, rnd = Math.random) {
  const [a, b] = sp.cm, k = Math.pow(rnd(), 1.5) * 0.92 + rnd() * 0.08, cm = a * Math.pow(b / a, k);
  return cm < 10 ? Math.round(cm * 10) / 10 : Math.round(cm);
}

// 糸の張り(tension)を保ちながら距離(dist)を 0 にする綱引き
export class Fight {
  constructor(sp, cm, rnd = Math.random) {
    this.rnd = rnd;
    const r = sp.rare, k = (Math.log(cm) - Math.log(sp.cm[0])) / (Math.log(sp.cm[1]) - Math.log(sp.cm[0]) || 1);
    this.power = [0.3, 0.46, 0.60, 0.69, 0.75][r] + 0.05 * k;
    this.length = [2.8, 4, 5.8, 7.6, 10][r] * (0.92 + 0.16 * k);
    this.tension = 0.42;
    this.dist = 1;
    this.run = false;
    this.timer = 1.0 + rnd() * 0.6;
    this.slack = 0;
    this.over = 0;
    this.pull = 0;
    this.surge = 1;
  }
  // 戻り値: null | 'caught' | 'snap' | 'escape'
  step(dt, hold) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.run = !this.run;
      if (this.run) this.surge = 0.78 + this.rnd() * 0.5; // 突っ込みの強さは毎回ちがう
      this.timer = this.run ? 0.55 + this.rnd() * (0.5 + this.power) : 0.9 + this.rnd() * 1.3;
    }
    this.pull += ((this.run ? 1 : 0) - this.pull) * Math.min(1, dt * 4);
    const p = this.pull * this.power * this.surge, good = this.tension > 0.32 && this.tension < 0.82;
    if (hold) {
      this.tension += (0.34 + p * 1.05) * dt;
      this.dist -= ((good ? 1.3 : 0.8) * (1 - p * 0.75) * dt) / this.length;
    } else {
      this.tension -= (0.78 - p * 0.42) * dt;
      this.dist = Math.min(1.12, this.dist + (p * 0.35 * dt) / this.length);
    }
    this.tension = Math.max(0, Math.min(1.04, this.tension));
    this.over = this.tension >= 1 ? this.over + dt : 0;
    this.slack = this.tension <= 0.02 ? this.slack + dt : Math.max(0, this.slack - dt * 2);
    if (this.dist <= 0) return 'caught';
    if (this.over > 0.42) return 'snap';
    if (this.slack > 2.4) return 'escape';
    return null;
  }
}
