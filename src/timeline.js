import { clamp, easeInOutCubic, easeOutCubic, lerp, smoothstep } from "./palette.js";

export const LEAD_IN = 0.35;
export const DUR = 81.0;

// Shared parametric bridge & terrain constants (1 unit = 1 meter)
export const GEO = {
  WATER_Y: 0,
  SEABED_Y: -22,
  BEDROCK_Y: -36,
  DECK_Y: 30,
  DECK_W: 14.0,
  DECK_H: 3.2,
  TOWER_X: 105,
  TOWER_TOP_Y: 108,
  SADDLE_Y: 107.2,
  CABLE_MID_Y: 35.0,
  CABLE_Z: 7.6,
  ANCHOR_X: 195,
  ANCHOR_BASE_Y: 8.0,
  ANCHOR_TERRACE_Y: 8.5,
  SPLAY_X: 197.5,
  SPLAY_Y: 20.5,
  SUSPENDER_STEP: 10,
  MAIN_SPAN_HALF: 105,
  BRIDGE_HALF_LEN: 198,
};

// Exact shot boundaries locked 1:1 to audio/subtitles.vtt
export const SHOTS = [
  { id: "S1", start: 0.0, end: 5.35, label: "Hero Bay Opening" },
  { id: "S2", start: 5.35, end: 12.4, label: "Span Paradox & Sag" },
  { id: "S3", start: 12.4, end: 16.4, label: "Truck Load & Deck Deflect" },
  { id: "S4", start: 16.4, end: 23.8, label: "Vertical Suspenders Tension" },
  { id: "S5", start: 23.8, end: 32.2, label: "Macro Cable Peel-Away" },
  { id: "S6", start: 32.2, end: 38.2, label: "Parabolic Elevation" },
  { id: "S7", start: 38.2, end: 42.8, label: "Tower Saddle Redirect" },
  { id: "S8", start: 42.8, end: 50.2, label: "Compression & Underwater Caisson" },
  { id: "S9", start: 50.2, end: 62.1, label: "Cliffside Anchorage Cutaway" },
  { id: "S10", start: 62.1, end: 69.35, label: "Storm Wind Blunt Vortex" },
  { id: "S11", start: 69.35, end: 75.2, label: "Aerodynamic Airfoil Solution" },
  { id: "S12", start: 75.2, end: DUR, label: "Twilight Equilibrium Finale" },
];

/**
 * Shared parametric terrain surface height groundY(x, z).
 * Ensures anchorage blocks, headland rocks, and coastal trees sit accurately with zero floating.
 */
export function groundY(x, z) {
  const ax = Math.abs(x);
  const az = Math.abs(z);

  // Subtle organic undulation
  const ripple =
    Math.sin(x * 0.037 + z * 0.029) * 1.4 +
    Math.cos(x * 0.019 - z * 0.043) * 1.1;

  if (ax < 142) {
    return GEO.SEABED_Y + ripple * 0.65;
  }

  // Smooth rise from seabed (-22) across waterline (0 around |x|=165) up to rocky headland
  const shoreT = smoothstep(142, 188, ax);
  const baseCliff = lerp(GEO.SEABED_Y, 18.0, shoreT);

  // Sculpt scenic headland shoulders flanking the bridge approach (|z| > 22)
  const shoulderT = smoothstep(18, 55, az) * smoothstep(155, 200, ax);
  const rearSlope = smoothstep(225, 310, ax) * 24.0;
  let y = baseCliff + shoulderT * (22.0 + Math.sin(z * 0.045) * 4.5) + rearSlope + ripple * (0.8 + shoulderT);

  // Flatten engineered terrace directly under anchorage footprint (|x| in [190..234], |z| < 18)
  const flatX = smoothstep(184, 193, ax) * (1 - smoothstep(230, 244, ax));
  const flatZ = 1 - smoothstep(13, 21, az);
  const terraceBlend = flatX * flatZ;
  y = lerp(y, GEO.ANCHOR_TERRACE_Y, terraceBlend);

  // Carve clean coastal sightline cove in front of West Anchorage (+Z side) so S9 camera never clips cliff!
  if (x < -150 && z > 10) {
    const coveX = smoothstep(-152, -168, x) * (1 - smoothstep(-212, -234, x));
    const coveZ = smoothstep(10, 16, z) * (1 - smoothstep(46, 68, z));
    y = lerp(y, 6.5, coveX * coveZ);
  }

  // Roadway approach cut behind anchorage (|x| > 226, |z| < 11) cleanly meets DECK_Y
  const roadCutX = smoothstep(224, 238, ax);
  const roadCutZ = 1 - smoothstep(9, 16, az);
  y = lerp(y, GEO.DECK_Y - 1.2, roadCutX * roadCutZ);

  return y;
}

/**
 * Undeformed parabolic main cable height at world X.
 */
export function cableBaseY(x) {
  const ax = Math.abs(x);
  if (ax <= GEO.TOWER_X) {
    const u = x / GEO.TOWER_X;
    return GEO.CABLE_MID_Y + (GEO.SADDLE_Y - GEO.CABLE_MID_Y) * u * u;
  }
  // Side span curves smoothly from tower saddle (105, 107.2) to splay saddle (197.5, 20.5)
  const sideSpan = GEO.SPLAY_X - GEO.TOWER_X;
  const u = clamp((ax - GEO.TOWER_X) / sideSpan, 0, 1);
  // Parabolic sag on side span matching cable tension continuity
  const lin = lerp(GEO.SADDLE_Y, GEO.SPLAY_Y, u);
  const sag = 11.5 * u * (1 - u);
  return lin - sag;
}

/**
 * Deterministic lead truck world X position along the bridge deck.
 */
export function leadTruckX(t) {
  // Smooth continuous cruise from West approach across mid-span to East span
  // Carefully paced so lead truck hits mid-span during S2 (t~8..12) and passes right by camera in S3 (t~13..16)
  if (t < 12.4) {
    return lerp(-88, -6, t / 12.4);
  }
  return -6 + (t - 12.4) * 5.2;
}

/**
 * Live elastic vertical deflection of the road deck at world x and time t (always <= 0).
 * Subtle under normal crossing; clearly emphasized during Act 1-2 load-deflection explanation.
 */
export function deckSagAt(x, t) {
  const ax = Math.abs(x);
  if (ax >= GEO.TOWER_X) return 0;
  const spanShape = Math.cos((x / GEO.TOWER_X) * Math.PI * 0.5);
  const mode1 = spanShape * spanShape;

  // Educational emphasis wave when explaining "dek baja melendut tipis ke bawah"
  const s2Pulse = smoothstep(5.5, 9.2, t) * (1 - smoothstep(11.8, 12.4, t)) * 1.15;
  const s3Pulse = smoothstep(12.6, 14.9, t) * (1 - smoothstep(19.5, 23.0, t)) * 1.55;
  const baseLoad = 0.28 + Math.sin(t * 2.4) * 0.05;

  // Local dent right underneath the lead heavy truck
  const tx = leadTruckX(t);
  const distTruck = x - tx;
  const localWeight = Math.exp(-(distTruck * distTruck) / (2 * 22 * 22)) * (0.22 + s3Pulse * 0.55);

  const total = (baseLoad + s2Pulse + s3Pulse * 0.45) * mode1 + localWeight * spanShape;
  return -total;
}

export function deckYAt(x, t) {
  return GEO.DECK_Y + deckSagAt(x, t);
}

export function deckSlopeAt(x, t) {
  const dx = 1.0;
  return (deckYAt(x + dx, t) - deckYAt(x - dx, t)) / (2 * dx);
}

/**
 * Live cable Y at world X, mathematically coupled to deck sag so suspenders stay 100% taut & attached.
 */
export function cableYAt(x, t) {
  return cableBaseY(x) + deckSagAt(x, t) * 0.72;
}

/**
 * Deck torsional twist (radians) at world X and time t during Act 6 crosswind test.
 */
export function deckTwistAt(x, t) {
  const ax = Math.abs(x);
  if (ax >= GEO.TOWER_X) return 0;
  const spanEnv = Math.cos((x / GEO.TOWER_X) * Math.PI * 0.5);

  // Builds violently during S10 (63..69.0s) on blunt deck, damps swiftly after 69.5s airfoil morph!
  const grow = smoothstep(63.2, 66.2, t);
  const damp = 1 - smoothstep(69.5, 72.2, t);
  const amp = grow * damp * 0.24; // ~13.7 deg peak dramatic flutter on blunt deck
  const osc = Math.sin((t - 63.0) * 5.2) + 0.22 * Math.sin((t - 63.0) * 10.4);
  return amp * osc * spanEnv;
}

/**
 * Returns deterministic vehicle poses along all 4 roadway lanes.
 */
export function getVehicleStates(t) {
  const wrap = (pos, minX, maxX) => {
    const span = maxX - minX;
    return ((((pos - minX) % span) + span) % span) + minX;
  };

  // Hero convoy of 3 heavy semi-trucks moving West -> East (lane z = +2.6 and +4.6)
  const tx0 = leadTruckX(t);
  const trucks = [
    { id: "truck0", x: wrap(tx0, -210, 210), z: 2.55, dir: 1, color: 0xe6e9ec, cab: 0xd14b34 },
    { id: "truck1", x: wrap(tx0 - 34, -210, 210), z: 4.75, dir: 1, color: 0x3b627e, cab: 0x2c4a61 },
    { id: "truck2", x: wrap(tx0 - 72, -210, 210), z: 2.55, dir: 1, color: 0xd9a13b, cab: 0xb88022 },
  ];

  // Background passenger cars in both directions
  const cars = [
    { x: wrap(-140 + t * 11.5, -210, 210), z: 4.85, dir: 1, color: 0xd9e1e8 },
    { x: wrap(-20 + t * 12.2, -210, 210), z: 4.85, dir: 1, color: 0x3a5a75 },
    { x: wrap(80 + t * 10.8, -210, 210), z: 2.55, dir: 1, color: 0xc24c38 },
    { x: wrap(155 - t * 12.6, -210, 210), z: -2.55, dir: -1, color: 0xe2e6ea },
    { x: wrap(45 - t * 11.2, -210, 210), z: -4.85, dir: -1, color: 0x4b5c6b },
    { x: wrap(-65 - t * 13.0, -210, 210), z: -2.55, dir: -1, color: 0xd49a3a },
    { x: wrap(-160 - t * 10.4, -210, 210), z: -4.85, dir: -1, color: 0x2b4559 },
    { x: wrap(110 - t * 11.8, -210, 210), z: -4.85, dir: -1, color: 0xcfd6dd },
  ];

  return { trucks, cars };
}

/**
 * Full deterministic animation state for any timestamp t in [0, DUR].
 */
export function getWorldState(tRaw) {
  const t = clamp(tRaw, 0, DUR);
  let shot = SHOTS[SHOTS.length - 1];
  for (const s of SHOTS) {
    if (t >= s.start && t < s.end) {
      shot = s;
      break;
    }
  }
  const shotU = clamp((t - shot.start) / Math.max(1e-4, shot.end - shot.start), 0, 1);

  // Atmosphere & lighting progression u across the 6 moods (0..1)
  let moodU = 0;
  if (t < 12.4) moodU = lerp(0.0, 0.16, t / 12.4);
  else if (t < 38.2) moodU = lerp(0.16, 0.34, (t - 12.4) / (38.2 - 12.4));
  else if (t < 50.2) moodU = lerp(0.34, 0.58, (t - 38.2) / (50.2 - 38.2));
  else if (t < 62.1) moodU = lerp(0.58, 0.74, (t - 50.2) / (62.1 - 50.2));
  else if (t < 71.0) moodU = lerp(0.74, 0.86, (t - 62.1) / (71.0 - 62.1));
  else moodU = lerp(0.86, 1.0, (t - 71.0) / (DUR - 71.0));

  // Force visualization intensities
  const tensionSuspender =
    smoothstep(16.3, 17.6, t) * (1 - smoothstep(23.6, 24.4, t)) +
    smoothstep(75.5, 76.6, t) * (1 - smoothstep(79.4, 80.5, t)) * 0.85;

  const tensionMain =
    smoothstep(23.5, 25.0, t) * (1 - smoothstep(42.5, 43.8, t)) +
    smoothstep(50.5, 52.0, t) * (1 - smoothstep(61.6, 62.3, t)) * 0.92 +
    smoothstep(75.5, 76.6, t) * (1 - smoothstep(79.4, 80.5, t)) * 0.9;

  const compressionTower =
    smoothstep(39.4, 40.6, t) * (1 - smoothstep(50.0, 50.8, t)) +
    smoothstep(75.8, 76.9, t) * (1 - smoothstep(79.4, 80.5, t)) * 0.92;

  const compressionCaisson =
    smoothstep(43.8, 45.2, t) * (1 - smoothstep(50.0, 50.5, t));

  // Cutaway & mechanical reveal animations
  const cablePeel = easeInOutCubic(smoothstep(27.2, 29.0, t)) * (1 - smoothstep(32.0, 32.5, t));
  const waterCutaway = smoothstep(44.2, 45.2, t) * (1 - smoothstep(50.1, 50.5, t));
  const anchorageSlice = easeInOutCubic(smoothstep(51.4, 53.3, t)) * (1 - smoothstep(61.9, 62.3, t));
  const anchorForces = smoothstep(53.4, 54.8, t) * (1 - smoothstep(61.6, 62.1, t));

  // Act 6 crosswind test: blunt rectangular wall (S10) -> aerodynamic airfoil (S11)
  const windDemoActive = smoothstep(62.2, 63.0, t) * (1 - smoothstep(74.9, 75.5, t));
  const bluntFactor = smoothstep(62.4, 63.1, t) * (1 - smoothstep(69.3, 70.4, t));
  const laminarFactor = smoothstep(69.6, 71.0, t) * (1 - smoothstep(74.8, 75.4, t));
  const windIntensity =
    smoothstep(62.1, 64.2, t) * (1 - smoothstep(74.6, 77.2, t));

  // Cargo ship glides right under West span during S1..S2 and sails out into bay by S12
  const shipZ = lerp(-24, 118, t / DUR);

  return {
    t,
    shot,
    shotId: shot.id,
    shotU,
    moodU,
    tensionSuspender: clamp(tensionSuspender),
    tensionMain: clamp(tensionMain),
    compressionTower: clamp(compressionTower),
    compressionCaisson: clamp(compressionCaisson),
    cablePeel: clamp(cablePeel),
    waterCutaway: clamp(waterCutaway),
    anchorageSlice: clamp(anchorageSlice),
    anchorForces: clamp(anchorForces),
    windDemoActive: clamp(windDemoActive),
    bluntFactor: clamp(bluntFactor),
    laminarFactor: clamp(laminarFactor),
    windIntensity: clamp(windIntensity),
    shipZ,
    leadTruckX: leadTruckX(t),
    vehicles: getVehicleStates(t),
    fadeIn: easeOutCubic(smoothstep(0.0, 0.45, t)),
    fadeOut: 1.0, // Keep final frame bright & living (zero black fade at end)
  };
}

/**
 * Callout definitions shared by src/overlay.js and buildEvents() so audio ticks
 * land frame-accurately on every callout entrance.
 */
export const CALLOUTS = [
  {
    id: "span",
    start: 6.0,
    end: 10.6,
    title: "BENTANG UTAMA 210 m",
    sub: "Tanpa pilar di tengah laut",
    anchor: [0, 31.2, 7.6],
    boxNorm: [0.52, 0.25],
    accent: "#F8FAFC",
  },
  {
    id: "suspender",
    start: 16.7,
    end: 22.8,
    title: "KABEL PENGGANTUNG",
    sub: "Gaya tarik vertikal ke atas",
    anchor: [-55, 43.0, 7.6],
    boxNorm: [0.46, 0.22],
    accent: "#22D3EE",
  },
  {
    id: "strands",
    start: 28.1,
    end: 31.9,
    title: "RIBUAN KAWAT BAJA",
    sub: "Tersusun sejajar berdaya tarik tinggi",
    anchor: [-22, cableBaseY(-22) + 0.5, 7.6],
    boxNorm: [0.46, 0.22],
    accent: "#22D3EE",
  },
  {
    id: "parabola",
    start: 33.1,
    end: 37.6,
    title: "KURVA PARABOLA",
    sub: "Membagi beban jalan secara merata",
    anchor: [-20, cableBaseY(-20), 7.6],
    boxNorm: [0.46, 0.21],
    accent: "#22D3EE",
  },
  {
    id: "saddle",
    start: 39.2,
    end: 42.6,
    title: "SADDLE MENARA",
    sub: "Membelokkan tarik -> gaya tekan",
    anchor: [-105, 108.2, 7.6],
    boxNorm: [0.52, 0.22],
    accent: "#FF9F1C",
  },
  {
    id: "caisson",
    start: 45.6,
    end: 49.8,
    title: "FONDASI CAISSON",
    sub: "Bertumpu di batuan dasar",
    anchor: [-105, -24, 7.5],
    boxNorm: [0.46, 0.62],
    accent: "#FF9F1C",
  },
  {
    id: "anchorage",
    start: 53.0,
    end: 61.2,
    title: "BLOK BETON JANGKAR",
    sub: "Menahan tarikan horizontal kabel",
    anchor: [-204, 17.5, 7.6],
    boxNorm: [0.48, 0.2],
    accent: "#FF9F1C",
  },
  {
    id: "vortex",
    start: 65.2,
    end: 68.8,
    title: "DEK TUMPUL — PUSARAN",
    sub: "Vortex bergantian memuntir dek",
    anchor: [0, 31.0, 7.5],
    boxNorm: [0.5, 0.24],
    accent: "#FF9F1C",
  },
  {
    id: "airfoil",
    start: 70.3,
    end: 74.8,
    title: "DEK AERODINAMIS",
    sub: "Profil sayap membelah angin mulus",
    anchor: [0, 30.8, 7.5],
    boxNorm: [0.5, 0.24],
    accent: "#22D3EE",
  },
];

/**
 * Physics-driven timeline sound events exported to window.EV -> audio/events.json.
 */
export function buildEvents() {
  const ev = [
    // Scene-locked ambience beds with smooth 0.35s crossfades
    { t: 0.0, d: 12.75, type: "amb_morning_bay", v: 1.0 },
    { t: 12.15, d: 33.4, type: "amb_day_span", v: 1.0 },
    { t: 45.1, d: 5.5, type: "amb_underwater", v: 1.0 },
    { t: 50.1, d: 12.4, type: "amb_day_span", v: 0.92 },
    // Storm wind cuts sharply at 68.85s for deliberate 0.65s pre-solution breathing drop!
    { t: 62.0, d: 6.85, type: "amb_storm_wind", v: 1.0 },
    { t: 69.5, d: 5.9, type: "amb_storm_wind", v: 0.55 },
    { t: 74.9, d: 6.1, type: "amb_twilight_calm", v: 1.0 },

    // Act 1: Harbor ship & traffic entry
    { t: 1.4, d: 2.6, type: "ship_horn", v: 0.72, pan: -0.25 },
    { t: 5.4, d: 4.5, type: "traffic_enter", v: 0.78, pan: -0.15 },
    { t: 8.6, d: 2.2, type: "deck_load_sag", v: 0.7, pan: 0.0 },

    // Act 2: Truck pass & suspender tension pull
    { t: 12.8, d: 3.4, type: "truck_pass", v: 0.88, pan: 0.0 },
    { t: 14.3, d: 2.0, type: "deck_load_sag", v: 0.82, pan: 0.0 },
    { t: 16.8, d: 2.4, type: "tension_suspender", v: 0.85, pan: -0.2 },
    { t: 18.4, d: 2.2, type: "tension_suspender", v: 0.8, pan: 0.18 },
    { t: 20.1, d: 2.0, type: "tension_suspender", v: 0.9, pan: 0.0 },

    // Act 3: Macro cable peel & parabolic sweep
    { t: 24.1, d: 2.8, type: "tension_main", v: 0.78, pan: -0.1 },
    { t: 27.3, d: 1.9, type: "cutaway_peel", v: 0.9, pan: 0.0 },
    { t: 29.2, d: 2.8, type: "tension_main", v: 0.85, pan: 0.15 },
    { t: 32.5, d: 4.2, type: "parabola_sweep", v: 0.82, pan: 0.0 },

    // Act 4: Tower saddle redirect & underwater caisson plunge
    { t: 38.6, d: 3.2, type: "saddle_redirect", v: 0.88, pan: -0.1 },
    { t: 42.6, d: 3.5, type: "compression_tower", v: 0.92, pan: 0.0 },
    { t: 45.2, d: 1.8, type: "water_submerge", v: 0.9, pan: 0.0 },
    { t: 47.0, d: 2.6, type: "caisson_settle", v: 0.95, pan: 0.0 },

    // Act 5: Cliffside anchorage cutaway & horizontal equilibrium
    { t: 51.4, d: 2.1, type: "cutaway_slice", v: 0.92, pan: -0.1 },
    { t: 54.0, d: 3.2, type: "anchor_lock", v: 0.88, pan: 0.05 },
    { t: 57.5, d: 3.4, type: "tension_main", v: 0.72, pan: 0.2 },

    // Act 6: Stormy crosswind vortex -> 0.65s drop -> aerodynamic airfoil -> twilight harmony
    { t: 62.3, d: 3.2, type: "wind_gust_heavy", v: 0.95, pan: -0.2 },
    { t: 65.1, d: 3.6, type: "vortex_flutter", v: 0.96, pan: 0.15 },
    { t: 69.5, d: 1.5, type: "airfoil_morph", v: 0.92, pan: 0.0 },
    { t: 71.1, d: 3.6, type: "laminar_whoosh", v: 0.86, pan: 0.1 },
    { t: 75.5, d: 4.5, type: "equilibrium_chord", v: 0.8, pan: 0.0 },
    { t: 78.2, d: 2.4, type: "ship_horn_far", v: 0.45, pan: 0.35 },
  ];

  for (const c of CALLOUTS) {
    ev.push({
      t: Number(c.start.toFixed(2)),
      type: "callout_tick",
      v: 0.62,
      pan: Number(((c.boxNorm[0] - 0.5) * 0.7).toFixed(2)),
    });
  }

  ev.sort((a, b) => a.t - b.t);
  return ev;
}
