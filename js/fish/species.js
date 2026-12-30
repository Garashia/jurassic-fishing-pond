// 図鑑データ：魚 51 種 + 番外 1 種
//  zone: [浅瀬, 中層, 深場]   time: [朝, 昼, 夕, 夜]   数値は出やすさ
//  cm  : ゲーム内で釣れるサイズの範囲（化石や推定値を目安にした概数）
//  色と模様は化石に残らないため、すべて創作
const merge = (a, b) => {
  const o = { ...a };
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && !Array.isArray(a[k]) ? merge(a[k], b[k]) : b[k];
  return o;
};

export const RARITY = [
  { name: 'よくいる', color: '#a9cc98', weight: 30 },
  { name: 'めずらしい', color: '#90c8ec', weight: 13 },
  { name: '希少', color: '#c8b1ea', weight: 5 },
  { name: '幻', color: '#ff9d8a', weight: 1.9 },
  { name: '伝説', color: '#f6cd7a', weight: 0.8 },
];
export const ZONES = ['浅瀬', '中層', '深場'];
export const TIME_KEYS = ['dawn', 'day', 'dusk', 'night'];

// ---- 体型のひな形 -----------------------------------------------------------
const HERR = {
  body: { h: 0.215, p: 0.36, nt: 0.66, nb: 0.6, pd: 0.36, w: 0.52, ml: 0.055, my: 0.52, et: 0.092, e: 0.027, op: 0.235 },
  fins: { dorsal: { a: 0.47, b: 0.58, h: 0.13, sh: 'tri' }, anal: { a: 0.72, b: 0.82, h: 0.07, sh: 'tri' }, caudal: { L: 0.22, f: 0.6, au: 34 }, pect: { L: 0.13, v: 0.76 }, pelv: { L: 0.08, t: 0.52 } },
  skin: { scale: 'cycloid', rows: 15, amt: 0.62, metal: 0.62, iri: 0.45, bone: 0.35, fin: { base: '#b9b49a', edge: '#8a8f80' } },
};
const LEPI = {
  body: { h: 0.34, p: 0.37, nt: 0.55, nb: 0.56, pd: 0.34, w: 0.56, ml: 0.055, my: 0.62, et: 0.115, ev: 0.34, e: 0.021, op: 0.265 },
  fins: { dorsal: { a: 0.57, b: 0.74, h: 0.135, sh: 'tri', tilt: 34 }, anal: { a: 0.74, b: 0.83, h: 0.115, sh: 'tri', tilt: 38 }, caudal: { L: 0.2, f: 0.34, au: 30 }, pect: { L: 0.15, v: 0.8 }, pelv: { L: 0.085, t: 0.55 } },
  skin: { scale: 'ganoid', rows: 19, amt: 0.95, metal: 0.55, iri: 0.35, bone: 0.8, relief: 1.2 },
};
const DAPE = {
  body: { h: 0.6, p: 0.43, nt: 0.52, nb: 0.5, pd: 0.21, w: 0.32, ml: 0.05, my: 0.55, et: 0.125, ev: 0.36, e: 0.024, op: 0.27, c: 0.95 },
  fins: { dorsal: { a: 0.47, b: 0.95, h: 0.10, sh: 'ribbon', tilt: 38, tilt2: 58 }, anal: { a: 0.62, b: 0.95, h: 0.09, sh: 'ribbon', tilt: 40, tilt2: 58 }, caudal: { L: 0.19, f: 0.2, au: 30 }, pect: { L: 0.13, v: 0.68 }, pelv: { L: 0.06, t: 0.53 } },
  skin: { scale: 'ganoid', rows: 27, amt: 0.9, metal: 0.5, iri: 0.35, bone: 1, relief: 1.1 },
};
const PYCN = {
  body: { h: 0.68, p: 0.43, nt: 0.62, nb: 0.6, pd: 0.12, w: 0.25, ml: 0.06, my: 0.55, et: 0.17, ev: 0.27, e: 0.03, op: 0.29, sy: -0.16, c: 1.15, gape: 0.45 },
  fins: { dorsal: { a: 0.45, b: 0.97, h: 0.17, sh: 'sickle', tilt: 40, tilt2: 62 }, anal: { a: 0.6, b: 0.97, h: 0.15, sh: 'sickle', tilt: 40, tilt2: 62 }, caudal: { L: 0.25, f: 0.45, au: 44 }, pect: { L: 0.12, v: 0.6 }, pelv: { L: 0.05, t: 0.52 } },
  skin: { scale: 'ganoid', rows: 22, stretch: 1.6, amt: 0.5, metal: 0.35, iri: 0.3, bone: 0.9 },
};
const GARR = {
  body: { h: 0.115, p: 0.3, nt: 0.6, nb: 0.6, pd: 0.42, w: 0.86, rl: 0.17, r0: 0.0085, lower: 0.42, ml: 0.1, my: 0.56, et: 0.085, ev: 0.32, e: 0.0145, op: 0.2, c: 0.8 },
  fins: { dorsal: { a: 0.79, b: 0.87, h: 0.095, sh: 'tri', tilt: 34 }, anal: { a: 0.78, b: 0.86, h: 0.095, sh: 'tri', tilt: 34 }, caudal: { L: 0.14, f: 0.6, au: 34 }, pect: { L: 0.075, v: 0.7 }, pelv: { L: 0.045, t: 0.58 } },
  skin: { scale: 'ganoid', rows: 8, stretch: 1.25, amt: 0.8, metal: 0.6, iri: 0.4, bone: 0.7 },
};
const PACH = {
  body: { h: 0.23, p: 0.36, nt: 0.72, nb: 0.66, pd: 0.13, w: 0.66, ml: 0.13, my: 0.6, et: 0.085, ev: 0.36, e: 0.0185, op: 0.24, c: 0.9, teeth: 0.013, teethN: 14 },
  fins: { dorsal: { a: 0.5, b: 0.62, h: 0.115, sh: 'sickle', tilt: 36 }, anal: { a: 0.72, b: 0.83, h: 0.09, sh: 'sickle', tilt: 40 }, caudal: { L: 0.29, f: 0.82, au: 50, e: 1.2 }, pect: { L: 0.27, sh: 'scythe', a0: 18, a1: 62, out: 40, curve: 0.22, base: 0.05, n: 20 } },
  skin: { scale: 'cycloid', rows: 34, amt: 0.35, metal: 0.55, iri: 0.35, bone: 0.35 },
};
const MACR = {
  body: { h: 0.265, p: 0.33, nt: 0.62, nb: 0.6, pd: 0.42, w: 0.56, ml: 0.055, my: 0.56, et: 0.10, ev: 0.33, e: 0.025, op: 0.25 },
  fins: { dorsal: { a: 0.26, b: 0.88, h: 0.17, sh: 'ribbon', tilt: 24, tilt2: 52, n: 38 }, anal: { a: 0.72, b: 0.8, h: 0.10, sh: 'round', tilt: 40 }, caudal: { L: 0.19, f: 0, au: 30 }, pect: { L: 0.14, v: 0.72 }, pelv: { L: 0.10, t: 0.48 } },
  skin: { scale: 'ganoid', rows: 16, amt: 0.6, metal: 0.35, iri: 0.3, bone: 0.5 },
};
const COEL = {
  body: { h: 0.27, p: 0.36, nt: 0.6, nb: 0.55, pd: 0.2, w: 0.6, ml: 0.105, my: 0.6, et: 0.10, ev: 0.33, e: 0.021, op: 0.255, c: 0.62 },
  fins: {
    dorsal: [{ a: 0.33, b: 0.42, h: 0.15, sh: 'sail', tilt: 18, tilt2: 58, n: 10 }, { a: 0.76, b: 1.0, h: 0.115, sh: 'sail', tilt: 30, tilt2: 72 }],
    anal: { a: 0.76, b: 1.0, h: 0.115, sh: 'sail', tilt: 30, tilt2: 72 },
    lobes: [{ t: 0.585, up: 1, lobe: 0.07, r: 0.026, L: 0.085, tilt: 50 }, { t: 0.655, up: -1, lobe: 0.07, r: 0.024, L: 0.08, tilt: 48 }],
    caudal: { L: 0.115, f: 0, au: 26 }, pect: { lobe: 0.085, r: 0.03, L: 0.10, v: 0.74, a0: 5, a1: 70 }, pelv: { lobe: 0.06, r: 0.024, L: 0.08, t: 0.45, v: 0.93 },
  },
  skin: { scale: 'cycloid', rows: 17, amt: 0.95, metal: 0.2, iri: 0.12, bone: 0.7, relief: 1.2 },
};
const SHRK = {
  body: { h: 0.165, p: 0.33, nt: 0.72, nb: 0.72, pd: 0.27, w: 0.84, ml: 0.085, my: 0.79, gape: 0.42, et: 0.078, ev: 0.36, e: 0.0115, op: 0.215, lift: 0.028, c: 0.85 },
  fins: {
    dorsal: [{ a: 0.33, b: 0.46, h: 0.135, sh: 'tri', tilt: 40, tilt2: 60, th: 0.010, spine: 0.115 }, { a: 0.65, b: 0.75, h: 0.10, sh: 'tri', tilt: 42, tilt2: 60, th: 0.008, spine: 0.085 }],
    anal: { a: 0.80, b: 0.88, h: 0.065, sh: 'tri', tilt: 48, th: 0.006 },
    caudal: { L: 0.27, f: 0.66, au: 38, al: 46, lo: 0.52, e: 1.2, th: 0.0085 }, pect: { L: 0.18, sh: 'wing', t: 0.235, v: 0.76, base: 0.085, a0: 24, a1: 74, out: 52, th: 0.010 }, pelv: { L: 0.085, sh: 'wing', t: 0.55, base: 0.05, a0: 25, a1: 74, th: 0.007 },
  },
  skin: { scale: 'denticle', rows: 90, amt: 0.35, metal: 0.05, iri: 0.05, bone: 0.0, gill: 0.5, eye: '#9aa27a' },
};
const RAYY = {
  flat: true,
  body: {
    h: 0.10, p: 0.28, w: 3, ey: 3.2, ez: 1, my: 0.9, ml: 0.0001, gape: 0, et: 0.135, ev: 0.22, e: 0.0115, op: 0.2,
    top: [[0, 0.001], [0.05, 0.018], [0.16, 0.05], [0.32, 0.052], [0.5, 0.034], [0.62, 0.024], [1, 0.007]], bot: [[0, 0.001], [0.05, 0.010], [0.3, 0.02], [0.55, 0.018], [1, 0.006]],
    wid: [[0, 0.004], [0.04, 0.035], [0.12, 0.10], [0.22, 0.20], [0.31, 0.235], [0.38, 0.215], [0.45, 0.13], [0.49, 0.07], [0.62, 0.045], [0.8, 0.022], [1, 0.009]],
  },
  fins: { dorsal: [{ a: 0.70, b: 0.76, h: 0.06, sh: 'tri', tilt: 50, th: 0.004 }, { a: 0.83, b: 0.89, h: 0.052, sh: 'tri', tilt: 50, th: 0.004 }], caudal: { L: 0.075, f: 0.1, au: 26, th: 0.004 }, pelv: { L: 0.11, sh: 'wing', t: 0.44, v: 0.52, base: 0.07, a0: 8, a1: 30, out: 74, th: 0.007 } },
  skin: { scale: 'denticle', rows: 70, amt: 0.3, metal: 0.02, iri: 0.03, bone: 0, eye: '#c0a860', lat: -1 },
};

const S = [];
const add = (id, name, latin, rare, base, over, info) => S.push({ id, name, latin, rare, ...merge(base, over), ...info });

// ======== よくいる（15） ========
add('lep', 'レピドテス', 'Lepidotes', 0, LEPI, { skin: { back: '#4c5a34', side: '#a08a48', belly: '#d8c48c', acc: '#2f3a22', pat: ['saddle', 4.2, 0.42, 0.45], fin: { base: '#8a7a45', edge: '#4e4a2c' } } },
  { points: 10, cm: [25, 100], era: 'ジュラ紀前期〜白亜紀前期', place: 'ヨーロッパほか', group: 'ガー類に近い仲間', zone: [1, 0.7, 0.3], time: [0.8, 1, 0.7, 0.3], text: '硬くぶ厚い菱形の鱗で全身をよろう。ボタンのような歯で、貝などの硬い獲物をかみ砕いた。' });
add('asp', 'アスピドリンクス', 'Aspidorhynchus', 0, GARR, { skin: { back: '#2f5a63', side: '#8fb0a2', belly: '#e6e6cf', acc: '#1d3b45', pat: ['band', 1, 0.05, 0.8], fin: { base: '#9aa88c', edge: '#4f6a66' } } },
  { points: 15, cm: [40, 100], era: 'ジュラ紀中期〜後期', place: 'ヨーロッパほか', group: 'アスピドリンクス類', zone: [0.7, 1, 0.3], time: [1, 0.9, 0.8, 0.3], text: '上あごが槍のように前へのびる。翼竜ランフォリンクスともつれ合ったまま化石になった例が、いくつも見つかっている。' });
add('lpd', 'レプトレピデス', 'Leptolepides', 0, HERR, { skin: { back: '#5b7d86', side: '#cfd6cc', belly: '#f3f1e4', acc: '#3a5a66', pat: ['band', 1, 0.05, 0.55], metal: 0.8, eye: '#d8d2b0' } },
  { points: 8, cm: [4, 9], era: 'ジュラ紀後期', place: 'ドイツ', group: '真骨類', zone: [1, 0.4, 0.1], time: [1, 1, 0.6, 0.2], text: 'ゾルンホーフェン地方の石灰岩から大量に見つかる小魚。一枚の石板に群れごと残ることもある。' });
add('lpt', 'レプトレピス', 'Leptolepis', 0, HERR, { body: { h: 0.235, p: 0.34 }, skin: { back: '#3f6a4e', side: '#c3cc9c', belly: '#f2eecb', acc: '#2c4a34', pat: ['spots', 11, 0.24, 0.6], fin: { base: '#d2b45a', edge: '#b98a34' } } },
  { points: 8, cm: [6, 14], era: 'ジュラ紀前期', place: 'ヨーロッパ', group: '真骨類', zone: [1, 0.6, 0.1], time: [1, 1, 0.7, 0.2], text: '現代の魚の大半を占める真骨類の、ごく初期の仲間。薄くて丸い鱗をもち、身軽に泳いだ。' });
add('asc', 'アスカラボス', 'Ascalabos', 0, HERR, { body: { h: 0.185, p: 0.33, e: 0.024 }, fins: { dorsal: { a: 0.5, b: 0.6 }, caudal: { f: 0.68 } }, skin: { back: '#6a5a86', side: '#c9bfd6', belly: '#f0ebee', acc: '#43345e', pat: ['lines', 7, 0.35, 0.6], fin: { base: '#b7a6c4', edge: '#7c6a98' }, metal: 0.7 } },
  { points: 10, cm: [6, 13], era: 'ジュラ紀後期', place: 'ドイツ', group: '真骨類', zone: [1, 0.7, 0.1], time: [0.9, 0.7, 1, 0.4], text: 'ゾルンホーフェンの小魚。体のつくりが独特で、2016年にこの魚のための新しい科がつくられた。' });
add('ple', 'プレウロフォリス', 'Pleuropholis', 0, HERR, { body: { h: 0.225, p: 0.38, w: 0.42 }, skin: { scale: 'ganoid', rows: 5, stretch: 3.4, amt: 1, back: '#58683a', side: '#bdb678', belly: '#ece2ae', acc: '#7d7a34', pat: ['bars', 22, 0.4, 0.35], fin: { base: '#c2b06a', edge: '#8e7c3c' } } },
  { points: 12, cm: [4, 11], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: '真骨類', zone: [1, 0.4, 0], time: [0.8, 1, 0.6, 0.2], text: '脇腹に、縦へ極端に長い鱗が一列に並ぶ。まるで小さなすだれを着ているような魚。' });
add('not', 'ノタゴグス', 'Notagogus', 0, MACR, { body: { h: 0.255 }, fins: { dorsal: [{ a: 0.33, b: 0.55, h: 0.15, sh: 'sail', tilt: 22 }, { a: 0.6, b: 0.78, h: 0.13, sh: 'sail', tilt: 32 }] }, skin: { back: '#7a4a2c', side: '#d08a4a', belly: '#f0d49c', acc: '#5a2c1a', pat: ['bars', 7, 0.42, 0.7], fin: { base: '#e2a04e', edge: '#c0612c', acc: '#6a2c16', pat: [2, 5, 0.32, 0.8] } } },
  { points: 12, cm: [4, 10], era: 'ジュラ紀後期〜白亜紀前期', place: 'ヨーロッパ', group: 'マクロセミウス類', zone: [1, 0.2, 0], time: [0.7, 1, 0.8, 0.4], text: '背びれが前後ふたつに分かれた、手のひらに収まる小魚。入り組んだ岩場の浅瀬が似合う。' });
add('prp', 'プロプテルス', 'Propterus', 0, MACR, { body: { h: 0.36, p: 0.36, w: 0.46, nt: 0.56 }, fins: { dorsal: [{ a: 0.31, b: 0.52, h: 0.27, sh: 'spike', tilt: 20, curve: 0.35 }, { a: 0.53, b: 0.78, h: 0.14, sh: 'sail', tilt: 34 }] }, skin: { back: '#2c5c86', side: '#7ab2c4', belly: '#e8ead2', acc: '#f0c24a', pat: ['bars', 5, 0.3, 0.85], fin: { base: '#f0c65a', edge: '#e08a2c' } } },
  { points: 12, cm: [5, 13], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: 'マクロセミウス類', zone: [1, 0.3, 0], time: [0.8, 1, 0.6, 0.2], text: 'すぐ隣り合って並ぶ、ふたつの背びれが目印。体高のある愛らしい姿をしている。' });
add('mac', 'マクロセミウス', 'Macrosemius', 0, MACR, { skin: { back: '#3d5a3a', side: '#8fa85c', belly: '#e6e0a6', acc: '#24382a', pat: ['mottle', 9, 0.42, 0.7], fin: { base: '#c8c25e', edge: '#5f8a3e', acc: '#2c4a2a', pat: [1, 3, 0.36, 0.7] } } },
  { points: 14, cm: [8, 20], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: 'マクロセミウス類', zone: [1, 0.4, 0], time: [0.9, 1, 0.8, 0.3], text: '頭のうしろから尾まで続く長い背びれが自慢。その条（すじ）は37〜39本もある。' });
add('coc', 'コッコレピス', 'Coccolepis', 0, HERR, { body: { h: 0.215, p: 0.33, nt: 0.52, ml: 0.115, my: 0.62, et: 0.065, e: 0.02, lift: 0.03, pd: 0.24 }, fins: { dorsal: { a: 0.44, b: 0.6, h: 0.15, sh: 'tri' }, caudal: { L: 0.27, f: 0.62, au: 32, al: 44, lo: 0.7 }, anal: { a: 0.68, b: 0.8, h: 0.10 } }, skin: { back: '#54503c', side: '#a89c78', belly: '#ded3b2', acc: '#38301f', pat: ['mottle', 12, 0.36, 0.6], metal: 0.3, amt: 0.5, fin: { base: '#a89468', edge: '#6b5a3a' } } },
  { points: 12, cm: [5, 14], era: 'ジュラ紀', place: 'ヨーロッパほか', group: '原始的な条鰭類', zone: [0.8, 1, 0.3], time: [0.6, 0.6, 1, 0.8], text: '尾びれの上側に体の軸がのびる、古風なつくりの小魚。ジュラ紀には、もう少数派になっていた系統の生き残り。' });
add('cav', 'カヴェンデリクティス', 'Cavenderichthys', 0, HERR, { body: { h: 0.225, w: 0.55 }, skin: { back: '#8a6a34', side: '#d6b46a', belly: '#f6e8bc', acc: '#a83c22', pat: ['band', 1, 0.055, 0.8], fin: { base: '#e0b45a', edge: '#c2622c' } } },
  { points: 10, cm: [4, 9], era: 'ジュラ紀後期', place: 'オーストラリア', group: '真骨類', zone: [1, 0.3, 0], time: [1, 0.9, 0.7, 0.2], text: 'タルブラガー化石層の淡水魚。火山灰が降りそそいだ池の底で、群れごと化石になった。' });
add('tha', 'タルシス', 'Tharsis', 0, HERR, { body: { h: 0.205, p: 0.33, e: 0.024 }, fins: { caudal: { L: 0.24, f: 0.7 } }, skin: { back: '#24586e', side: '#a9c6c4', belly: '#f0f0e0', acc: '#123a4c', pat: ['saddle', 9, 0.4, 0.5], metal: 0.8, fin: { base: '#a6b4a4', edge: '#5e7a80' } } },
  { points: 12, cm: [12, 26], era: 'ジュラ紀後期', place: 'ドイツ', group: '真骨類', zone: [0.5, 1, 0.3], time: [1, 0.9, 0.8, 0.3], text: '漂うベレムナイトの殻を吸い込み、のどに詰まらせたまま化石になった個体がいくつも知られている。食いしん坊にご用心。' });
add('all', 'アロトリッソプス', 'Allothrissops', 0, HERR, { body: { h: 0.175, p: 0.31, nb: 0.55, ml: 0.06, my: 0.47 }, fins: { dorsal: { a: 0.68, b: 0.77, h: 0.10 }, anal: { a: 0.62, b: 0.86, h: 0.085, sh: 'sickle' }, caudal: { L: 0.26, f: 0.8, au: 38 } }, skin: { back: '#3f6f5e', side: '#bcd2bc', belly: '#f3f3e2', acc: '#275044', pat: ['band', 1, 0.06, 0.5], metal: 0.85, rows: 20, fin: { base: '#b2bea0', edge: '#6e8a74' } } },
  { points: 14, cm: [12, 30], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: 'イクチオデクテス類', zone: [0.4, 1, 0.4], time: [1, 0.8, 1, 0.4], text: 'すらりとした体と、深く切れこんだ尾びれ。白亜紀の巨大魚シファクティヌスとは、遠い親戚にあたる。' });
add('ana', 'アナエタリオン', 'Anaethalion', 0, HERR, { body: { h: 0.19, p: 0.33, ml: 0.08 }, skin: { back: '#5a6a72', side: '#b8c0ba', belly: '#eeeade', acc: '#3a4a56', pat: ['net', 9, 0.16, 0.35], metal: 0.75, fin: { base: '#c2b890', edge: '#8a8464' } } },
  { points: 12, cm: [8, 25], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: '真骨類', zone: [1, 0.8, 0.1], time: [0.8, 0.8, 1, 0.6], text: '現代のカライワシやターポンの仲間につながる系統の、古い祖先に近いと考えられている。' });
add('pho', 'フォリドフォルス', 'Pholidophorus', 0, HERR, { body: { h: 0.245, p: 0.35 }, skin: { scale: 'ganoid', rows: 13, stretch: 1.4, amt: 0.85, back: '#2f4a7a', side: '#9db0c8', belly: '#ebe6d2', acc: '#1c2f58', pat: ['lines', 5, 0.3, 0.4], metal: 0.72, fin: { base: '#94a0a8', edge: '#4c5f84' } } },
  { points: 12, cm: [10, 35], era: '三畳紀〜ジュラ紀', place: 'ヨーロッパほか', group: '真骨類に近い仲間', zone: [0.6, 1, 0.4], time: [1, 0.9, 0.8, 0.4], text: 'ニシンにそっくりな姿だが、鱗はまだ硬いガノイン質でおおわれている。古い魚と新しい魚の橋渡し役。' });

// ======== めずらしい（15） ========
add('thr', 'トリッソプス', 'Thrissops', 1, HERR, { body: { h: 0.2, p: 0.3, nb: 0.52, ml: 0.07, my: 0.42, w: 0.4 }, fins: { dorsal: { a: 0.72, b: 0.8, h: 0.10 }, anal: { a: 0.58, b: 0.9, h: 0.125, sh: 'spike', tilt: 34, tilt2: 58 }, caudal: { L: 0.28, f: 0.84, au: 40 } }, skin: { rows: 22, back: '#1f4f8a', side: '#9cc4d6', belly: '#f4f4ea', acc: '#0f2f60', pat: ['tail', 1, 0.86, 0.6], metal: 0.9, iri: 0.6, fin: { base: '#8fb0bc', edge: '#3a628a' } } },
  { points: 25, cm: [20, 60], era: 'ジュラ紀後期〜白亜紀', place: 'ヨーロッパ', group: 'イクチオデクテス類', zone: [0.2, 1, 0.6], time: [1, 0.7, 1, 0.5], text: '上向きの口と長い尻びれをもつ俊足のハンター。水面近くの小魚を下からねらったのだろう。' });
add('dap', 'ダペディウム', 'Dapedium', 1, DAPE, { skin: { back: '#2f3f4a', side: '#6f8a86', belly: '#b8b890', acc: '#1c2a34', pat: ['bars', 4.5, 0.4, 0.45], fin: { base: '#5a6e6a', edge: '#2c3e46' } } },
  { points: 28, cm: [15, 50], era: '三畳紀後期〜ジュラ紀前期', place: 'ヨーロッパほか', group: 'ダペディウム類', zone: [0.8, 1, 0.2], time: [0.7, 1, 0.8, 0.3], text: '円盤のように平たい体と、つややかな鎧の鱗。1822年に名づけられた、化石魚研究の古株でもある。' });
add('tet', 'テトラゴノレピス', 'Tetragonolepis', 1, DAPE, { body: { h: 0.62, up: 0.34, p: 0.45, pb: 0.42, nt: 0.66, nb: 0.5, w: 0.26 }, fins: { dorsal: { a: 0.52 }, anal: { a: 0.6 } }, skin: { back: '#7a5a2c', side: '#d2ac54', belly: '#f0dc9a', acc: '#4a2c16', pat: ['tail', 1, 0.78, 0.65], rows: 21, stretch: 1.8, fin: { base: '#d09a48', edge: '#8a4e24' } } },
  { points: 28, cm: [8, 25], era: 'ジュラ紀前期', place: 'ヨーロッパ', group: 'ダペディウム類', zone: [1, 0.7, 0], time: [0.7, 1, 0.7, 0.2], text: 'ダペディウムの仲間だが、ふくらんでいるのはおなか側だけ。横から見ると、まるで半月のよう。' });
add('het', 'ヘテロストロフス', 'Heterostrophus', 1, DAPE, { body: { h: 0.5, p: 0.4, w: 0.36 }, skin: { back: '#4a2f4e', side: '#a6789a', belly: '#e2c8b8', acc: '#2c1a34', pat: ['spots', 8, 0.28, 0.65], fin: { base: '#9a6a86', edge: '#53305a' } } },
  { points: 30, cm: [15, 45], era: 'ジュラ紀中期〜後期', place: 'ヨーロッパ', group: 'ダペディウム類', zone: [0.4, 1, 0.4], time: [0.5, 0.8, 1, 0.5], text: '仲間がほとんど姿を消したジュラ紀後期まで生きのびた、ダペディウム類の最後の世代。' });
add('gyr', 'ギロドゥス', 'Gyrodus', 1, PYCN, { body: { h: 0.72, sy: -0.2, w: 0.27 }, skin: { back: '#3a4a2c', side: '#c2a84a', belly: '#f0e0a0', acc: '#20302a', pat: ['bars', 4.6, 0.34, 0.8], fin: { base: '#d6b84e', edge: '#7a8a3a' } } },
  { points: 32, cm: [20, 90], era: 'ジュラ紀中期〜白亜紀前期', place: 'ヨーロッパほか', group: 'ピクノドン類', zone: [1, 0.8, 0.1], time: [0.7, 1, 0.7, 0.2], text: '知られているピクノドン類で最大の種をふくむ。奥歯は丸い石臼のようで、サンゴ礁の硬い獲物をすりつぶした。' });
add('prs', 'プロスキネテス', 'Proscinetes', 1, PYCN, { body: { h: 0.62, sy: -0.1, w: 0.22, p: 0.41 }, fins: { dorsal: { h: 0.12, sh: 'ribbon' }, anal: { h: 0.11, sh: 'ribbon' }, caudal: { L: 0.22, f: 0.3 } }, skin: { back: '#1f5a9a', side: '#4aa6d2', belly: '#f2e27a', acc: '#f7d23c', pat: ['mask', 1, 0.62, 0.9], metal: 0.25, fin: { base: '#f0d048', edge: '#2a78b8' } } },
  { points: 28, cm: [8, 30], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: 'ピクノドン類', zone: [1, 0.5, 0], time: [0.8, 1, 0.5, 0.1], text: 'チョウチョウウオを思わせる薄い体の小型ピクノドン類。暖かい礁の海で、器用に向きを変えて泳いだ。' });
add('mes', 'メストゥルス', 'Mesturus', 1, PYCN, { body: { h: 0.66, sy: -0.08, w: 0.32, pd: 0.15, p: 0.42 }, skin: { rows: 26, stretch: 1.1, amt: 0.9, back: '#5a3a2c', side: '#a8745a', belly: '#dcb894', acc: '#33201a', pat: ['net', 6, 0.2, 0.55], relief: 1.5, metal: 0.2, fin: { base: '#a06a4c', edge: '#5c3626' } } },
  { points: 32, cm: [15, 50], era: 'ジュラ紀中期〜後期', place: 'ヨーロッパ', group: 'ピクノドン類', zone: [0.7, 1, 0.2], time: [0.5, 0.8, 1, 0.5], text: '頭から尾まで、いぼ状の飾りがついた鱗と骨でおおわれる。種小名 verrucosus も「いぼの多い」という意味。' });
add('pty', 'プティコレピス', 'Ptycholepis', 1, LEPI, { body: { h: 0.2, p: 0.34, w: 0.7, nt: 0.62, ml: 0.12, my: 0.62, et: 0.07, e: 0.0165, op: 0.23, pd: 0.3 }, fins: { dorsal: { a: 0.42, b: 0.54, h: 0.12 }, anal: { a: 0.7, b: 0.78, h: 0.09 }, caudal: { L: 0.24, f: 0.68, au: 36 } }, skin: { rows: 22, stretch: 0.6, back: '#2c4a46', side: '#7aa08a', belly: '#d8dcae', acc: '#1a302e', pat: ['lines', 12, 0.4, 0.4], metal: 0.65, fin: { base: '#7c9a7c', edge: '#345450' } } },
  { points: 28, cm: [15, 40], era: '三畳紀〜ジュラ紀前期', place: 'ヨーロッパほか', group: '原始的な条鰭類', zone: [0.2, 1, 0.7], time: [0.9, 0.6, 1, 0.6], text: '属名は「ひだのある鱗」の意味。一枚一枚の鱗に細かな畝が刻まれ、光を受けると絹のように輝く。' });
add('oph', 'オフィオプシス', 'Ophiopsis', 1, MACR, { body: { h: 0.21, p: 0.32, w: 0.6, pd: 0.34, ml: 0.085 }, fins: { dorsal: { a: 0.33, b: 0.82, h: 0.17, sh: 'tri', tilt: 26, tilt2: 56, n: 30 }, caudal: { L: 0.2, f: 0.35, au: 32 } }, skin: { back: '#6a2c2c', side: '#c86a4a', belly: '#f0c894', acc: '#3a1418', pat: ['lines', 6, 0.32, 0.6], fin: { base: '#d8703e', edge: '#7a2a24', acc: '#f2c25a', pat: [2, 6, 0.26, 0.8] } } },
  { points: 28, cm: [10, 35], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: 'アミア類に近い仲間', zone: [0.8, 1, 0.1], time: [0.7, 0.8, 1, 0.5], text: '細身の体に、帆のような長い背びれ。ひるがえすたびに色が走る、入り江の伊達者。' });
add('fur', 'フロ', 'Furo', 1, HERR, { body: { h: 0.215, p: 0.34, nt: 0.6, w: 0.62, ml: 0.115, my: 0.6, e: 0.02, teeth: 0.008, teethN: 11, pd: 0.3 }, fins: { dorsal: { a: 0.48, b: 0.6, h: 0.13 }, caudal: { L: 0.23, f: 0.58 } }, skin: { rows: 21, amt: 0.7, back: '#27504a', side: '#6fae9a', belly: '#e4eac6', acc: '#f0f6e0', pat: ['spots', 12, 0.2, 0.7], metal: 0.55, fin: { base: '#7cb09a', edge: '#2f665c' } } },
  { points: 26, cm: [15, 45], era: 'ジュラ紀', place: 'ヨーロッパ', group: 'アミア類に近い仲間', zone: [0.7, 1, 0.2], time: [0.5, 0.6, 1, 1], text: '名前は「フロ」。お風呂ではない。鋭い歯をもつ小型の肉食魚で、現代のアミアに近い仲間とされる。' });
add('eut', 'エウティノトゥス', 'Euthynotus', 1, PACH, { body: { h: 0.2, p: 0.36, ml: 0.10, teeth: 0.006 }, fins: { pect: { L: 0.2 }, dorsal: { a: 0.56, b: 0.68, h: 0.10 } }, skin: { back: '#2a4a6a', side: '#94b2be', belly: '#eceee0', acc: '#16304a', pat: ['saddle', 7, 0.4, 0.55], metal: 0.75, fin: { base: '#7e98a4', edge: '#2e4c68' } } },
  { points: 28, cm: [20, 50], era: 'ジュラ紀前期', place: 'ヨーロッパ', group: 'パキコルムス類', zone: [0.1, 1, 0.8], time: [1, 0.8, 0.8, 0.4], text: '巨大魚リードシクティスと同じグループの、小さな親戚。群れて沖を泳ぎまわった。' });
add('bel', 'ベロノストムス', 'Belonostomus', 1, GARR, { body: { h: 0.075, rl: 0.2, lower: 0.92, r0: 0.0068, w: 0.95, e: 0.0115, teeth: 0.006, teethN: 22, et: 0.075, op: 0.17, gape: 0.28 }, fins: { dorsal: { h: 0.07 }, anal: { h: 0.07 }, caudal: { L: 0.105 } }, skin: { rows: 6, back: '#2c6a4e', side: '#a4cc9a', belly: '#f0f2d2', acc: '#174a34', pat: ['band', 1, 0.07, 0.75], metal: 0.8, iri: 0.6, fin: { base: '#a8c090', edge: '#4c7a5a' } } },
  { points: 30, cm: [20, 45], era: 'ジュラ紀後期〜白亜紀', place: 'ヨーロッパほか', group: 'アスピドリンクス類', zone: [0.6, 1, 0.2], time: [1, 0.8, 0.9, 0.3], text: 'アスピドリンクスの細身のいとこ。こちらは上下のあごが両方ともピンセットのようにのびている。' });
add('cat', 'カトゥルス', 'Caturus', 1, PACH, { body: { h: 0.235, p: 0.36, nt: 0.62, ml: 0.15, my: 0.58, teeth: 0.017, teethN: 12, pd: 0.2, w: 0.6 }, fins: { dorsal: { a: 0.44, b: 0.56, h: 0.125, sh: 'tri' }, caudal: { L: 0.26, f: 0.7, au: 42 }, pect: { L: 0.14, sh: 'fan', curve: 0.12 }, pelv: { L: 0.075, t: 0.5 } }, skin: { rows: 26, back: '#4a4220', side: '#a6963e', belly: '#ece0a2', acc: '#2a2814', pat: ['mottle', 10, 0.4, 0.7], metal: 0.5, fin: { base: '#a08c40', edge: '#54481e' } } },
  { points: 30, cm: [30, 90], era: 'ジュラ紀〜白亜紀前期', place: 'ヨーロッパほか', group: 'アミア類に近い仲間', zone: [0.3, 1, 0.6], time: [0.8, 0.6, 1, 0.8], text: '大きく裂けた口に鋭い歯。小魚の群れに突っこんで食い散らす、礁の海の強盗。' });
add('eur', 'エウリコルムス', 'Eurycormus', 1, HERR, { body: { h: 0.27, p: 0.37, w: 0.5, ml: 0.085, my: 0.55 }, fins: { dorsal: { a: 0.45, b: 0.58, h: 0.14 }, anal: { a: 0.66, b: 0.84, h: 0.10, sh: 'sickle' }, caudal: { L: 0.24, f: 0.66 } }, skin: { rows: 18, amt: 0.8, back: '#6a3a5a', side: '#d69aa0', belly: '#f8e4cc', acc: '#401c3a', pat: ['bars', 9, 0.32, 0.5], metal: 0.6, iri: 0.6, fin: { base: '#d08a8c', edge: '#7c3e60' } } },
  { points: 28, cm: [15, 40], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: '真骨類に近い仲間', zone: [0.5, 1, 0.3], time: [0.9, 0.7, 1, 0.4], text: '化石の数は多くないが、真骨類の成り立ちを探るうえで見逃せない魚。体高のある優美な姿をしている。' });
add('pac', 'パキコルムス', 'Pachycormus', 1, PACH, { body: { h: 0.285, w: 0.62, nt: 0.6 }, skin: { back: '#1c3a5c', side: '#6a96b4', belly: '#e8ece4', acc: '#0e2038', pat: ['bars', 11, 0.24, 0.45], metal: 0.65, iri: 0.5, fin: { base: '#5a809a', edge: '#1c3a58' } } },
  { points: 30, cm: [40, 110], era: 'ジュラ紀前期', place: 'ヨーロッパ', group: 'パキコルムス類', zone: [0, 0.9, 1], time: [1, 0.9, 0.8, 0.3], text: 'ずんぐりした胴に、鎌のような長い胸びれ。マグロのように外海を泳ぎつづける暮らしをしていた。' });

// ======== 希少（11） ========
add('sch', 'シーンスティア', 'Scheenstia', 2, LEPI, { body: { h: 0.38, p: 0.4, w: 0.6 }, skin: { rows: 17, back: '#241f1a', side: '#6e5a34', belly: '#c0a25c', acc: '#e2b84e', pat: ['spots', 9, 0.18, 0.75], metal: 0.7, relief: 1.4, fin: { base: '#6a5228', edge: '#2a2116' } } },
  { points: 60, cm: [60, 180], era: 'ジュラ紀後期〜白亜紀前期', place: 'ヨーロッパ', group: 'ガー類に近い仲間', zone: [0.3, 1, 0.8], time: [0.6, 0.7, 1, 0.6], text: 'かつてレピドテスとされていた大型種の多くが、いまはこの属に移されている。鎧をまとった淵の主。' });
add('sau', 'サウリクティス', 'Saurichthys', 2, GARR, { body: { h: 0.085, rl: 0.2, lower: 0.95, r0: 0.011, w: 0.9, my: 0.55, ml: 0.13, teeth: 0.012, teethN: 20, e: 0.0135, gape: 0.35, et: 0.09, op: 0.2 }, fins: { dorsal: { a: 0.74, b: 0.83, h: 0.085 }, anal: { a: 0.74, b: 0.83, h: 0.085 }, caudal: { L: 0.125, f: 0.35, au: 34 }, pelv: { t: 0.5, L: 0.055 } }, skin: { scale: 'smooth', amt: 0.4, back: '#30402a', side: '#8a9450', belly: '#dcd8a0', acc: '#1a2618', pat: ['bars', 14, 0.4, 0.7], metal: 0.25, fin: { base: '#8a8a48', edge: '#3e4a28' } } },
  { points: 65, cm: [40, 150], era: '三畳紀〜ジュラ紀', place: '世界各地', group: '原始的な条鰭類', zone: [0.9, 1, 0.2], time: [1, 0.4, 1, 0.7], text: '三畳紀に世界中で栄えた待ち伏せ型ハンターの生き残り。長いあごで、すれ違いざまに獲物をさらう。' });
add('hyp', 'ヒプソコルムス', 'Hypsocormus', 2, PACH, { body: { h: 0.21, ml: 0.16, my: 0.6, teeth: 0.019, teethN: 11, nt: 0.78, nb: 0.7 }, fins: { dorsal: { a: 0.47, b: 0.56, h: 0.13 }, caudal: { L: 0.32, f: 0.88, au: 54 }, anal: { a: 0.66, b: 0.84, h: 0.075 } }, skin: { rows: 44, back: '#0f2f4a', side: '#5a8a9c', belly: '#eef0e6', acc: '#ffcf4a', pat: ['band', 1, 0.045, 0.75], metal: 0.8, iri: 0.6, fin: { base: '#466e82', edge: '#e0b040' } } },
  { points: 65, cm: [50, 120], era: 'ジュラ紀中期〜後期', place: 'ヨーロッパ', group: 'パキコルムス類', zone: [0, 0.8, 1], time: [1, 0.8, 1, 0.3], text: '三日月形の尾びれで外洋を切り裂く高速ハンター。姿はカジキやマグロにそっくりだが、血のつながりはない。' });
add('srs', 'サウロストムス', 'Saurostomus', 2, PACH, { body: { h: 0.25, p: 0.38, w: 0.68, ml: 0.17, teeth: 0.012, nt: 0.66 }, fins: { pect: { L: 0.3 }, caudal: { L: 0.27 } }, skin: { rows: 40, back: '#3a1c1c', side: '#94584a', belly: '#e0c4a4', acc: '#1e0c0e', pat: ['tail', 1, 0.7, 0.6], metal: 0.45, fin: { base: '#7a4238', edge: '#2e1414' } } },
  { points: 70, cm: [80, 200], era: 'ジュラ紀前期', place: 'ヨーロッパ', group: 'パキコルムス類', zone: [0, 0.6, 1], time: [0.7, 0.6, 1, 0.7], text: '属名は「トカゲの口」。ホルツマーデンの黒い頁岩から、2m近い大きな個体が見つかっている。' });
add('cho', 'コンドロステウス', 'Chondrosteus', 2, SHRK, { body: { h: 0.2, p: 0.35, w: 0.7, nt: 0.6, my: 0.72, ml: 0.11, op: 0.24, pd: 0.2, e: 0.0115, lift: 0.045 }, fins: { dorsal: [{ a: 0.5, b: 0.62, h: 0.12, sh: 'tri', th: 0, spine: 0, tilt: 38 }], anal: { a: 0.72, b: 0.81, h: 0.085, th: 0 }, caudal: { L: 0.3, th: 0, lo: 0.6, au: 36 }, pect: { L: 0.16, th: 0, sh: 'fan', base: 0.05, out: 40, v: 0.82 }, pelv: { L: 0.08, th: 0, sh: 'fan', base: 0.035 } }, skin: { scale: 'smooth', gill: 0, amt: 0.5, bone: 0.75, back: '#3e4a52', side: '#8a9692', belly: '#e2ddca', acc: '#26323c', pat: ['saddle', 5, 0.34, 0.5], metal: 0.15, fin: { base: '#76827e', edge: '#39454c' }, eye: '#c8b070' } },
  { points: 65, cm: [60, 150], era: 'ジュラ紀前期', place: 'イギリス', group: 'チョウザメに近い仲間', zone: [0, 0.6, 1], time: [0.6, 0.5, 0.9, 1], text: 'チョウザメの古い親戚。歯のない口を下に向け、泥の底をゆっくりと探りながら泳いだ。' });
add('und', 'ウンディナ', 'Undina', 2, COEL, { skin: { back: '#1c3050', side: '#3e6488', belly: '#8ea6b0', acc: '#e6ecec', pat: ['spots', 9, 0.23, 0.85], fin: { base: '#365a7c', edge: '#162a48' }, eye: '#9ad8c0' } },
  { points: 70, cm: [20, 60], era: 'ジュラ紀後期', place: 'ドイツ', group: 'シーラカンス類', zone: [0, 0.4, 1], time: [0.5, 0.2, 0.7, 1], text: '肉質のひれをもつシーラカンスの仲間。水の精霊「ウンディーネ」を思わせる、神秘的な名をもつ。' });
add('lib', 'リビス', 'Libys', 2, COEL, { body: { h: 0.32, p: 0.35, nt: 0.52, w: 0.62 }, skin: { back: '#2c2a24', side: '#7a6844', belly: '#c4b080', acc: '#4c3c22', pat: ['mottle', 8, 0.46, 0.75], bone: 1, fin: { base: '#7c6438', edge: '#332a1c', acc: '#2a2014', pat: [1, 3, 0.35, 0.6] }, eye: '#8fd0a0' } },
  { points: 70, cm: [30, 60], era: 'ジュラ紀後期', place: 'ドイツ', group: 'シーラカンス類', zone: [0, 0.5, 1], time: [0.4, 0.2, 0.8, 1], text: '最大60cmほどの中型シーラカンス。ずんぐりした胴に短い頭、扇のような尾びれをもつ。' });
add('hyb', 'ヒボドゥス', 'Hybodus', 2, SHRK, { skin: { back: '#4c4a56', side: '#8a8496', belly: '#e2dccf', acc: '#2c2a36', pat: ['saddle', 5, 0.38, 0.55] }, spikes: [{ t: 0.13, v: 0.13, pair: 1, L: 0.035, r: 0.005, d: [-0.4, 1, 0.5], c: [-0.5, 0] }] },
  { points: 75, cm: [80, 220], era: '三畳紀〜白亜紀', place: '世界各地', group: 'ヒボドゥス類（サメ）', zone: [0.2, 0.9, 1], time: [0.6, 0.3, 1, 1], text: '二枚の背びれの前に鋭い棘をそなえた古代ザメ。突き刺す歯とすりつぶす歯を使い分け、恐竜時代を長く生きぬいた。' });
add('ael', 'アエロポバティス', 'Aellopobatis', 2, RAYY, { skin: { back: '#6a5638', side: '#8c7450', belly: '#e8dec6', acc: '#2e2416', pat: ['rings', 11, 0.3, 0.7] } },
  { points: 65, cm: [60, 170], era: 'ジュラ紀後期', place: 'ドイツ', group: 'エイ類', zone: [1, 0.6, 0.1], time: [0.8, 0.8, 0.8, 0.6], text: '長くスパトバティスの大型個体と思われてきたが、2024年に独立した属と認められた、いわば最新のジュラ紀のエイ。' });
add('spa', 'スパトバティス', 'Spathobatis', 2, RAYY, { body: { wid: [[0, 0.006], [0.05, 0.026], [0.10, 0.045], [0.18, 0.12], [0.28, 0.19], [0.36, 0.185], [0.44, 0.11], [0.49, 0.062], [0.62, 0.042], [0.8, 0.022], [1, 0.009]], et: 0.155 }, skin: { back: '#3e5648', side: '#5e7a60', belly: '#e2e2cc', acc: '#d6dca0', pat: ['spots', 13, 0.17, 0.75] } },
  { points: 60, cm: [25, 60], era: 'ジュラ紀後期', place: 'フランス', group: 'エイ類', zone: [1, 0.5, 0], time: [0.8, 1, 0.7, 0.5], text: '現代のサカタザメを思わせる、とがった鼻先のエイ。砂にもぐり、眼だけを出して獲物を待つ。' });
add('pir', 'ピラニアメソドン', 'Piranhamesodon', 2, PYCN, { body: { h: 0.6, sy: -0.12, w: 0.27, ml: 0.085, gape: 0.8, teeth: 0.03, teethN: 5, p: 0.42, e: 0.034 }, fins: { dorsal: { a: 0.5, h: 0.12, sh: 'ribbon' }, anal: { h: 0.11, sh: 'ribbon' } }, skin: { back: '#3a1a1e', side: '#b43a2c', belly: '#f0b06a', acc: '#1c0c10', pat: ['mask', 1, 0.5, 0.8], fin: { base: '#c4442c', edge: '#3c161a' }, eye: '#f2e25a' } },
  { points: 75, cm: [5, 9], era: 'ジュラ紀後期', place: 'ドイツ', group: 'ピクノドン類', zone: [1, 0.4, 0], time: [0.5, 0.7, 1, 0.6], text: '約1億5200万年前、肉を食いちぎったとされる最古の硬骨魚のひとつ。わずか7cmほどでも歯はナイフ。指に注意！' });

// ======== 幻（7） ========
add('ast', 'アステラカントゥス', 'Asteracanthus', 3, SHRK, { body: { h: 0.19, w: 0.9, nt: 0.6, nb: 0.62 }, fins: { dorsal: [{ a: 0.33, b: 0.47, h: 0.145, sh: 'tri', tilt: 40, tilt2: 60, th: 0.011, spine: 0.16, sr: 0.015 }, { a: 0.65, b: 0.76, h: 0.11, sh: 'tri', tilt: 42, tilt2: 60, th: 0.009, spine: 0.12, sr: 0.012 }] }, skin: { back: '#3a3020', side: '#8a7448', belly: '#e6dcc0', acc: '#1c160e', pat: ['rings', 8, 0.32, 0.85] } },
  { points: 110, cm: [130, 260], era: 'ジュラ紀中期〜後期', place: 'ヨーロッパほか', group: 'ヒボドゥス類（サメ）', zone: [0, 0.7, 1], time: [0.5, 0.3, 0.9, 1], text: '背びれの棘に星形の飾りが並ぶ「星の棘」。2021年にほぼ完全な骨格が報告され、全長約2.5mの大物と判明した。' });
add('pcc', 'パレオカルカリアス', 'Palaeocarcharias', 3, SHRK, { body: { h: 0.13, w: 1.25, p: 0.24, nt: 0.5, nb: 0.6, pd: 0.3, my: 0.7, ml: 0.08, e: 0.0095, op: 0.2, lift: 0.012, up: 0.55 }, fins: { dorsal: [{ a: 0.52, b: 0.62, h: 0.09, sh: 'round', tilt: 46, th: 0.008 }, { a: 0.68, b: 0.77, h: 0.08, sh: 'round', tilt: 48, th: 0.007 }], caudal: { L: 0.22, f: 0.45, au: 14, al: 34, lo: 0.5 }, pect: { L: 0.155, sh: 'round', out: 62 } }, skin: { back: '#5c4028', side: '#a6804e', belly: '#e8d8b6', acc: '#2a180e', pat: ['rings', 7, 0.36, 0.9] } },
  { points: 100, cm: [60, 110], era: 'ジュラ紀後期', place: 'ドイツほか', group: 'サメ類', zone: [0.8, 1, 0.2], time: [0.3, 0.1, 0.8, 1], text: '体はテンジクザメ類のようなのに、歯はホホジロザメの仲間にそっくり。どのサメに近いのか、いまも議論が続く。' });
add('psr', 'シュードライナ', 'Pseudorhina', 3, RAYY, { body: { h: 0.09, et: 0.07, ev: 0.24, e: 0.010, op: 0.15, top: [[0, 0.004], [0.04, 0.03], [0.16, 0.046], [0.35, 0.05], [0.6, 0.034], [1, 0.012]], wid: [[0, 0.03], [0.03, 0.075], [0.08, 0.095], [0.13, 0.092], [0.155, 0.08], [0.17, 0.12], [0.24, 0.255], [0.29, 0.275], [0.345, 0.22], [0.39, 0.10], [0.44, 0.085], [0.6, 0.06], [0.8, 0.034], [1, 0.016]] }, fins: { dorsal: [{ a: 0.70, b: 0.77, h: 0.065, sh: 'round', tilt: 46, th: 0.005 }, { a: 0.82, b: 0.88, h: 0.055, sh: 'round', tilt: 46, th: 0.005 }], caudal: { L: 0.12, f: 0.4, au: 34 }, pelv: { L: 0.14, t: 0.46, base: 0.10 } }, skin: { back: '#59604a', side: '#8a8a66', belly: '#ece6d2', acc: '#2e3626', pat: ['net', 7, 0.2, 0.6] } },
  { points: 105, cm: [30, 120], era: 'ジュラ紀後期', place: 'ヨーロッパ', group: 'カスザメ類', zone: [1, 0.6, 0.1], time: [0.6, 0.4, 0.8, 1], text: '翼を広げた天使のような姿の、最古級のカスザメ。砂に溶けこんで待ち、一瞬で獲物を吸いこむ。' });
add('squ', 'スクアロラヤ', 'Squaloraja', 3, RAYY, { body: { h: 0.075, et: 0.36, ev: 0.18, e: 0.010, op: 0.42, top: [[0, 0.002], [0.1, 0.012], [0.28, 0.03], [0.42, 0.045], [0.55, 0.035], [0.7, 0.018], [1, 0.004]], bot: [[0, 0.002], [0.3, 0.016], [0.5, 0.018], [1, 0.004]], wid: [[0, 0.004], [0.06, 0.018], [0.2, 0.032], [0.32, 0.055], [0.42, 0.10], [0.5, 0.165], [0.57, 0.155], [0.62, 0.075], [0.7, 0.045], [0.84, 0.018], [1, 0.005]] }, fins: { dorsal: [], caudal: { L: 0.04, f: 0, au: 14 }, pelv: { L: 0.085, t: 0.60, base: 0.045 } }, spikes: [{ t: 0.35, v: 0, L: 0.31, r: 0.0065, d: [1, 0.13, 0], c: [0, -0.10] }], skin: { back: '#3c3450', side: '#6e6286', belly: '#ddd6da', acc: '#1c1830', pat: ['mottle', 9, 0.45, 0.7] } },
  { points: 110, cm: [25, 60], era: 'ジュラ紀前期', place: 'イギリス', group: 'ギンザメ類', zone: [0.2, 0.7, 1], time: [0.3, 0.2, 0.7, 1], text: '1829年に化石ハンターのメアリー・アニングが見つけた、エイのようなギンザメ。オスは長い角状の突起をもつ。' });
add('isc', 'イスキオドゥス', 'Ischyodus', 3, SHRK, { body: { h: 0.25, p: 0.27, nt: 0.5, nb: 0.58, w: 0.62, pd: 0.045, c: 1.25, my: 0.74, ml: 0.06, et: 0.105, ev: 0.34, e: 0.0225, op: 0.215, lift: 0 }, fins: { dorsal: [{ a: 0.26, b: 0.37, h: 0.17, sh: 'tri', tilt: 26, tilt2: 58, th: 0, spine: 0.19, sr: 0.0085 }, { a: 0.46, b: 0.86, h: 0.05, sh: 'ribbon', tilt: 40, th: 0 }], anal: { a: 0.8, b: 0.94, h: 0.035, sh: 'ribbon', th: 0 }, caudal: { L: 0.22, f: 0.1, au: 7, al: 12, lo: 1, th: 0 }, pect: { L: 0.27, sh: 'wing', t: 0.22, v: 0.74, base: 0.06, a0: 6, a1: 64, out: 48, th: 0, n: 26 }, pelv: { L: 0.12, sh: 'wing', t: 0.5, th: 0, n: 16 } }, skin: { scale: 'smooth', gill: 0, amt: 0.3, bone: 0.12, back: '#2c4448', side: '#9ab0ac', belly: '#eef0e8', acc: '#d8ecec', pat: ['lines', 4, 0.22, 0.6], metal: 0.6, iri: 0.75, fin: { base: '#6a8a8a', edge: '#1e3438' }, eye: '#7af0c0' } },
  { points: 105, cm: [60, 150], era: 'ジュラ紀〜新生代', place: 'ヨーロッパほか', group: 'ギンザメ類', zone: [0, 0.3, 1], time: [0.2, 0.1, 0.6, 1], text: '翼のような胸びれで羽ばたくギンザメ。恐竜が滅びたあとの時代まで、仲間が生きのびた息の長い一族。' });
add('cer', 'ケラトドゥス', 'Ceratodus', 3, COEL, { body: { h: 0.225, p: 0.38, nt: 0.55, nb: 0.6, w: 0.72, pd: 0.07, c: 0.75, ml: 0.075, my: 0.62, et: 0.085, e: 0.0135, op: 0.24 }, fins: { dorsal: { a: 0.46, b: 1.0, h: 0.10, sh: 'rise', tilt: 40, tilt2: 70, n: 44 }, anal: { a: 0.64, b: 1.0, h: 0.095, sh: 'rise', tilt: 40, tilt2: 70 }, lobes: [], caudal: { L: 0.15, f: 0, au: 24 }, pect: { lobe: 0.13, r: 0.028, L: 0.055, v: 0.80, a0: 12, a1: 66 }, pelv: { lobe: 0.11, r: 0.024, L: 0.05, t: 0.6 } }, skin: { rows: 12, amt: 1, back: '#3c3a22', side: '#7e7440', belly: '#d6c68c', acc: '#24220f', pat: ['mottle', 7, 0.4, 0.55], metal: 0.12, bone: 0.5, fin: { base: '#6e6236', edge: '#363018' }, eye: '#c89a4a' } },
  { points: 100, cm: [60, 200], era: '三畳紀〜白亜紀', place: '世界各地', group: 'ハイギョ類', zone: [1, 0.7, 0.2], time: [0.7, 0.2, 0.7, 1], text: '川や沼にすんだハイギョ。板のような歯で、殻ごとバリバリと食べる。空気も吸えるので、釣り上げても落ち着いたもの。' });
add('atc', 'アステノコルムス', 'Asthenocormus', 3, PACH, { body: { h: 0.17, p: 0.32, w: 0.7, ml: 0.165, my: 0.56, gape: 0.62, teeth: 0, e: 0.012, nt: 0.6, op: 0.25 }, fins: { dorsal: { a: 0.4, b: 0.5, h: 0.09 }, anal: { a: 0.62, b: 0.8, h: 0.07 }, caudal: { L: 0.26, f: 0.84, au: 52 }, pect: { L: 0.22 } }, skin: { scale: 'smooth', amt: 0.35, back: '#1a2f3c', side: '#5c808c', belly: '#dfe6df', acc: '#cfe2e2', pat: ['spots', 16, 0.17, 0.7], metal: 0.4, iri: 0.4, fin: { base: '#44687a', edge: '#12242e' } } },
  { points: 120, cm: [180, 300], era: 'ジュラ紀後期', place: 'ドイツ', group: 'パキコルムス類', zone: [0, 0.3, 1], time: [1, 0.6, 0.8, 0.5], text: '歯をもたない、全長2〜3mの大型魚。大口をあけて進み、プランクトンをこし取って食べたらしい。' });

// ======== 伝説（3） ========
add('lee', 'リードシクティス', 'Leedsichthys', 4, PACH, { body: { h: 0.235, p: 0.34, w: 0.78, ml: 0.15, my: 0.58, gape: 0.6, teeth: 0, e: 0.0088, nt: 0.5, nb: 0.52, op: 0.26, et: 0.08, ev: 0.44 }, fins: { dorsal: { a: 0.45, b: 0.55, h: 0.10 }, caudal: { L: 0.29, f: 0.78, au: 50 }, pect: { L: 0.29, out: 46 } }, skin: { scale: 'smooth', amt: 0.4, back: '#20303a', side: '#566e78', belly: '#cfd4c8', acc: '#e4e6d4', pat: ['spots', 13, 0.19, 0.6], metal: 0.12, iri: 0.12, fin: { base: '#465e6a', edge: '#18262e' } } },
  { points: 150, cm: [800, 1650], era: 'ジュラ紀中期〜後期', place: 'ヨーロッパほか', group: 'パキコルムス類', zone: [0, 0.1, 1], time: [1, 0.6, 1, 0.6], text: '史上最大級の硬骨魚。2013年の研究では、38歳で全長およそ16.5mに達したと推定された。プランクトンを食べるおだやかな巨人。' });
add('tra', 'トラキメトポン', 'Trachymetopon', 4, COEL, { body: { h: 0.26, p: 0.35, w: 0.7, nt: 0.52, e: 0.0115, ml: 0.13 }, skin: { rows: 26, back: '#121a2a', side: '#2e4460', belly: '#6e8296', acc: '#a8c4d8', pat: ['mottle', 11, 0.24, 0.7], bone: 1, relief: 1.5, fin: { base: '#26405e', edge: '#0c1424' }, eye: '#7affd0' } },
  { points: 180, cm: [160, 500], era: 'ジュラ紀前期〜中期', place: 'ヨーロッパ', group: 'シーラカンス類', zone: [0, 0, 1], time: [0.2, 0, 0.5, 1], text: '知られているなかで最大級のシーラカンス。フランスで見つかった頭骨の一部から、5m級の個体がいたと推定されている。' });
add('gys', 'ギロステウス', 'Gyrosteus', 4, SHRK, { body: { h: 0.215, p: 0.36, w: 0.76, nt: 0.55, my: 0.70, ml: 0.13, op: 0.25, pd: 0.19, e: 0.0085, lift: 0.045, gape: 0.6 }, fins: { dorsal: [{ a: 0.52, b: 0.64, h: 0.11, sh: 'tri', th: 0, spine: 0, tilt: 40 }], anal: { a: 0.73, b: 0.82, h: 0.08, th: 0 }, caudal: { L: 0.29, th: 0, lo: 0.66, au: 38 }, pect: { L: 0.17, th: 0, sh: 'fan', base: 0.055, out: 44, v: 0.82 }, pelv: { L: 0.085, th: 0, sh: 'fan', base: 0.04 } }, skin: { scale: 'smooth', gill: 0, amt: 0.7, bone: 1, relief: 1.4, back: '#2a221c', side: '#6a5a48', belly: '#c8b894', acc: '#120e0a', pat: ['mottle', 6, 0.42, 0.7], metal: 0.2, fin: { base: '#5c4c3a', edge: '#201812' }, eye: '#e0a040' } },
  { points: 200, cm: [400, 700], era: 'ジュラ紀前期', place: 'イギリスほか', group: 'チョウザメに近い仲間', zone: [0, 0, 1], time: [0.5, 0.2, 0.8, 1], text: '推定6〜7mに達した、チョウザメの巨大な親戚。見つかっているのは骨の一部だけで、全身の姿はいまも謎に包まれている。' });

export const FISH = S;

// ======== 番外 ========
export const EXTRA = [{
  id: 'amm', kind: 'ammonite', name: 'アンモナイト', latin: 'Ammonoidea', rare: 1, extra: true, body: {}, fins: {},
  skin: { scale: 'shell', rows: 10, amt: 0.75, back: '#8a5a34', side: '#d8a868', belly: '#f0dcb0', acc: '#7a3420', pat: ['bars', 60, 0.5, 0.7], metal: 0.5, relief: 0.8, bone: 0 },
  points: 45, cm: [5, 60], era: 'デボン紀〜白亜紀', place: '世界各地', group: '頭足類（イカ・タコの仲間）', zone: [0.6, 1, 0.8], time: [0.6, 0.6, 1, 1],
  text: '魚ではないので番外。巻いた殻の中の小部屋で浮き沈みを調節する。殻は虹色に光る、ジュラ紀の海の人気者。',
}];
export const ALL = [...FISH, ...EXTRA];
export const byId = (id) => ALL.find((f) => f.id === id);
