// 全シェーダーで共有するユニフォーム。参照を渡すので、一か所の更新が全材質に届く。
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.3, 0.5, -0.8).normalize() },
  uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSunE: { value: 5 },
  uSkyLUT: { value: null },
  uNight: { value: 0 },
  uFogDensity: { value: 0.004 },
  uFogHeight: { value: 14 },
  uFogTint: { value: new THREE.Color(1, 1, 1) },
  uMist: { value: 0 },
  uGlare: { value: 1 },
  uCaustics: { value: null },
  uNoiseTex: { value: null },
  uWaterN: { value: null },
  uWind: { value: 1 },
  uWaterTint: { value: new THREE.Color(0.012, 0.062, 0.050) },
  uWaterSigma: { value: new THREE.Vector3(0.46, 0.135, 0.19) },
};

export const pick = (...names) => Object.fromEntries(names.map((n) => [n, U[n]]));
