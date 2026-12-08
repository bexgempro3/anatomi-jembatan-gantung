import * as THREE from "three";
import { mulberry32, PALETTE } from "./palette.js";
import { GEO, groundY } from "./timeline.js";

const SKY_VERT = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec3 uSunDir;
uniform vec3 uCloudLight;
uniform vec3 uCloudDark;
uniform float uCloudCover;
uniform float uTime;
varying vec3 vWorldPos;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.04 + vec2(17.1, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldPos);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.52));

  // Sun disc & Mie atmospheric scattering glow
  float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSunGlow * (pow(sunDot, 10.0) * 0.38 + pow(sunDot, 220.0) * 1.15);

  // Layered procedural cumulus / storm cloud deck (only above horizon)
  if (dir.y > 0.015) {
    vec2 uv = dir.xz / (dir.y + 0.19) * 1.35;
    uv += vec2(uTime * 0.016, uTime * 0.006);
    float n1 = fbm(uv);
    float n2 = fbm(uv * 2.15 - vec2(uTime * 0.011, 0.0));
    float density = n1 * 0.68 + n2 * 0.32;
    float thresh = mix(0.62, 0.32, clamp(uCloudCover, 0.0, 1.0));
    float mask = smoothstep(thresh, thresh + 0.24, density) * smoothstep(0.015, 0.14, dir.y);

    // Directional cloud self-shading toward sun
    float lit = clamp(0.45 + 0.55 * n2 + pow(sunDot, 3.0) * 0.35, 0.0, 1.0);
    vec3 cloudCol = mix(uCloudDark, uCloudLight, lit);
    col = mix(col, cloudCol, mask * 0.88);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

const WATER_VERT = /* glsl */ `
uniform float uTime;
uniform float uChop;
varying vec3 vWorldPos;
varying float vWaveH;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  // Multi-angled non-orthogonal swells (zero grid zebra stripes)
  float w1 = sin(wp.x * 0.032 + wp.z * 0.047 + uTime * 1.15);
  float w2 = sin(-wp.x * 0.061 + wp.z * 0.039 + uTime * 1.65) * 0.55;
  float w3 = sin(wp.x * 0.095 + wp.z * 0.082 - uTime * 2.05) * 0.28;
  float h = (w1 + w2 + w3) * 0.34 * uChop;
  wp.y += h;
  vWaveH = h;
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAG = /* glsl */ `
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uChop;
uniform float uCutaway;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec3 vWorldPos;
varying float vWaveH;

void main() {
  // Clean aquarium cross-section window in front of West Tower during Act 4 underwater cutaway
  if (uCutaway > 0.05 && vWorldPos.z > 11.1 && vWorldPos.x > -142.0 && vWorldPos.x < -68.0) {
    discard;
  }

  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  vec2 p = vWorldPos.xz;

  // 6 non-orthogonal fine maritime wave ripples (crisp realistic coastal water, zero stripe bands)
  float gx = 0.0;
  float gz = 0.0;
  float a1 = dot(p, vec2(0.11, 0.07)) + uTime * 1.3;
  float a2 = dot(p, vec2(-0.09, 0.16)) + uTime * 1.7;
  float a3 = dot(p, vec2(0.27, -0.19)) - uTime * 2.1;
  float a4 = dot(p, vec2(0.41, 0.33)) + uTime * 2.6;
  float a5 = dot(p, vec2(-0.68, 0.52)) - uTime * 3.2;
  float a6 = dot(p, vec2(1.05, -0.84)) + uTime * 3.9;

  gx += cos(a1) * 0.075 - cos(a2) * 0.065 + cos(a3) * 0.055 + cos(a4) * 0.042 - cos(a5) * 0.028 + cos(a6) * 0.02;
  gz += cos(a1) * 0.048 + cos(a2) * 0.092 - cos(a3) * 0.044 + cos(a4) * 0.036 + cos(a5) * 0.024 - cos(a6) * 0.018;

  vec3 N = normalize(vec3(gx * (0.85 + 0.55 * uChop), 1.0, gz * (0.85 + 0.55 * uChop)));

  float fresnel = pow(1.0 - max(dot(viewDir, N), 0.0), 4.0);
  float shoreDist = smoothstep(138.0, 174.0, abs(vWorldPos.x));
  vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(0.24 + shoreDist * 0.54 + vWaveH * 0.18, 0.0, 1.0));

  // Reflect cool coastal sky zenith blended softly with horizon so water stays authentic marine blue-teal
  vec3 reflSky = mix(uSkyZenith * 1.05, uSkyHorizon * 0.85, 0.38);
  vec3 col = mix(baseCol, reflSky, clamp(fresnel * 0.62, 0.04, 0.62));

  // Crisp sun / twilight glitter path across wave facets
  vec3 H = normalize(normalize(uSunDir) + viewDir);
  float specTight = pow(max(dot(N, H), 0.0), 180.0) * 1.65;
  float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.18;
  col += uSunColor * (specTight + specBroad);

  // Subtle storm whitecaps & coastal shoreline surf
  float whitecap = smoothstep(0.32, 0.66, vWaveH * 1.15 + uChop * 0.2) * smoothstep(0.68, 1.2, uChop);
  float shoreFoam = smoothstep(159.0, 167.0, abs(vWorldPos.x)) * (0.45 + 0.45 * sin(vWorldPos.z * 0.42 + uTime * 2.5));
  col = mix(col, vec3(0.84, 0.91, 0.96), clamp(whitecap * 0.52 + shoreFoam * 0.48, 0.0, 0.72));

  // Exponential distance fog matching scene FogExp2
  float dist = length(cameraPosition - vWorldPos);
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
  col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

  gl_FragColor = vec4(col, 0.97);
}
`;

function buildHeadland(side, tex) {
  const segX = 56;
  const segZ = 56;
  const xMin = side < 0 ? -360 : 135;
  const xMax = side < 0 ? -135 : 360;
  const zMin = -260;
  const zMax = 260;

  const geo = new THREE.PlaneGeometry(xMax - xMin, zMax - zMin, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((xMin + xMax) * 0.5, 0, (zMin + zMax) * 0.5);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cRock = new THREE.Color(PALETTE.cliffRock);
  const cGrass = new THREE.Color(PALETTE.cliffGrass);
  const cWet = new THREE.Color(0x3a3a36);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundY(x, z);
    pos.setY(i, y);

    if (y < 2.2) {
      tmp.copy(cWet).lerp(cRock, Math.max(0, (y + 6) / 8.2));
    } else if (y > 21.0 && Math.abs(z) > 15) {
      tmp.copy(cRock).lerp(cGrass, Math.min(1, (y - 21.0) / 14.0) * 0.85);
    } else {
      tmp.copy(cRock);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: tex.rock.map,
    bumpMap: tex.rock.bumpMap,
    bumpScale: 0.7,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function buildDistantHorizonMountains() {
  const group = new THREE.Group();

  // Genuine 3D sculpted distant coastal mountain ranges (soft atmospheric ridges, never flat cardboard!)
  const ranges = [
    { z: -470, width: 1150, depth: 190, maxH: 78, colorLow: 0x3b5368, colorHigh: 0x5c758c, seed: 1.2 },
    { z: -340, width: 920, depth: 140, maxH: 44, colorLow: 0x32495c, colorHigh: 0x4c6579, seed: 3.7 },
    { z: 510, width: 1100, depth: 170, maxH: 64, colorLow: 0x395166, colorHigh: 0x587188, seed: 6.1 },
  ];

  const cLow = new THREE.Color();
  const cHigh = new THREE.Color();
  const cTmp = new THREE.Color();

  for (const r of ranges) {
    const geo = new THREE.PlaneGeometry(r.width, r.depth, 72, 16);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    cLow.setHex(r.colorLow);
    cHigh.setHex(r.colorHigh);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ux = x / (r.width * 0.5); // -1..1
      const uz = z / (r.depth * 0.5); // -1..1
      const envX = Math.max(0, Math.cos(ux * Math.PI * 0.5));
      const envZ = Math.max(0, Math.cos(uz * Math.PI * 0.5));
      const ridge =
        Math.sin(x * 0.011 + r.seed) * 0.35 +
        Math.cos(x * 0.023 - z * 0.018 + r.seed * 1.9) * 0.25 +
        Math.sin(x * 0.049 + z * 0.032) * 0.12 +
        0.55;
      const y = -4.0 + Math.max(0, ridge) * r.maxH * Math.pow(envX, 0.7) * Math.pow(envZ, 0.9);
      pos.setY(i, y);

      cTmp.copy(cLow).lerp(cHigh, Math.min(1, Math.max(0, y / r.maxH)));
      cols[i * 3] = cTmp.r;
      cols[i * 3 + 1] = cTmp.g;
      cols[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, r.z);
    group.add(mesh);
  }
  return group;
}

function buildCoastalTrees() {
  const rng = mulberry32(808);
  const placements = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 65; i++) {
      const x = side * (174 + rng() * 145);
      const z = (rng() > 0.5 ? 1 : -1) * (24 + rng() * 135);
      const y = groundY(x, z);
      if (y < 14) continue;
      // Avoid anchorage terrace & approach roadway
      if (Math.abs(z) < 23 && Math.abs(x) < 245) continue;
      placements.push({ x, y, z, s: 0.85 + rng() * 0.85, ry: rng() * Math.PI * 2 });
    }
  }

  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 3.0, 6);
  trunkGeo.translate(0, 1.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.92 });

  const crownGeo = new THREE.ConeGeometry(2.4, 7.6, 7);
  crownGeo.translate(0, 5.4, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2f4d36, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, placements.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, placements.length);
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  placements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y - 0.3, p.z);
    dummy.rotation.set(0, p.ry, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    crowns.setMatrixAt(idx, dummy.matrix);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  group.add(trunks, crowns);
  return { group, crowns, placements };
}

function buildCargoShip() {
  const ship = new THREE.Group();

  // Sculpted lower red anti-fouling hull + dark navy upper hull
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-5.8, -28);
  hullShape.lineTo(5.8, -28);
  hullShape.lineTo(6.0, 18);
  hullShape.quadraticCurveTo(5.5, 30, 0, 35);
  hullShape.quadraticCurveTo(-5.5, 30, -6.0, 18);
  hullShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 2.2, bevelEnabled: false });
  lowerGeo.rotateX(Math.PI / 2);
  lowerGeo.translate(0, 1.2, 0);
  const lowerHull = new THREE.Mesh(
    lowerGeo,
    new THREE.MeshStandardMaterial({ color: 0x8f2d25, roughness: 0.65, metalness: 0.15 })
  );

  const upperGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2 });
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.translate(0, 4.6, 0);
  const upperHull = new THREE.Mesh(
    upperGeo,
    new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.55, metalness: 0.25 })
  );
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;

  // Rear bridge superstructure
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe6ebef, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x162938, roughness: 0.18, metalness: 0.6 });
  const superBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 7.2, 10.5), whiteMat);
  superBase.position.set(0, 8.2, -19.5);
  superBase.castShadow = true;

  const bridgeWing = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.2, 3.6), whiteMat);
  bridgeWing.position.set(0, 12.6, -17.8);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.0, 3.72), glassMat);
  bridgeGlass.position.set(0, 12.7, -17.8);

  const funnel = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 4.4, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xc4452b, roughness: 0.5 })
  );
  funnel.position.set(0, 14.0, -22.2);

  // Stacked shipping containers via InstancedMesh
  const boxGeo = new THREE.BoxGeometry(2.5, 2.4, 7.6);
  const boxMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.22 });
  const palette = [0xc4452b, 0x2c6482, 0xd49b38, 0x3b6e52, 0xb85c38, 0x4b5c6e];
  const rows = 4;
  const cols = 4;
  const stacks = 2;
  const count = rows * cols * stacks;
  const containers = new THREE.InstancedMesh(boxGeo, boxMat, count);
  containers.castShadow = true;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const rng = mulberry32(909);
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (let s = 0; s < stacks; s++) {
        dummy.position.set((c - 1.5) * 2.68, 5.8 + s * 2.48, -9.0 + r * 8.1);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        containers.setMatrixAt(idx, dummy.matrix);
        cTmp.setHex(palette[Math.floor(rng() * palette.length)]);
        containers.setColorAt(idx, cTmp);
        idx++;
      }
    }
  }
  containers.instanceMatrix.needsUpdate = true;
  containers.instanceColor.needsUpdate = true;

  // Crisp glowing foam V-wake trailing on water surface
  const wakeGeo = new THREE.PlaneGeometry(18, 48);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float y = vUv.y; // 1 near stern, 0 far behind
        float vEdge = smoothstep(0.18, 0.0, abs(x - (1.0 - y) * 0.85));
        float centerFoam = smoothstep(0.35, 0.0, x) * y * 0.55;
        float ripple = 0.65 + 0.35 * sin(y * 28.0 - uTime * 5.0);
        float alpha = (vEdge * 0.65 + centerFoam) * smoothstep(0.0, 0.35, y) * smoothstep(1.0, 0.86, y) * ripple;
        gl_FragColor = vec4(0.88, 0.95, 0.98, alpha * 0.68);
      }
    `,
  });
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.position.set(0, 0.35, -51);

  ship.add(lowerHull, upperHull, superBase, bridgeWing, bridgeGlass, funnel, containers, wake);
  return { ship, wakeMat };
}

function buildUnderwaterCutaway(tex) {
  const group = new THREE.Group();
  group.visible = false;

  // Architectural cross-section diorama centered on West Tower caisson (x = -105)
  // Front half of water & sediment is cleanly sliced away at z = +2.2 so the entire
  // concrete caisson stands proud and visibly seats onto the dark bedrock shelf at y = -36!
  const cx = -GEO.TOWER_X;
  const W = 82;
  const backD = 34;
  const zBackCenter = 2.2 - backD * 0.5;

  // Deep translucent marine water volume behind & flanking caisson (y = -22..0)
  const waterBoxGeo = new THREE.BoxGeometry(W, 22, backD);
  const waterBoxMat = new THREE.MeshStandardMaterial({
    color: 0x0b3950,
    roughness: 0.35,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const waterBox = new THREE.Mesh(waterBoxGeo, waterBoxMat);
  waterBox.position.set(cx, -11, zBackCenter);

  // Tan seabed sediment stratum (y = -22..-35.5) sliced back at z = +2.2 + left/right flanks
  const sedMat = new THREE.MeshStandardMaterial({
    color: PALETTE.sediment,
    map: tex.rock.map,
    bumpMap: tex.rock.bumpMap,
    bumpScale: 0.45,
    roughness: 0.94,
  });
  const sedBack = new THREE.Mesh(new THREE.BoxGeometry(W, 13.5, backD), sedMat);
  sedBack.position.set(cx, -28.75, zBackCenter);
  sedBack.receiveShadow = true;

  // Left and right front sediment cross-section cheeks (leaving a clean 24m open showcase bay around caisson!)
  const sedFlankL = new THREE.Mesh(new THREE.BoxGeometry(28, 13.5, 11.0), sedMat);
  sedFlankL.position.set(cx - 27, -28.75, 2.2 + 5.5);
  const sedFlankR = new THREE.Mesh(new THREE.BoxGeometry(28, 13.5, 11.0), sedMat);
  sedFlankR.position.set(cx + 27, -28.75, 2.2 + 5.5);

  // Solid dark granite bedrock shelf (y = -35.8..-50) extending full depth forward so caisson sits squarely ON it
  const bedMat = new THREE.MeshStandardMaterial({
    color: PALETTE.bedrock,
    map: tex.rock.map,
    bumpMap: tex.rock.bumpMap,
    bumpScale: 0.9,
    roughness: 0.92,
  });
  const bedrock = new THREE.Mesh(new THREE.BoxGeometry(W, 14.4, backD + 14.0), bedMat);
  bedrock.position.set(cx, -43.0, zBackCenter + 7.0);
  bedrock.receiveShadow = true;

  // Crisp subtle glowing waterline rim bar marking y = 0 ocean cross-section edge
  const rimGeo = new THREE.BoxGeometry(W, 0.24, 0.24);
  const rimMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.78 });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(cx, 0.06, 11.15);

  // Subtle horizontal seabed strata divider trim at y = -35.75
  const bedLine = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.18, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55 })
  );
  bedLine.position.set(cx, -35.75, 13.25);

  // Soft circular underwater bokeh motes (zero hard square pixels)
  const moteCanvas = document.createElement("canvas");
  moteCanvas.width = 32;
  moteCanvas.height = 32;
  const mCtx = moteCanvas.getContext("2d");
  const mg = mCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  mg.addColorStop(0, "rgba(186, 232, 248, 0.95)");
  mg.addColorStop(0.5, "rgba(140, 208, 232, 0.45)");
  mg.addColorStop(1, "rgba(140, 208, 232, 0)");
  mCtx.fillStyle = mg;
  mCtx.fillRect(0, 0, 32, 32);
  const moteTex = new THREE.CanvasTexture(moteCanvas);

  const rng = mulberry32(414);
  const pCount = 110;
  const pArr = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pArr[i * 3] = cx + (rng() - 0.5) * 52;
    pArr[i * 3 + 1] = -2 - rng() * 28;
    pArr[i * 3 + 2] = 6 + rng() * 16;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pArr, 3));
  const pMat = new THREE.PointsMaterial({
    map: moteTex,
    size: 0.95,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const motes = new THREE.Points(pGeo, pMat);

  group.add(waterBox, sedBack, sedFlankL, sedFlankR, bedrock, rim, bedLine, motes);
  return { group, motes };
}

export function createCoastalWorld(scene, tex) {
  const root = new THREE.Group();

  // Procedural sky & animated cloud dome
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x3a78ad) },
    uHorizon: { value: new THREE.Color(0xe6c8a8) },
    uSunGlow: { value: new THREE.Color(0xffdfa8) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.4, 0.5) },
    uCloudLight: { value: new THREE.Color(0xfff1dc) },
    uCloudDark: { value: new THREE.Color(0x7d99b3) },
    uCloudCover: { value: 0.45 },
    uTime: { value: 0 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(950, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  root.add(skyDome);

  // Animated maritime bay surface
  const waterUniforms = {
    uDeepColor: { value: new THREE.Color(0x0d2f44) },
    uShallowColor: { value: new THREE.Color(0x1f627a) },
    uSkyZenith: { value: new THREE.Color(0x3a78ad) },
    uSkyHorizon: { value: new THREE.Color(0xe6c8a8) },
    uSunColor: { value: new THREE.Color(0xffe1b8) },
    uSunDir: { value: new THREE.Vector3(0.5, 0.4, 0.5) },
    uTime: { value: 0 },
    uChop: { value: 0.5 },
    uCutaway: { value: 0 },
    uFogColor: { value: new THREE.Color(0xc9d3dc) },
    uFogDensity: { value: 0.0008 },
  };
  const waterGeo = new THREE.PlaneGeometry(1400, 1400, 120, 120);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
    })
  );
  water.position.y = GEO.WATER_Y;
  root.add(water);

  // Coastal headlands + horizon ridges + coastal pines
  root.add(buildHeadland(-1, tex));
  root.add(buildHeadland(1, tex));
  root.add(buildDistantHorizonMountains());
  const trees = buildCoastalTrees();
  root.add(trees.group);

  // Living passing cargo ship
  const { ship, wakeMat } = buildCargoShip();
  ship.position.set(22, 0, -60);
  root.add(ship);

  // Underwater geological cutaway for Act 4
  const underwater = buildUnderwaterCutaway(tex);
  root.add(underwater.group);

  scene.add(root);

  function update(state, mood) {
    skyUniforms.uZenith.value.copy(mood.skyZenith);
    skyUniforms.uHorizon.value.copy(mood.skyHorizon);
    skyUniforms.uSunGlow.value.copy(mood.sunGlow);
    skyUniforms.uSunDir.value.copy(mood.sunDir);
    skyUniforms.uCloudLight.value.copy(mood.cloudLight);
    skyUniforms.uCloudDark.value.copy(mood.cloudDark);
    skyUniforms.uCloudCover.value = mood.cloudCover;
    skyUniforms.uTime.value = state.t;

    waterUniforms.uDeepColor.value.copy(mood.waterDeep);
    waterUniforms.uShallowColor.value.copy(mood.waterShallow);
    waterUniforms.uSkyZenith.value.copy(mood.skyZenith);
    waterUniforms.uSkyHorizon.value.copy(mood.skyHorizon);
    waterUniforms.uSunColor.value.copy(mood.sunColor);
    waterUniforms.uSunDir.value.copy(mood.sunDir);
    waterUniforms.uTime.value = state.t;
    waterUniforms.uChop.value = mood.waveChop;
    waterUniforms.uCutaway.value = state.waterCutaway;
    waterUniforms.uFogColor.value.copy(mood.fogColor);
    waterUniforms.uFogDensity.value = mood.fogDensity;

    // Move cargo ship cleanly through West bay channel (x = -46) so it stars in S1 opening & S12 twilight!
    ship.position.set(-46, Math.sin(state.t * 1.4) * 0.25 * mood.waveChop, state.shipZ);
    ship.rotation.z = Math.sin(state.t * 1.1) * 0.018 * mood.waveChop;
    ship.rotation.x = Math.cos(state.t * 0.9) * 0.008 * mood.waveChop;
    wakeMat.uniforms.uTime.value = state.t;

    // Underwater cutaway visibility & subtle suspended mote drift
    underwater.group.visible = state.waterCutaway > 0.05;
    if (underwater.group.visible) {
      underwater.motes.position.x = Math.sin(state.t * 0.4) * 1.2;
      underwater.motes.position.y = Math.cos(state.t * 0.35) * 0.4;
    }
  }

  return { root, update };
}
