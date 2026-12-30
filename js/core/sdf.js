// 丸い錐台の滑らかな和集合を Surface Nets でメッシュ化する（恐竜の胴体用）
import * as THREE from 'three';

// prims: [ax,ay,az,ra, bx,by,bz,rb, k]
export function sdfMesh(prims, min, max, cell, blend = 0.45) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const P = prims.map(([ax, ay, az, ra, bx, by, bz, rb, k]) => ({ ax, ay, az, ra, rb, k: k ?? blend, dx: bx - ax, dy: by - ay, dz: bz - az, l: 1 / Math.max(1e-6, (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2) }));
  const f = (x, y, z) => {
    let d = 1e9;
    for (const p of P) {
      const px = x - p.ax, py = y - p.ay, pz = z - p.az;
      let t = (px * p.dx + py * p.dy + pz * p.dz) * p.l;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const e = Math.hypot(px - p.dx * t, py - p.dy * t, pz - p.dz * t) - (p.ra + (p.rb - p.ra) * t);
      if (d > 1e8) { d = e; continue; }
      const h = Math.max(p.k - Math.abs(d - e), 0) / p.k;
      d = Math.min(d, e) - h * h * p.k * 0.25;
    }
    return d;
  };
  const [nx, ny, nz] = n, G = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[I(i, j, k)] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, c = 0, sx = 0, sy = 0, sz = 0;
    const g = [];
    for (let q = 0; q < 8; q++) { const v = G[I(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; g.push(v); if (v < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) {
      if (q & b) continue;
      const a0 = g[q], a1 = g[q | b];
      if (a0 < 0 === a1 < 0) continue;
      const t = a0 / (a0 - a1);
      sx += (q & 1) + (b === 1 ? t : 0); sy += ((q >> 1) & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0);
      c++;
    }
    vid[I(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / c) * cell, min[1] + (j + sy / c) * cell, min[2] + (k + sz / c) * cell);
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = G[I(i, j, k)] < 0;
    if (s !== G[I(i + 1, j, k)] < 0) quad(vid[I(i, j - 1, k - 1)], vid[I(i, j, k - 1)], vid[I(i, j - 1, k)], vid[I(i, j, k)], !s);
    if (s !== G[I(i, j + 1, k)] < 0) quad(vid[I(i - 1, j, k - 1)], vid[I(i, j, k - 1)], vid[I(i - 1, j, k)], vid[I(i, j, k)], s);
    if (s !== G[I(i, j, k + 1)] < 0) quad(vid[I(i - 1, j - 1, k)], vid[I(i, j - 1, k)], vid[I(i - 1, j, k)], vid[I(i, j, k)], !s);
  }
  const nor = new Float32Array(pos.length), e = cell * 0.5;
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
    nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
