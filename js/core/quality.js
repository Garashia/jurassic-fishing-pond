// 画質設定。auto は端末から初期値を決め、実行中は解像度だけを自動で上下させる
const TIERS = {
  low: {
    texSize: 512, leafTex: 512, cloudNoise: 48, cloudSize: [768, 256], cloudSteps: 30, cloudTiles: 160,
    terrain: [180, 110], far: [150, 60], water: [110, 90], flora: 0.45, dinoCell: 0.26, shadow: 1024, shadowEvery: 3,
    samples: 0, heroSamples: 4, reflScale: 0.35, reflDetail: false, bokehTaps: 26, bloomLevels: 5, bloom: 0.05, dpr: 1.25, minScale: 0.55, fishSeg: [84, 34], skin: [768, 384],
  },
  medium: {
    texSize: 1024, leafTex: 512, cloudNoise: 64, cloudSize: [1280, 420], cloudSteps: 42, cloudTiles: 120,
    terrain: [260, 150], far: [260, 90], water: [170, 130], flora: 0.75, dinoCell: 0.2, shadow: 2048, shadowEvery: 2,
    samples: 4, heroSamples: 4, reflScale: 0.5, reflDetail: false, bokehTaps: 40, bloomLevels: 6, bloom: 0.05, dpr: 1.5, minScale: 0.6, fishSeg: [120, 44], skin: [1024, 512],
  },
  high: {
    texSize: 1024, leafTex: 1024, cloudNoise: 64, cloudSize: [2048, 640], cloudSteps: 64, cloudTiles: 100,
    terrain: [360, 210], far: [420, 130], water: [240, 180], flora: 1, dinoCell: 0.15, shadow: 3072, shadowEvery: 1,
    samples: 4, heroSamples: 4, reflScale: 0.6, reflDetail: true, bokehTaps: 60, bloomLevels: 6, bloom: 0.05, dpr: 2, minScale: 0.6, fishSeg: [170, 60], skin: [1536, 768],
  },
};

const NAMES = ['low', 'medium', 'high'];
export const lowerTier = (name) => NAMES[Math.max(0, NAMES.indexOf(name) - 1)];

function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), e = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}

export function detectTier() {
  const gpu = gpuName();
  if (/SwiftShader|llvmpipe|Basic Render/i.test(gpu)) return 'low'; // GPU なし
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
  const mem = navigator.deviceMemory ?? (mobile ? 4 : 8), cores = navigator.hardwareConcurrency ?? 4;
  if (mobile) return mem <= 3 || cores <= 4 ? 'low' : 'medium';
  return mem >= 8 && cores >= 8 && !/Intel|Radeon\(TM\) Graphics|Vega/i.test(gpu) ? 'high' : 'medium';
}
export const getQuality = (name) => ({ name, ...TIERS[name] });

// 直近のフレーム時間を見て描画解像度を調整する
export class Adaptive {
  constructor(q) { this.q = q; this.scale = 1; this.acc = 0; this.n = 0; this.cool = 1.5; this.slow = 0; }
  tick(dt) {
    if (dt > 0.25) return false; // タブ復帰などは無視
    this.cool -= dt;
    this.acc += dt;
    if (++this.n < 40) return false;
    const avg = this.acc / this.n;
    this.acc = this.n = 0;
    if (this.cool > 0) return false;
    let s = this.scale;
    // 解像度を下げきっても 30fps に届かない状態が続いた回数
    this.slow = avg > 1 / 30 && s <= this.q.minScale + 0.01 ? this.slow + 1 : 0;
    if (avg > 1 / 44) s *= Math.max(0.8, Math.sqrt(1 / 52 / avg));
    else if (avg < 1 / 57 && s < 1) s *= 1.06;
    s = Math.min(1, Math.max(this.q.minScale, s));
    if (Math.abs(s - this.scale) < 0.02) return false;
    this.scale = s;
    this.cool = 2;
    return true;
  }
}
