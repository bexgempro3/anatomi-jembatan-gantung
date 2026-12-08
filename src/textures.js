import * as THREE from "three";
import { mulberry32 } from "./palette.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, { srgb = true, repeatX = 1, repeatY = 1, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function addFineGrain(ctx, w, h, rng, strength = 10, mono = true) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * 2 * strength;
    if (mono) {
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    } else {
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + (rng() - 0.5) * 2 * strength));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + (rng() - 0.5) * 2 * strength));
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Oxide-vermilion painted structural steel with bolted plate seams,
 * subtle rivet rows, and soft rainwater weathering gradients.
 */
export function createTowerSteelTextures() {
  const W = 512;
  const H = 512;
  const rng = mulberry32(101);

  const mapC = makeCanvas(W, H);
  const mapCtx = mapC.getContext("2d");
  mapCtx.fillStyle = "#c4452b";
  mapCtx.fillRect(0, 0, W, H);

  const roughC = makeCanvas(W, H);
  const roughCtx = roughC.getContext("2d");
  roughCtx.fillStyle = "#7a7a7a"; // ~0.48 roughness
  roughCtx.fillRect(0, 0, W, H);

  const bumpC = makeCanvas(W, H);
  const bumpCtx = bumpC.getContext("2d");
  bumpCtx.fillStyle = "#808080";
  bumpCtx.fillRect(0, 0, W, H);

  // Subtle tonal patches across steel plates
  const cols = 4;
  const rows = 4;
  const pw = W / cols;
  const ph = H / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = Math.round((rng() - 0.5) * 14);
      mapCtx.fillStyle = `rgb(${196 + shade}, ${69 + Math.round(shade * 0.45)}, ${43 + Math.round(shade * 0.3)})`;
      mapCtx.fillRect(c * pw, r * ph, pw, ph);

      // Subtle downward weathering gradient from upper panel seam
      const g = mapCtx.createLinearGradient(0, r * ph, 0, r * ph + ph * 0.45);
      g.addColorStop(0, "rgba(42, 12, 6, 0.22)");
      g.addColorStop(1, "rgba(42, 12, 6, 0)");
      mapCtx.fillStyle = g;
      mapCtx.fillRect(c * pw, r * ph, pw, ph * 0.45);

      // Roughness patch variation
      const rv = 114 + Math.round((rng() - 0.5) * 26);
      roughCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      roughCtx.fillRect(c * pw, r * ph, pw, ph);
    }
  }

  // Plate seams & rivet lines
  mapCtx.strokeStyle = "rgba(55, 16, 8, 0.48)";
  mapCtx.lineWidth = 2;
  bumpCtx.strokeStyle = "#484848";
  bumpCtx.lineWidth = 2;
  roughCtx.strokeStyle = "#b8b8b8";
  roughCtx.lineWidth = 3;

  for (let i = 0; i < rows; i++) {
    const y = i * ph + 1;
    mapCtx.beginPath(); mapCtx.moveTo(0, y); mapCtx.lineTo(W, y); mapCtx.stroke();
    bumpCtx.beginPath(); bumpCtx.moveTo(0, y); bumpCtx.lineTo(W, y); bumpCtx.stroke();
    roughCtx.beginPath(); roughCtx.moveTo(0, y); roughCtx.lineTo(W, y); roughCtx.stroke();

    // Rivet rows along seams
    for (let x = 10; x < W; x += 18) {
      for (const dy of [8, ph - 8]) {
        mapCtx.fillStyle = "rgba(80, 22, 12, 0.45)";
        mapCtx.beginPath(); mapCtx.arc(x, i * ph + dy, 2.2, 0, Math.PI * 2); mapCtx.fill();
        mapCtx.fillStyle = "rgba(255, 165, 130, 0.25)";
        mapCtx.beginPath(); mapCtx.arc(x - 0.7, i * ph + dy - 0.7, 1.1, 0, Math.PI * 2); mapCtx.fill();
        bumpCtx.fillStyle = "#b8b8b8";
        bumpCtx.beginPath(); bumpCtx.arc(x, i * ph + dy, 2.1, 0, Math.PI * 2); bumpCtx.fill();
      }
    }
  }
  for (let j = 0; j < cols; j++) {
    const x = j * pw + 1;
    mapCtx.beginPath(); mapCtx.moveTo(x, 0); mapCtx.lineTo(x, H); mapCtx.stroke();
    bumpCtx.beginPath(); bumpCtx.moveTo(x, 0); bumpCtx.lineTo(x, H); bumpCtx.stroke();
  }

  // Subtle vertical rainwater streaks
  for (let k = 0; k < 28; k++) {
    const sx = rng() * W;
    const sy = rng() * H;
    const sh = 24 + rng() * 90;
    const sg = mapCtx.createLinearGradient(sx, sy, sx, sy + sh);
    sg.addColorStop(0, "rgba(45, 18, 12, 0.14)");
    sg.addColorStop(1, "rgba(45, 18, 12, 0)");
    mapCtx.fillStyle = sg;
    mapCtx.fillRect(sx, sy, 2 + rng() * 3, sh);
  }

  addFineGrain(mapCtx, W, H, rng, 7, true);
  addFineGrain(roughCtx, W, H, rng, 10, true);
  addFineGrain(bumpCtx, W, H, rng, 6, true);

  return {
    map: finalizeTex(mapC, { srgb: true, repeatX: 1, repeatY: 4 }),
    roughnessMap: finalizeTex(roughC, { srgb: false, repeatX: 1, repeatY: 4 }),
    bumpMap: finalizeTex(bumpC, { srgb: false, repeatX: 1, repeatY: 4 }),
  };
}

/**
 * Weathered marine concrete with formwork joints, tie holes, and subtle mineral grain.
 */
export function createConcreteTextures(wetBottom = false) {
  const W = 512;
  const H = 512;
  const rng = mulberry32(wetBottom ? 202 : 201);

  const mapC = makeCanvas(W, H);
  const mapCtx = mapC.getContext("2d");
  mapCtx.fillStyle = "#c9c2b6";
  mapCtx.fillRect(0, 0, W, H);

  const roughC = makeCanvas(W, H);
  const roughCtx = roughC.getContext("2d");
  roughCtx.fillStyle = "#d8d8d8"; // ~0.85 roughness
  roughCtx.fillRect(0, 0, W, H);

  const bumpC = makeCanvas(W, H);
  const bumpCtx = bumpC.getContext("2d");
  bumpCtx.fillStyle = "#808080";
  bumpCtx.fillRect(0, 0, W, H);

  // Soft cloudy aggregate variation
  for (let i = 0; i < 160; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const rad = 14 + rng() * 44;
    const dark = rng() > 0.5;
    mapCtx.fillStyle = dark ? "rgba(110, 104, 94, 0.06)" : "rgba(235, 230, 220, 0.06)";
    mapCtx.beginPath(); mapCtx.arc(x, y, rad, 0, Math.PI * 2); mapCtx.fill();
  }

  // Formwork panel seams & tie holes
  const rows = 6;
  const cols = 4;
  mapCtx.strokeStyle = "rgba(85, 80, 72, 0.28)";
  mapCtx.lineWidth = 1.5;
  bumpCtx.strokeStyle = "#5a5a5a";
  bumpCtx.lineWidth = 1.5;
  for (let r = 1; r < rows; r++) {
    const y = (r * H) / rows;
    mapCtx.beginPath(); mapCtx.moveTo(0, y); mapCtx.lineTo(W, y); mapCtx.stroke();
    bumpCtx.beginPath(); bumpCtx.moveTo(0, y); bumpCtx.lineTo(W, y); bumpCtx.stroke();
  }
  for (let c = 1; c < cols; c++) {
    const x = (c * W) / cols;
    mapCtx.beginPath(); mapCtx.moveTo(x, 0); mapCtx.lineTo(x, H); mapCtx.stroke();
    bumpCtx.beginPath(); bumpCtx.moveTo(x, 0); bumpCtx.lineTo(x, H); bumpCtx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = (c + 0.5) * (W / cols);
      const ty = (r + 0.5) * (H / rows);
      mapCtx.fillStyle = "rgba(74, 70, 64, 0.38)";
      mapCtx.beginPath(); mapCtx.arc(tx, ty, 2.8, 0, Math.PI * 2); mapCtx.fill();
      bumpCtx.fillStyle = "#3f3f3f";
      bumpCtx.beginPath(); bumpCtx.arc(tx, ty, 2.8, 0, Math.PI * 2); bumpCtx.fill();
    }
  }

  if (wetBottom) {
    // Darkened tidal waterline zone at bottom of UV
    const wg = mapCtx.createLinearGradient(0, H * 0.58, 0, H);
    wg.addColorStop(0, "rgba(42, 54, 48, 0)");
    wg.addColorStop(0.55, "rgba(48, 60, 50, 0.42)");
    wg.addColorStop(1, "rgba(32, 42, 38, 0.68)");
    mapCtx.fillStyle = wg;
    mapCtx.fillRect(0, H * 0.58, W, H * 0.42);

    const rg = roughCtx.createLinearGradient(0, H * 0.65, 0, H);
    rg.addColorStop(0, "rgba(110, 110, 110, 0)");
    rg.addColorStop(1, "rgba(95, 95, 95, 0.55)"); // slightly wetter sheen
    roughCtx.fillStyle = rg;
    roughCtx.fillRect(0, H * 0.65, W, H * 0.35);
  }

  addFineGrain(mapCtx, W, H, rng, 11, true);
  addFineGrain(roughCtx, W, H, rng, 14, true);
  addFineGrain(bumpCtx, W, H, rng, 14, true);

  return {
    map: finalizeTex(mapC, { srgb: true, repeatX: 2, repeatY: wetBottom ? 1 : 2 }),
    roughnessMap: finalizeTex(roughC, { srgb: false, repeatX: 2, repeatY: wetBottom ? 1 : 2 }),
    bumpMap: finalizeTex(bumpC, { srgb: false, repeatX: 2, repeatY: wetBottom ? 1 : 2 }),
  };
}

/**
 * Galvanized high-tensile wrapped cable & helical wire textures.
 */
export function createCableTextures() {
  const W = 512;
  const H = 512;
  const rng = mulberry32(303);

  const mapC = makeCanvas(W, H);
  const mapCtx = mapC.getContext("2d");
  mapCtx.fillStyle = "#a3afb9";
  mapCtx.fillRect(0, 0, W, H);

  const bumpC = makeCanvas(W, H);
  const bumpCtx = bumpC.getContext("2d");
  bumpCtx.fillStyle = "#808080";
  bumpCtx.fillRect(0, 0, W, H);

  const roughC = makeCanvas(W, H);
  const roughCtx = roughC.getContext("2d");
  roughCtx.fillStyle = "#5c5c5c";
  roughCtx.fillRect(0, 0, W, H);

  // Fine circumferential wrapping wire grooves
  for (let x = 0; x < W; x += 6) {
    const shade = 152 + Math.round(Math.sin(x * 0.5) * 14);
    mapCtx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 14})`;
    mapCtx.fillRect(x, 0, 4, H);
    mapCtx.fillStyle = "rgba(50, 62, 74, 0.32)";
    mapCtx.fillRect(x + 4, 0, 2, H);

    bumpCtx.fillStyle = "#b8b8b8";
    bumpCtx.fillRect(x, 0, 4, H);
    bumpCtx.fillStyle = "#444444";
    bumpCtx.fillRect(x + 4, 0, 2, H);
  }

  addFineGrain(mapCtx, W, H, rng, 6, true);
  addFineGrain(roughCtx, W, H, rng, 10, true);

  return {
    map: finalizeTex(mapC, { srgb: true, repeatX: 24, repeatY: 2 }),
    roughnessMap: finalizeTex(roughC, { srgb: false, repeatX: 24, repeatY: 2 }),
    bumpMap: finalizeTex(bumpC, { srgb: false, repeatX: 24, repeatY: 2 }),
  };
}

/**
 * 4-lane weathered highway asphalt with crisp lane markings & subtle tire paths.
 */
export function createAsphaltTextures() {
  const W = 512;
  const H = 512;
  const rng = mulberry32(404);

  const mapC = makeCanvas(W, H);
  const mapCtx = mapC.getContext("2d");
  mapCtx.fillStyle = "#343a42";
  mapCtx.fillRect(0, 0, W, H);

  const roughC = makeCanvas(W, H);
  const roughCtx = roughC.getContext("2d");
  roughCtx.fillStyle = "#dadada";
  roughCtx.fillRect(0, 0, W, H);

  // Subtle tire wear tracks along 4 lanes (U = along road X, V = across road Z)
  const laneCenters = [0.16, 0.38, 0.62, 0.84];
  for (const lc of laneCenters) {
    const cy = lc * H;
    const g = mapCtx.createLinearGradient(0, cy - 28, 0, cy + 28);
    g.addColorStop(0, "rgba(22, 26, 30, 0)");
    g.addColorStop(0.5, "rgba(22, 26, 30, 0.24)");
    g.addColorStop(1, "rgba(22, 26, 30, 0)");
    mapCtx.fillStyle = g;
    mapCtx.fillRect(0, cy - 28, W, 56);
  }

  // Crisp edge lines
  mapCtx.fillStyle = "rgba(236, 240, 244, 0.86)";
  mapCtx.fillRect(0, H * 0.04, W, 6);
  mapCtx.fillRect(0, H * 0.96 - 6, W, 6);

  // Double amber center divider
  mapCtx.fillStyle = "rgba(232, 174, 58, 0.92)";
  mapCtx.fillRect(0, H * 0.5 - 7, W, 4.5);
  mapCtx.fillRect(0, H * 0.5 + 2.5, W, 4.5);

  // Dashed lane dividers
  mapCtx.fillStyle = "rgba(232, 238, 244, 0.82)";
  for (let x = 20; x < W; x += 96) {
    mapCtx.fillRect(x, H * 0.27 - 2, 46, 4);
    mapCtx.fillRect(x, H * 0.73 - 2, 46, 4);
  }

  addFineGrain(mapCtx, W, H, rng, 10, true);
  addFineGrain(roughCtx, W, H, rng, 14, true);

  return {
    map: finalizeTex(mapC, { srgb: true, repeatX: 16, repeatY: 1 }),
    roughnessMap: finalizeTex(roughC, { srgb: false, repeatX: 16, repeatY: 1 }),
  };
}

/**
 * Coastal cliff rock & layered geological strata texture.
 */
export function createRockStrataTextures() {
  const W = 512;
  const H = 512;
  const rng = mulberry32(505);

  const mapC = makeCanvas(W, H);
  const mapCtx = mapC.getContext("2d");
  mapCtx.fillStyle = "#6e685e";
  mapCtx.fillRect(0, 0, W, H);

  const bumpC = makeCanvas(W, H);
  const bumpCtx = bumpC.getContext("2d");
  bumpCtx.fillStyle = "#808080";
  bumpCtx.fillRect(0, 0, W, H);

  // Sedimentary horizontal rock strata
  for (let y = 0; y < H; y += 6) {
    const wave = Math.sin(y * 0.08) * 14 + (rng() - 0.5) * 18;
    const baseR = Math.round(108 + wave);
    const baseG = Math.round(102 + wave * 0.92);
    const baseB = Math.round(92 + wave * 0.85);
    mapCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    mapCtx.fillRect(0, y, W, 7);

    const bVal = Math.round(128 + wave * 1.8);
    bumpCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bumpCtx.fillRect(0, y, W, 7);
  }

  // Natural vertical fracture shadows
  for (let i = 0; i < 40; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const len = 30 + rng() * 110;
    mapCtx.strokeStyle = "rgba(35, 32, 28, 0.25)";
    mapCtx.lineWidth = 1 + rng() * 2;
    mapCtx.beginPath();
    mapCtx.moveTo(x, y);
    mapCtx.lineTo(x + (rng() - 0.5) * 16, y + len);
    mapCtx.stroke();
  }

  addFineGrain(mapCtx, W, H, rng, 14, true);
  addFineGrain(bumpCtx, W, H, rng, 18, true);

  return {
    map: finalizeTex(mapC, { srgb: true, repeatX: 3, repeatY: 2 }),
    bumpMap: finalizeTex(bumpC, { srgb: false, repeatX: 3, repeatY: 2 }),
  };
}

/**
 * Soft dark contact shadow decal texture (zero SSAO noise).
 */
export function createContactShadowTexture() {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.48);
  g.addColorStop(0, "rgba(8, 16, 24, 0.58)");
  g.addColorStop(0.6, "rgba(8, 16, 24, 0.24)");
  g.addColorStop(1, "rgba(8, 16, 24, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureSuite() {
  return {
    towerSteel: createTowerSteelTextures(),
    concrete: createConcreteTextures(false),
    concreteWet: createConcreteTextures(true),
    cable: createCableTextures(),
    asphalt: createAsphaltTextures(),
    rock: createRockStrataTextures(),
    contactShadow: createContactShadowTexture(),
  };
}
