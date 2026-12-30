// 記録の保存。旧版（2D・6種）の釣果もそのまま引き継ぐ
import { byId } from '../fish/species.js';

const KEY = 'jurassic-fishing-pond:v1';
const fresh = () => ({ counts: {}, best: {}, score: 0, total: 0, log: [], since: 0, opt: {} });

function load() {
  try {
    const x = JSON.parse(localStorage.getItem(KEY));
    if (x && typeof x === 'object' && x.counts && Array.isArray(x.log)) return { ...fresh(), ...x };
  } catch { /* 保存領域が使えない環境では毎回まっさらから始める */ }
  return fresh();
}

export const save = load();
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 同上 */ }
}
export function resetRecords() {
  const opt = save.opt;
  Object.assign(save, fresh(), { opt });
  persist();
}
export const found = (list) => list.filter((f) => save.counts[f.id]).length;

export function record(sp, cm) {
  const first = !save.counts[sp.id], best = save.best[sp.id] ?? 0, isBest = cm > best;
  save.counts[sp.id] = (save.counts[sp.id] || 0) + 1;
  if (isBest) save.best[sp.id] = cm;
  save.total++;
  save.score += sp.points;
  save.since = first ? 0 : (save.since || 0) + 1;
  save.log.unshift(sp.id);
  save.log = save.log.filter((id) => byId(id)).slice(0, 5);
  persist();
  return { first, isBest: isBest && !first };
}
