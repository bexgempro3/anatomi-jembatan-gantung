import * as THREE from "three";

export const PALETTE = {
  towerSteel: 0xc4452b,
  towerTrim: 0x9b311c,
  cableSteel: 0xa6b2bd,
  cableWrap: 0x8b98a6,
  suspenderSteel: 0xc0cad4,
  deckSteel: 0x2e3640,
  deckFairing: 0x45505e,
  asphalt: 0x323840,
  concrete: 0xc9c2b6,
  concreteCut: 0x736e66,
  eyebarSteel: 0x7d8a96,
  cliffRock: 0x6f685f,
  cliffGrass: 0x4b6344,
  sediment: 0x8e7c63,
  bedrock: 0x3b4046,
  bayDeep: 0x102d3e,
  bayShallow: 0x1e5169,
  tension: 0x22d3ee,
  compression: 0xff9f1c,
  beaconRed: 0xff3b30,
  lampWarm: 0xffd27d,
  textLight: "#F8FAFC",
  textMuted: "#CBD5E1",
  textDarkHalo: "rgba(9, 20, 31, 0.88)",
  tensionCss: "#22D3EE",
  compressionCss: "#FF9F1C",
  vermilionCss: "#E05A3E",
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutBack(t, s = 1.35) {
  const x = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

// Keyframed lighting & atmosphere moods across the film's normalized act progress
// Keys: morning (0.0), daylight (0.28), afternoon (0.56), golden (0.72), storm (0.84), twilight (1.0)
const MOOD_KEYS = [
  {
    u: 0.0, // Crisp coastal morning
    sunAz: 0.62,
    sunEl: 0.36,
    sunColor: new THREE.Color(0xffe1b8),
    sunInt: 3.1,
    hemiSky: new THREE.Color(0x8ec5e8),
    hemiGround: new THREE.Color(0x234254),
    hemiInt: 0.72,
    skyZenith: new THREE.Color(0x3a78ad),
    skyHorizon: new THREE.Color(0xe6c8a8),
    sunGlow: new THREE.Color(0xffdfa8),
    cloudLight: new THREE.Color(0xfff1dc),
    cloudDark: new THREE.Color(0x7d99b3),
    cloudCover: 0.44,
    fogColor: new THREE.Color(0xc9d3dc),
    fogDensity: 0.00082,
    waterDeep: new THREE.Color(0x0d2f44),
    waterShallow: new THREE.Color(0x1f627a),
    waveChop: 0.45,
    lampInt: 0.05,
  },
  {
    u: 0.28, // Clear coastal daylight / noon
    sunAz: 0.92,
    sunEl: 0.88,
    sunColor: new THREE.Color(0xfff7e8),
    sunInt: 3.35,
    hemiSky: new THREE.Color(0x98cef2),
    hemiGround: new THREE.Color(0x284e63),
    hemiInt: 0.8,
    skyZenith: new THREE.Color(0x2b6ca8),
    skyHorizon: new THREE.Color(0xc4ddf0),
    sunGlow: new THREE.Color(0xfff6dc),
    cloudLight: new THREE.Color(0xffffff),
    cloudDark: new THREE.Color(0x86a3be),
    cloudCover: 0.42,
    fogColor: new THREE.Color(0xbcd3e4),
    fogDensity: 0.00068,
    waterDeep: new THREE.Color(0x0d3650),
    waterShallow: new THREE.Color(0x1c6f8c),
    waveChop: 0.5,
    lampInt: 0.0,
  },
  {
    u: 0.56, // Warm afternoon side-light
    sunAz: 1.25,
    sunEl: 0.54,
    sunColor: new THREE.Color(0xffe0ad),
    sunInt: 3.25,
    hemiSky: new THREE.Color(0x82b4d9),
    hemiGround: new THREE.Color(0x273d4c),
    hemiInt: 0.68,
    skyZenith: new THREE.Color(0x2c5d91),
    skyHorizon: new THREE.Color(0xe5bf94),
    sunGlow: new THREE.Color(0xffcd85),
    cloudLight: new THREE.Color(0xffe6c4),
    cloudDark: new THREE.Color(0x6d7f96),
    cloudCover: 0.48,
    fogColor: new THREE.Color(0xc4b8ad),
    fogDensity: 0.00078,
    waterDeep: new THREE.Color(0x0c2c40),
    waterShallow: new THREE.Color(0x1b586e),
    waveChop: 0.58,
    lampInt: 0.08,
  },
  {
    u: 0.72, // Golden hour raking cliff light
    sunAz: 1.52,
    sunEl: 0.25,
    sunColor: new THREE.Color(0xffb56b),
    sunInt: 3.2,
    hemiSky: new THREE.Color(0x6d8eb5),
    hemiGround: new THREE.Color(0x2a2d36),
    hemiInt: 0.58,
    skyZenith: new THREE.Color(0x25446d),
    skyHorizon: new THREE.Color(0xeb9b62),
    sunGlow: new THREE.Color(0xffa952),
    cloudLight: new THREE.Color(0xffc994),
    cloudDark: new THREE.Color(0x525b73),
    cloudCover: 0.54,
    fogColor: new THREE.Color(0xb89680),
    fogDensity: 0.0009,
    waterDeep: new THREE.Color(0x0e2336),
    waterShallow: new THREE.Color(0x234c61),
    waveChop: 0.65,
    lampInt: 0.35,
  },
  {
    u: 0.84, // Stormy windswept dusk
    sunAz: 1.72,
    sunEl: 0.14,
    sunColor: new THREE.Color(0xdba07a),
    sunInt: 2.1,
    hemiSky: new THREE.Color(0x526b87),
    hemiGround: new THREE.Color(0x162432),
    hemiInt: 0.72,
    skyZenith: new THREE.Color(0x132033),
    skyHorizon: new THREE.Color(0x4c5d70),
    sunGlow: new THREE.Color(0xd88e5b),
    cloudLight: new THREE.Color(0x7c8ca1),
    cloudDark: new THREE.Color(0x1f2d40),
    cloudCover: 0.74,
    fogColor: new THREE.Color(0x3f5063),
    fogDensity: 0.0011,
    waterDeep: new THREE.Color(0x071b29),
    waterShallow: new THREE.Color(0x13384d),
    waveChop: 1.25,
    lampInt: 0.88,
  },
  {
    u: 1.0, // Serene sapphire-and-gold twilight resolution
    sunAz: 1.92,
    sunEl: 0.1,
    sunColor: new THREE.Color(0xffaa68),
    sunInt: 2.45,
    hemiSky: new THREE.Color(0x4a709e),
    hemiGround: new THREE.Color(0x102234),
    hemiInt: 0.72,
    skyZenith: new THREE.Color(0x0d1f3d),
    skyHorizon: new THREE.Color(0xd98758),
    sunGlow: new THREE.Color(0xff9f5c),
    cloudLight: new THREE.Color(0xdf9e7c),
    cloudDark: new THREE.Color(0x1e3150),
    cloudCover: 0.34,
    fogColor: new THREE.Color(0x354d6b),
    fogDensity: 0.00072,
    waterDeep: new THREE.Color(0x071d31),
    waterShallow: new THREE.Color(0x134260),
    waveChop: 0.48,
    lampInt: 1.0,
  },
];

// Reusable output object (zero per-frame allocations)
const _moodOut = {
  sunDir: new THREE.Vector3(),
  sunColor: new THREE.Color(),
  sunInt: 3.0,
  hemiSky: new THREE.Color(),
  hemiGround: new THREE.Color(),
  hemiInt: 0.7,
  skyZenith: new THREE.Color(),
  skyHorizon: new THREE.Color(),
  sunGlow: new THREE.Color(),
  cloudLight: new THREE.Color(),
  cloudDark: new THREE.Color(),
  cloudCover: 0.45,
  fogColor: new THREE.Color(),
  fogDensity: 0.0008,
  waterDeep: new THREE.Color(),
  waterShallow: new THREE.Color(),
  waveChop: 0.5,
  lampInt: 0.0,
};

export function sampleMood(uRaw) {
  const u = clamp(uRaw, 0, 1);
  let i = 0;
  while (i < MOOD_KEYS.length - 2 && u > MOOD_KEYS[i + 1].u) i++;
  const a = MOOD_KEYS[i];
  const b = MOOD_KEYS[i + 1];
  const f = smoothstep(a.u, b.u, u);

  const az = lerp(a.sunAz, b.sunAz, f);
  const el = lerp(a.sunEl, b.sunEl, f);
  _moodOut.sunDir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
  _moodOut.sunColor.copy(a.sunColor).lerp(b.sunColor, f);
  _moodOut.sunInt = lerp(a.sunInt, b.sunInt, f);
  _moodOut.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, f);
  _moodOut.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, f);
  _moodOut.hemiInt = lerp(a.hemiInt, b.hemiInt, f);
  _moodOut.skyZenith.copy(a.skyZenith).lerp(b.skyZenith, f);
  _moodOut.skyHorizon.copy(a.skyHorizon).lerp(b.skyHorizon, f);
  _moodOut.sunGlow.copy(a.sunGlow).lerp(b.sunGlow, f);
  _moodOut.cloudLight.copy(a.cloudLight).lerp(b.cloudLight, f);
  _moodOut.cloudDark.copy(a.cloudDark).lerp(b.cloudDark, f);
  _moodOut.cloudCover = lerp(a.cloudCover, b.cloudCover, f);
  _moodOut.fogColor.copy(a.fogColor).lerp(b.fogColor, f);
  _moodOut.fogDensity = lerp(a.fogDensity, b.fogDensity, f);
  _moodOut.waterDeep.copy(a.waterDeep).lerp(b.waterDeep, f);
  _moodOut.waterShallow.copy(a.waterShallow).lerp(b.waterShallow, f);
  _moodOut.waveChop = lerp(a.waveChop, b.waveChop, f);
  _moodOut.lampInt = lerp(a.lampInt, b.lampInt, f);
  return _moodOut;
}
