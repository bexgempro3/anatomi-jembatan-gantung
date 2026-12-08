import * as THREE from "three";
import { createBridge } from "./bridge.js";
import { updateCamera } from "./camera.js";
import { createCoastalWorld } from "./env.js";
import { createForceVisualizers } from "./forces.js";
import { createOverlay, parseVtt } from "./overlay.js";
import { sampleMood } from "./palette.js";
import { createTextureSuite } from "./textures.js";
import { buildEvents, DUR, getWorldState } from "./timeline.js";

function buildProceduralIBL(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  // Soft sunlit coastal sky/water bounce dome for realistic steel & cable specular highlights
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          vec3 top = vec3(0.28, 0.56, 0.82);
          vec3 hor = vec3(0.92, 0.84, 0.74);
          vec3 bot = vec3(0.08, 0.22, 0.30);
          vec3 c = d.y >= 0.0 ? mix(hor, top, pow(d.y, 0.55)) : mix(hor * 0.55, bot, pow(-d.y, 0.45));
          float sun = pow(max(dot(d, normalize(vec3(0.6, 0.55, 0.58))), 0.0), 32.0);
          c += vec3(1.8, 1.5, 1.2) * sun;
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    })
  );
  envScene.add(dome);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

async function boot() {
  const glCanvas = document.getElementById("gl");
  const hudCanvas = document.getElementById("hud");
  const W = window.innerWidth || 720;
  const H = window.innerHeight || 1280;
  glCanvas.width = W;
  glCanvas.height = H;
  hudCanvas.width = W;
  hudCanvas.height = H;

  // Wait for self-hosted fonts and VTT subtitles before exposing window.READY
  await document.fonts.ready;
  let vttText = "";
  try {
    const res = await fetch("./audio/subtitles.vtt", { cache: "no-store" });
    if (res.ok) vttText = await res.text();
  } catch {}
  const cues = parseVtt(vttText);

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const envTex = buildProceduralIBL(renderer);

  // Main Film Scene
  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = 0.62;
  const fog = new THREE.FogExp2(0xc9d3dc, 0.0008);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(56, W / H, 0.4, 1500);

  // Primary high-contrast directional sunlight + cool maritime hemisphere fill + rim fill
  const sunLight = new THREE.DirectionalLight(0xffe1b8, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 520;
  sunLight.shadow.camera.left = -165;
  sunLight.shadow.camera.right = 165;
  sunLight.shadow.camera.top = 150;
  sunLight.shadow.camera.bottom = -110;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x8ec5e8, 0x234254, 0.72);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0x9bc7e8, 0.55);
  rimLight.position.set(-140, 80, -160);
  scene.add(rimLight);

  // Build modular procedural textures, coastal world, suspension bridge, and force visualizers
  const tex = createTextureSuite();
  const world = createCoastalWorld(scene, tex);
  const bridge = createBridge(scene, tex);
  const forces = createForceVisualizers(scene, bridge.suspXs);
  const overlay = createOverlay(hudCanvas, cues);

  // Neutral Studio Scene for Look-Dev Asset QA sheets (`window.renderAsset(asset, view)`)
  const assetScene = new THREE.Scene();
  assetScene.background = new THREE.Color(0x1e2733);
  assetScene.environment = envTex;
  assetScene.environmentIntensity = 0.75;
  const qaKey = new THREE.DirectionalLight(0xfff5e4, 2.8);
  qaKey.position.set(45, 70, 55);
  const qaFill = new THREE.HemisphereLight(0xbdd7ee, 0x2d3844, 0.85);
  const qaRim = new THREE.DirectionalLight(0x8fc5eb, 0.7);
  qaRim.position.set(-50, 35, -45);
  assetScene.add(qaKey, qaFill, qaRim);

  const qaAssets = bridge.createStandaloneAssets();
  const qaBox = new THREE.Box3();
  const qaCenter = new THREE.Vector3();
  const qaSize = new THREE.Vector3();

  // Ground turntable disk for neutral Asset QA
  const qaFloor = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshStandardMaterial({ color: 0x273240, roughness: 0.88 })
  );
  qaFloor.rotation.x = -Math.PI / 2;
  assetScene.add(qaFloor);

  for (const obj of Object.values(qaAssets)) {
    obj.visible = false;
    assetScene.add(obj);
  }

  const qaCamera = new THREE.PerspectiveCamera(42, W / H, 0.2, 1000);
  const hudCtx = hudCanvas.getContext("2d");

  window.renderAsset = (assetName, view = "three-quarter") => {
    for (const [k, obj] of Object.entries(qaAssets)) {
      obj.visible = k === assetName;
    }
    const targetObj = qaAssets[assetName];
    if (!targetObj) throw new Error(`Unknown asset: ${assetName}`);

    qaBox.setFromObject(targetObj);
    qaBox.getCenter(qaCenter);
    qaBox.getSize(qaSize);

    const maxDim = Math.max(qaSize.x, qaSize.y, qaSize.z);
    qaFloor.scale.setScalar(maxDim * 0.9);
    qaFloor.position.set(qaCenter.x, qaBox.min.y - 0.05, qaCenter.z);

    // Compute clean framing distance for 9:16 portrait aspect (zero top/bottom crop on tall tower)
    const dist = Math.max(qaSize.y * 1.48, Math.max(qaSize.x, qaSize.z) * 2.15) * 0.96;
    const look = qaCenter.clone();
    if (view === "front") {
      qaCamera.position.set(look.x, look.y + qaSize.y * 0.06, look.z + dist);
    } else if (view === "side") {
      qaCamera.position.set(look.x + dist, look.y + qaSize.y * 0.05, look.z);
    } else if (view === "detail") {
      // Zoom tightly on signature mechanical detail of each hero asset
      if (assetName === "tower") look.y = qaBox.max.y - qaSize.y * 0.12;
      else if (assetName === "anchorage") look.x += qaSize.x * 0.16;
      qaCamera.position.set(look.x + dist * 0.28, look.y + dist * 0.12, look.z + dist * 0.42);
    } else {
      // three-quarter
      qaCamera.position.set(look.x + dist * 0.62, look.y + dist * 0.26, look.z + dist * 0.78);
    }
    qaCamera.lookAt(look);
    qaCamera.updateProjectionMatrix();

    renderer.render(assetScene, qaCamera);

    // Clean corner asset/view label on HUD
    hudCtx.clearRect(0, 0, W, H);
    hudCtx.font = '700 20px "JetBrains Mono", monospace';
    hudCtx.fillStyle = "#F8FAFC";
    hudCtx.shadowColor = "rgba(0,0,0,0.85)";
    hudCtx.shadowBlur = 8;
    hudCtx.fillText(`${assetName}  //  ${view}`, 28, 44);
    hudCtx.shadowBlur = 0;
  };

  window.render = (t) => {
    const state = getWorldState(t);
    const mood = sampleMood(state.moodU);

    // Update scene lights & exponential atmospheric fog
    sunLight.color.copy(mood.sunColor);
    sunLight.intensity = mood.sunInt;
    sunLight.position.copy(mood.sunDir).multiplyScalar(240);
    sunLight.target.position.set(state.shotId === "S9" ? -204 : state.shotId === "S8" ? -105 : 0, 26, 0);
    sunLight.target.updateMatrixWorld();

    hemiLight.color.copy(mood.hemiSky);
    hemiLight.groundColor.copy(mood.hemiGround);
    hemiLight.intensity = mood.hemiInt;

    fog.color.copy(mood.fogColor);
    fog.density = state.waterCutaway > 0.1 ? 0.00055 : mood.fogDensity;

    world.update(state, mood);
    bridge.update(state, mood);
    forces.update(state);
    updateCamera(camera, state);

    renderer.render(scene, camera);
    overlay.render(state, camera);
  };

  window.DUR = DUR;
  window.EV = buildEvents();
  window.render(0);
  window.READY = true;
}

boot().catch((err) => {
  console.error("Boot failed:", err);
  throw err;
});
