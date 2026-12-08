import * as THREE from "three";
import { PALETTE } from "./palette.js";
import { cableYAt, deckTwistAt, deckYAt, GEO } from "./timeline.js";

const PULSE_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PULSE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
uniform float uSpeed;
uniform float uFreq;
uniform float uDir;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  if (uIntensity <= 0.005) discard;
  float phase = vUv.y * uFreq - uTime * uSpeed * uDir;
  float band = pow(0.5 + 0.5 * sin(phase * 6.28318), 3.0);
  float fresnel = 0.45 + 0.55 * pow(1.0 - abs(dot(vNormal, vViewDir)), 1.6);
  float alpha = (0.22 + 0.78 * band) * fresnel * uIntensity;
  gl_FragColor = vec4(uColor * (1.1 + 0.7 * band), alpha);
}
`;

const STREAM_VERT = /* glsl */ `
uniform float uTime;
uniform float uBlunt;
uniform float uTwist;
attribute float aSeed;
varying vec2 vUv;
varying float vTurbulence;

void main() {
  vUv = uv;
  vec3 p = position;
  // Local ribbon runs along Z from -26 (windward) to +30 (leeward) across deck at z = 0
  // uv.x goes 0 -> 1 along flow direction (+Z)
  float lee = smoothstep(0.46, 0.62, uv.x);
  float nearDeck = exp(-pow((uv.x - 0.48) * 6.0, 2.0));

  // Smooth laminar airfoil lift over nose when uBlunt -> 0
  float signY = p.y >= 0.0 ? 1.0 : -1.0;
  float laminarDeflect = signY * nearDeck * 1.45 * (1.0 - uBlunt * 0.5);

  // Swirling alternating Karman vortex street behind blunt deck when uBlunt -> 1
  float vortexPhase = (uv.x - 0.48) * 16.0 - uTime * 7.8 + aSeed * 6.28318;
  float curlY = sin(vortexPhase) * 3.8 * lee * uBlunt;
  float curlZ = cos(vortexPhase) * 1.8 * lee * uBlunt;
  float flutterKick = sin(uTime * 5.2 + aSeed * 3.14) * uTwist * 6.0 * lee;

  p.y += laminarDeflect + curlY + flutterKick;
  p.z += curlZ;

  vTurbulence = lee * uBlunt;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const STREAM_FRAG = /* glsl */ `
uniform vec3 uLaminarColor;
uniform vec3 uVortexColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
varying float vTurbulence;

void main() {
  if (uOpacity <= 0.01) discard;
  float dash = smoothstep(0.15, 0.85, 0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * 11.5));
  float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  float widthFade = 1.0 - abs(vUv.y - 0.5) * 2.0;
  vec3 col = mix(uLaminarColor, uVortexColor, clamp(vTurbulence * 1.25, 0.0, 1.0));
  float alpha = edgeFade * pow(max(widthFade, 0.0), 0.7) * (0.28 + 0.72 * dash) * uOpacity;
  gl_FragColor = vec4(col * 1.35, alpha);
}
`;

function makePulseMat(hex, { speed = 1.8, freq = 6.0, dir = 1.0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hex) },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uSpeed: { value: speed },
      uFreq: { value: freq },
      uDir: { value: dir },
    },
    vertexShader: PULSE_VERT,
    fragmentShader: PULSE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function makeArrow3D(len, colorHex) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
  });
  const shaftLen = Math.max(0.5, len - 1.6);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, shaftLen, 12), mat);
  shaft.rotation.z = -Math.PI / 2;
  shaft.position.x = shaftLen * 0.5;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.8, 12), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = shaftLen + 0.8;
  g.add(shaft, head);
  return { group: g, mat };
}

export function createForceVisualizers(scene, suspXs) {
  const root = new THREE.Group();

  // 1. Vertical Suspender Tension Pulse Sleeves (Cyan upward flow)
  const suspPulseMat = makePulseMat(PALETTE.tension, { speed: 2.2, freq: 3.5, dir: 1.0 });
  const suspPulseGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.0, 10, 1, true);
  const suspPulseMesh = new THREE.InstancedMesh(suspPulseGeo, suspPulseMat, suspXs.length * 2);
  suspPulseMesh.visible = false;
  root.add(suspPulseMesh);

  // 2. Main Parabolic Cable Tension Flow Sleeves (Cyan outward flow from mid-span to both ends)
  const mainPulseMat = makePulseMat(PALETTE.tension, { speed: 2.0, freq: 14.0, dir: 1.0 });
  const cableXs = [];
  for (let x = -GEO.SPLAY_X; x <= GEO.SPLAY_X + 0.01; x += 6.0) {
    cableXs.push(Math.min(GEO.SPLAY_X, x));
  }
  const mainSegsPerSide = cableXs.length - 1;
  const mainPulseGeo = new THREE.CylinderGeometry(0.84, 0.84, 1.0, 12, 1, true);
  const mainPulseMesh = new THREE.InstancedMesh(mainPulseGeo, mainPulseMat, mainSegsPerSide * 2);
  mainPulseMesh.visible = false;
  root.add(mainPulseMesh);

  // 3. Tower & Submerged Caisson Compression Flow Bands (Amber downward flow into bedrock)
  const compMat = makePulseMat(PALETTE.compression, { speed: 1.9, freq: 8.5, dir: -1.0 });
  const compGroup = new THREE.Group();
  compGroup.visible = false;

  for (const sx of [-1, 1]) {
    const tx = sx * GEO.TOWER_X;
    for (const sz of [-1, 1]) {
      const tz = sz * GEO.CABLE_Z;
      const legSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(2.55, 3.15, 97.0, 16, 1, true),
        compMat
      );
      legSleeve.position.set(tx, 59.0, tz);
      compGroup.add(legSleeve);
    }
    // Submerged caisson compression column (y = 10..-35.5)
    const caissonSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(7.8, 9.6, 45.0, 20, 1, true),
      compMat
    );
    caissonSleeve.position.set(tx, -13.0, 0);
    compGroup.add(caissonSleeve);
  }
  root.add(compGroup);

  // Radial Amber bearing pressure ring on dark bedrock directly beneath West Caisson (y = -35.6)
  const bedrockRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(PALETTE.compression) },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        if (uIntensity <= 0.01) discard;
        float r = length(vUv - 0.5) * 2.0;
        float ring = smoothstep(0.95, 0.55, r) * smoothstep(0.28, 0.45, r);
        float wave = 0.55 + 0.45 * sin(r * 14.0 - uTime * 5.0);
        gl_FragColor = vec4(uColor * 1.4, ring * wave * uIntensity * 0.85);
      }
    `,
  });
  const bedrockRing = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), bedrockRingMat);
  bedrockRing.rotation.x = -Math.PI / 2;
  bedrockRing.position.set(-GEO.TOWER_X, -35.55, 0);
  root.add(bedrockRing);

  // 4. Anchorage Equilibrium Opposing 3D Arrows inside West Anchorage Cutaway
  const anchorForceGroup = new THREE.Group();
  anchorForceGroup.visible = false;
  const pullArrow = makeArrow3D(8.5, PALETTE.tension);
  pullArrow.group.position.set(-196.5, 22.8, 9.4);
  pullArrow.group.rotation.z = 0.36; // Pulls upward-right along side-span main cable!

  const resistArrow = makeArrow3D(8.5, PALETTE.compression);
  resistArrow.group.position.set(-206.0, 20.0, 9.4);
  resistArrow.group.rotation.z = Math.PI + 0.16; // Anchors firmly back into bedrock!
  anchorForceGroup.add(pullArrow.group, resistArrow.group);
  root.add(anchorForceGroup);

  // 5. Act 6 Crosswind Streamlines & Karman Vortex Ribbons crossing mid-span deck (-Z -> +Z)
  const windGroup = new THREE.Group();
  windGroup.visible = false;
  const streamMat = new THREE.ShaderMaterial({
    uniforms: {
      uLaminarColor: { value: new THREE.Color(PALETTE.tension) },
      uVortexColor: { value: new THREE.Color(PALETTE.compression) },
      uTime: { value: 0 },
      uBlunt: { value: 0 },
      uTwist: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Build 18 sculpted airflow ribbons distributed across x = -28..+28 and y offsets around deck
  const ribbonXs = [-24, -14, -5, 4, 14, 24];
  const ribbonYs = [-2.6, -1.1, 0.5, 2.0];
  let seedIdx = 0;
  for (const rx of ribbonXs) {
    for (const ry of ribbonYs) {
      const geo = new THREE.PlaneGeometry(54, 0.58, 56, 1);
      // Orient plane length along Z (from -26 to +28), face visible from angled camera
      geo.rotateY(Math.PI / 2);
      const count = geo.attributes.position.count;
      const seeds = new Float32Array(count).fill((seedIdx * 0.37) % 1.0);
      geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
      const mesh = new THREE.Mesh(geo, streamMat);
      mesh.position.set(rx, GEO.DECK_Y - 1.1 + ry, 2.0);
      windGroup.add(mesh);
      seedIdx++;
    }
  }
  root.add(windGroup);

  scene.add(root);

  // Reusable scratch math
  const _p0 = new THREE.Vector3();
  const _p1 = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _up = new THREE.Vector3(0, 1, 0);

  function update(state) {
    const t = state.t;

    // 1. Suspender tension pulse
    suspPulseMat.uniforms.uTime.value = t;
    suspPulseMat.uniforms.uIntensity.value = state.tensionSuspender;
    suspPulseMesh.visible = state.tensionSuspender > 0.01;
    if (suspPulseMesh.visible) {
      let idx = 0;
      _quat.identity();
      for (const sz of [-1, 1]) {
        const z = sz * GEO.CABLE_Z;
        for (let i = 0; i < suspXs.length; i++) {
          const x = suspXs[i];
          const cy = cableYAt(x, t);
          const dy = deckYAt(x, t) - 0.5;
          const len = Math.max(0.5, cy - dy);
          _scale.set(1, len, 1);
          _mat4.compose(_p0.set(x, (cy + dy) * 0.5, z), _quat, _scale);
          suspPulseMesh.setMatrixAt(idx++, _mat4);
        }
      }
      suspPulseMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Main parabolic cable tension pulse
    mainPulseMat.uniforms.uTime.value = t;
    mainPulseMat.uniforms.uIntensity.value = state.tensionMain;
    mainPulseMesh.visible = state.tensionMain > 0.01;
    if (mainPulseMesh.visible) {
      let idx = 0;
      for (const sz of [-1, 1]) {
        const z = sz * GEO.CABLE_Z;
        for (let i = 0; i < mainSegsPerSide; i++) {
          const x0 = cableXs[i];
          const x1 = cableXs[i + 1];
          // Don't obscure open cable wires during macro peel-away!
          if (sz > 0 && state.cablePeel > 0.12 && x0 >= -29 && x1 <= -19) {
            _mat4.compose(_p0.set(0, -500, 0), _quat.identity(), _scale.set(0.0001, 0.0001, 0.0001));
            mainPulseMesh.setMatrixAt(idx++, _mat4);
            continue;
          }
          // Orient outward from mid-span (x=0) toward West (-x) and East (+x)
          const midX = (x0 + x1) * 0.5;
          const aX = midX >= 0 ? x0 : x1;
          const bX = midX >= 0 ? x1 : x0;
          _p0.set(aX, cableYAt(aX, t), z);
          _p1.set(bX, cableYAt(bX, t), z);
          _dir.subVectors(_p1, _p0);
          const len = _dir.length();
          _mid.addVectors(_p0, _p1).multiplyScalar(0.5);
          _quat.setFromUnitVectors(_up, _dir.normalize());
          _scale.set(1, len + 0.16, 1);
          _mat4.compose(_mid, _quat, _scale);
          mainPulseMesh.setMatrixAt(idx++, _mat4);
        }
      }
      mainPulseMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Tower & caisson compression pulses
    compMat.uniforms.uTime.value = t;
    compMat.uniforms.uIntensity.value = Math.max(state.compressionTower, state.compressionCaisson);
    compGroup.visible = compMat.uniforms.uIntensity.value > 0.01;

    bedrockRingMat.uniforms.uTime.value = t;
    bedrockRingMat.uniforms.uIntensity.value = state.compressionCaisson;
    bedrockRing.visible = state.compressionCaisson > 0.01;

    // 4. Anchorage opposing vectors
    anchorForceGroup.visible = state.anchorForces > 0.02;
    if (anchorForceGroup.visible) {
      const pulse = 0.88 + 0.14 * Math.sin(t * 5.0);
      pullArrow.group.scale.setScalar(pulse * state.anchorForces);
      resistArrow.group.scale.setScalar(pulse * state.anchorForces);
      pullArrow.mat.opacity = state.anchorForces * 0.92;
      resistArrow.mat.opacity = state.anchorForces * 0.92;
    }

    // 5. Crosswind streamlines & Karman vortices
    const showWind = state.windDemoActive > 0.01;
    windGroup.visible = showWind;
    if (showWind) {
      streamMat.uniforms.uTime.value = t;
      streamMat.uniforms.uBlunt.value = state.bluntFactor;
      streamMat.uniforms.uTwist.value = deckTwistAt(0, t);
      streamMat.uniforms.uOpacity.value = state.windDemoActive * 0.85;
    }
  }

  return { root, update };
}
