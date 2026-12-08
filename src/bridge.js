import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PALETTE } from "./palette.js";
import {
  cableBaseY,
  cableYAt,
  deckSlopeAt,
  deckTwistAt,
  deckYAt,
  GEO,
} from "./timeline.js";

function makeSharedMaterials(tex) {
  return {
    towerSteel: new THREE.MeshStandardMaterial({
      map: tex.towerSteel.map,
      roughnessMap: tex.towerSteel.roughnessMap,
      bumpMap: tex.towerSteel.bumpMap,
      bumpScale: 0.08,
      roughness: 0.52,
      metalness: 0.42,
    }),
    towerTrim: new THREE.MeshStandardMaterial({
      color: PALETTE.towerTrim,
      roughness: 0.46,
      metalness: 0.52,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: tex.concrete.map,
      roughnessMap: tex.concrete.roughnessMap,
      bumpMap: tex.concrete.bumpMap,
      bumpScale: 0.12,
      roughness: 0.88,
      metalness: 0.02,
    }),
    concreteWet: new THREE.MeshStandardMaterial({
      map: tex.concreteWet.map,
      roughnessMap: tex.concreteWet.roughnessMap,
      bumpMap: tex.concreteWet.bumpMap,
      bumpScale: 0.14,
      roughness: 0.82,
      metalness: 0.04,
    }),
    concreteCut: new THREE.MeshStandardMaterial({
      color: PALETTE.concreteCut,
      roughness: 0.92,
      metalness: 0.0,
    }),
    saddleSteel: new THREE.MeshStandardMaterial({
      color: 0x5c6670,
      roughness: 0.36,
      metalness: 0.78,
    }),
    cableSteel: new THREE.MeshStandardMaterial({
      map: tex.cable.map,
      roughnessMap: tex.cable.roughnessMap,
      bumpMap: tex.cable.bumpMap,
      bumpScale: 0.05,
      roughness: 0.36,
      metalness: 0.82,
    }),
    strandBright: new THREE.MeshStandardMaterial({
      color: 0xd0dae3,
      roughness: 0.24,
      metalness: 0.9,
    }),
    suspenderSteel: new THREE.MeshStandardMaterial({
      color: PALETTE.suspenderSteel,
      roughness: 0.32,
      metalness: 0.84,
    }),
    deckSteel: new THREE.MeshStandardMaterial({
      color: PALETTE.deckSteel,
      roughness: 0.5,
      metalness: 0.55,
    }),
    deckFairing: new THREE.MeshStandardMaterial({
      color: PALETTE.deckFairing,
      roughness: 0.44,
      metalness: 0.62,
    }),
    asphalt: new THREE.MeshStandardMaterial({
      map: tex.asphalt.map,
      roughnessMap: tex.asphalt.roughnessMap,
      roughness: 0.9,
      metalness: 0.04,
    }),
    eyebarSteel: new THREE.MeshStandardMaterial({
      color: PALETTE.eyebarSteel,
      roughness: 0.34,
      metalness: 0.84,
    }),
    beaconRed: new THREE.MeshStandardMaterial({
      color: PALETTE.beaconRed,
      emissive: new THREE.Color(PALETTE.beaconRed),
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
    lampWarm: new THREE.MeshStandardMaterial({
      color: 0xfff0d4,
      emissive: new THREE.Color(PALETTE.lampWarm),
      emissiveIntensity: 0.1,
      roughness: 0.2,
    }),
  };
}

/**
 * Sculpted Art-Deco stepped suspension bridge tower with grooved summit saddles
 * and submerged concrete marine caisson seating squarely on bedrock (y = -36).
 */
export function buildTowerAssembly(mats) {
  const tower = new THREE.Group();

  // 1. Submerged Bedrock Caisson Footing (y = -36 .. -29)
  const footing = new THREE.Mesh(new RoundedBoxGeometry(17.5, 7.0, 22.5, 3, 0.35), mats.concrete);
  footing.position.set(0, -32.5, 0);
  footing.receiveShadow = true;
  tower.add(footing);

  // Main submerged caisson column (y = -29 .. -1.5)
  const caisson = new THREE.Mesh(new RoundedBoxGeometry(13.8, 27.8, 19.6, 3, 0.4), mats.concrete);
  caisson.position.set(0, -15.2, 0);
  caisson.receiveShadow = true;
  tower.add(caisson);

  // Tidal marine pier pedestal above waterline (y = -1.5 .. 10.5) with cutwater bevels
  const pierShape = new THREE.Shape();
  pierShape.moveTo(-6.2, -9.8);
  pierShape.lineTo(6.2, -9.8);
  pierShape.lineTo(7.4, -7.2);
  pierShape.lineTo(7.4, 7.2);
  pierShape.lineTo(6.2, 9.8);
  pierShape.lineTo(-6.2, 9.8);
  pierShape.lineTo(-7.4, 7.2);
  pierShape.lineTo(-7.4, -7.2);
  pierShape.closePath();
  const pierGeo = new THREE.ExtrudeGeometry(pierShape, {
    depth: 11.8,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.35,
    bevelSegments: 2,
  });
  pierGeo.rotateX(-Math.PI / 2);
  const pier = new THREE.Mesh(pierGeo, mats.concreteWet);
  pier.position.set(0, -1.4, 0);
  pier.castShadow = true;
  pier.receiveShadow = true;
  tower.add(pier);

  // 2. Twin Stepped Tapered Steel Legs (z = ±7.6, y = 10.5 .. 106.6)
  const tiers = [
    { y0: 10.4, h: 26.0, wx: 4.5, wz: 3.8 },
    { y0: 36.4, h: 25.0, wx: 4.0, wz: 3.4 },
    { y0: 61.4, h: 24.0, wx: 3.5, wz: 3.0 },
    { y0: 85.4, h: 21.2, wx: 3.0, wz: 2.6 },
  ];

  for (const sz of [-1, 1]) {
    const legZ = sz * GEO.CABLE_Z;

    // Steel base anchor shoe on pier top
    const shoe = new THREE.Mesh(new RoundedBoxGeometry(5.6, 1.4, 4.8, 2, 0.14), mats.towerTrim);
    shoe.position.set(0, 10.8, legZ);
    shoe.castShadow = true;
    tower.add(shoe);

    for (const tr of tiers) {
      const leg = new THREE.Mesh(new RoundedBoxGeometry(tr.wx, tr.h, tr.wz, 2, 0.16), mats.towerSteel);
      leg.position.set(0, tr.y0 + tr.h * 0.5, legZ);
      leg.castShadow = true;
      leg.receiveShadow = true;
      tower.add(leg);

      // Stepped bolted collar band at top of each tier
      const collar = new THREE.Mesh(
        new RoundedBoxGeometry(tr.wx + 0.55, 0.72, tr.wz + 0.55, 2, 0.1),
        mats.towerTrim
      );
      collar.position.set(0, tr.y0 + tr.h - 0.15, legZ);
      collar.castShadow = true;
      tower.add(collar);

      // Vertical architectural flange ribs on exterior face of each leg
      const rib = new THREE.Mesh(new THREE.BoxGeometry(tr.wx * 0.42, tr.h - 0.8, tr.wz + 0.36), mats.towerSteel);
      rib.position.set(0, tr.y0 + tr.h * 0.5, legZ);
      tower.add(rib);
    }

    // 3. Sculpted Grooved Cast-Steel Tower Saddle at y = 106.5 .. 109.0
    const saddleGroup = new THREE.Group();
    saddleGroup.position.set(0, 106.6, legZ);

    const saddleBase = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.9, 2.5, 2, 0.12), mats.saddleSteel);
    saddleBase.position.y = 0.45;
    saddleGroup.add(saddleBase);

    // Side retaining cheek walls cradling the curved main cable
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(-2.3, 0);
    cheekShape.lineTo(2.3, 0);
    cheekShape.lineTo(2.1, 1.15);
    cheekShape.quadraticCurveTo(0, 2.35, -2.1, 1.15);
    cheekShape.closePath();
    const cheekGeo = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
    });
    for (const cz of [-0.95, 0.63]) {
      const cheek = new THREE.Mesh(cheekGeo, mats.saddleSteel);
      cheek.position.set(0, 0.75, cz);
      cheek.castShadow = true;
      saddleGroup.add(cheek);
    }

    // Ribbed saddle stiffening gussets
    for (const rx of [-1.4, 0, 1.4]) {
      const gus = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.4, 2.35), mats.towerTrim);
      gus.position.set(rx, 1.1, 0);
      saddleGroup.add(gus);
    }

    // Aviation red warning beacon mounted cleanly on top of saddle cap
    const beaconPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 8), mats.saddleSteel);
    beaconPole.position.set(0, 2.75, 0);
    const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mats.beaconRed);
    beaconOrb.position.set(0, 3.45, 0);
    saddleGroup.add(beaconPole, beaconOrb);

    tower.add(saddleGroup);
  }

  // 4. Horizontal Portal Cross-Struts & Diagonal K-Bracing
  const strutYs = [25.0, 52.5, 76.5, 99.5];
  const spanZ = GEO.CABLE_Z * 2 - 2.6;
  for (let i = 0; i < strutYs.length; i++) {
    const sy = strutYs[i];
    const h = i === 0 ? 3.2 : 3.6 - i * 0.25;
    const w = i === 0 ? 3.2 : 2.6 - i * 0.15;
    const beam = new THREE.Mesh(new RoundedBoxGeometry(w, h, spanZ, 2, 0.14), mats.towerSteel);
    beam.position.set(0, sy, 0);
    beam.castShadow = true;
    beam.receiveShadow = true;
    tower.add(beam);

    // Underside arched haunches for authentic bridge portal craft
    for (const sz of [-1, 1]) {
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 2.2, 2.2), mats.towerTrim);
      haunch.position.set(0, sy - h * 0.5 - 0.5, sz * (spanZ * 0.5 - 0.9));
      haunch.rotation.x = sz * 0.42;
      tower.add(haunch);
    }
  }

  // Diagonal X/K bracing between upper portals (y = 54..75 and 78..98)
  const bracePairs = [
    [54.2, 74.8],
    [78.2, 98.0],
  ];
  for (const [yBot, yTop] of bracePairs) {
    const midY = (yBot + yTop) * 0.5;
    const dz = GEO.CABLE_Z - 1.5;
    const dy = yTop - yBot;
    const len = Math.hypot(dz, dy);
    const ang = Math.atan2(dz, dy);
    for (const sz of [-1, 1]) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(1.15, len, 0.95), mats.towerTrim);
      diag.position.set(0, midY, sz * dz * 0.5);
      diag.rotation.x = sz * ang;
      diag.castShadow = true;
      tower.add(diag);
    }
  }

  return tower;
}

/**
 * Hero Macro Cable Cutaway: outer galvanized wrapping sleeve peels open
 * revealing 37 parallel hexagonal high-tensile steel wire strands + bolted cable band clamp.
 */
export function buildCableCutawayAssembly(mats) {
  const group = new THREE.Group();

  // Core bundle: 37 individual gleaming hexagonal steel wire strands (rings 0, 1, 2, 3)
  const strandR = 0.088;
  const pitch = 0.184;
  const strandLen = 7.4;
  const strandGeo = new THREE.CylinderGeometry(strandR, strandR, strandLen, 10);
  strandGeo.rotateZ(Math.PI / 2);

  const offsets = [];
  for (let q = -3; q <= 3; q++) {
    for (let r = -3; r <= 3; r++) {
      if (Math.abs(q + r) <= 3) {
        const y = pitch * (q + r * 0.5);
        const z = pitch * (r * 0.866025);
        offsets.push([y, z]);
      }
    }
  }

  const strands = new THREE.InstancedMesh(strandGeo, mats.strandBright, offsets.length);
  strands.castShadow = true;
  const dummy = new THREE.Object3D();
  offsets.forEach(([oy, oz], idx) => {
    dummy.position.set(0, oy, oz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    strands.setMatrixAt(idx, dummy.matrix);
  });
  strands.instanceMatrix.needsUpdate = true;
  group.add(strands);

  // Inner steel compaction bands holding the hexagonal bundle tight
  const bandRingGeo = new THREE.TorusGeometry(0.67, 0.045, 10, 28);
  bandRingGeo.rotateY(Math.PI / 2);
  for (const bx of [-2.4, 2.4]) {
    const ring = new THREE.Mesh(bandRingGeo, mats.saddleSteel);
    ring.position.x = bx;
    group.add(ring);
  }

  // Retractable outer galvanized protective wrapping sleeve (slides right/splits slightly on peel)
  const sleeveRadius = 0.72;
  const sleeveLen = 5.4;
  const topSleeveGeo = new THREE.CylinderGeometry(
    sleeveRadius,
    sleeveRadius,
    sleeveLen,
    28,
    1,
    true,
    -Math.PI * 0.5,
    Math.PI
  );
  topSleeveGeo.rotateZ(Math.PI / 2);
  const topSleeveMat = mats.cableSteel.clone();
  topSleeveMat.side = THREE.DoubleSide;
  const topSleeve = new THREE.Mesh(topSleeveGeo, topSleeveMat);

  const botSleeveGeo = new THREE.CylinderGeometry(
    sleeveRadius,
    sleeveRadius,
    sleeveLen,
    28,
    1,
    true,
    Math.PI * 0.5,
    Math.PI
  );
  botSleeveGeo.rotateZ(Math.PI / 2);
  const botSleeve = new THREE.Mesh(botSleeveGeo, topSleeveMat);
  group.add(topSleeve, botSleeve);

  // Heavy bolted vermilion cast-steel Cable Band Clamp at left end (x = -3.0)
  const clampGroup = new THREE.Group();
  clampGroup.position.x = -3.05;
  const clampCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 1.35, 24),
    mats.towerSteel
  );
  clampCollar.rotation.z = Math.PI / 2;
  clampCollar.castShadow = true;
  clampGroup.add(clampCollar);

  // Clamp side bolting flanges + 6 hex bolts
  const flange = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.42, 2.05, 2, 0.06), mats.towerTrim);
  flange.position.y = -0.58;
  clampGroup.add(flange);
  const boltGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.52, 6);
  for (const bx of [-0.36, 0, 0.36]) {
    for (const bz of [-0.84, 0.84]) {
      const bolt = new THREE.Mesh(boltGeo, mats.strandBright);
      bolt.position.set(bx, -0.58, bz);
      clampGroup.add(bolt);
    }
  }
  group.add(clampGroup);

  function setPeel(peel) {
    // Clean mechanical peel: upper shell retracts backward & lifts slightly, lower shell retracts opposite
    topSleeve.position.set(peel * 3.8, peel * 0.55, peel * 0.35);
    topSleeve.rotation.x = -peel * 0.48;
    botSleeve.position.set(peel * 2.6, -peel * 0.25, -peel * 0.2);
    botSleeve.rotation.x = peel * 0.25;
    topSleeveMat.opacity = Math.max(0.15, 1.0 - peel * 0.55);
    topSleeveMat.transparent = peel > 0.02;
  }

  return { group, setPeel };
}

/**
 * Sculpted aerodynamic trapezoidal orthotropic box-girder deck segment
 * plus toggleable blunt vertical-wall girder overlay for Act 6 vortex test.
 */
export function buildDeckSegmentMesh(mats, length = 10.05) {
  const seg = new THREE.Group();

  // Aerodynamic airfoil-like tapered hexagonal steel box girder (cross-section in YZ, extruded along X)
  // Top roadbed sits at y = 0, bottom plate at y = -2.9, tapered fairing tips at z = ±8.35
  const shape = new THREE.Shape();
  shape.moveTo(-6.9, 0.0);
  shape.lineTo(6.9, 0.0);
  shape.lineTo(8.45, -1.25); // tapered aerodynamic nose fairing (+Z)
  shape.lineTo(5.6, -2.85);
  shape.lineTo(-5.6, -2.85);
  shape.lineTo(-8.45, -1.25); // tapered aerodynamic nose fairing (-Z)
  shape.closePath();

  const boxGeo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  // Extrude runs along +Z; rotate +90° around Y so cross-section lies in YZ and length runs along X
  boxGeo.rotateY(Math.PI / 2);
  boxGeo.translate(-length * 0.5, 0, 0);

  const airfoilBox = new THREE.Mesh(boxGeo, mats.deckSteel);
  airfoilBox.castShadow = true;
  airfoilBox.receiveShadow = true;
  seg.add(airfoilBox);

  // Subtle metallic highlight nose strips along both fairings
  for (const sz of [-1, 1]) {
    const nose = new THREE.Mesh(new THREE.BoxGeometry(length, 0.28, 0.45), mats.deckFairing);
    nose.position.set(0, -1.25, sz * 8.32);
    seg.add(nose);
  }

  // Asphalt roadway slab offset cleanly (+0.03m) above steel box top (zero Z-fighting)
  const road = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 13.0), mats.asphalt);
  road.position.set(0, 0.06, 0);
  road.receiveShadow = true;
  seg.add(road);

  // Raised pedestrian curb & double steel guardrails along ±Z edges
  for (const sz of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(length, 0.36, 0.55), mats.concrete);
    curb.position.set(0, 0.18, sz * 6.72);
    seg.add(curb);

    const railTop = new THREE.Mesh(new THREE.BoxGeometry(length, 0.12, 0.12), mats.suspenderSteel);
    railTop.position.set(0, 1.12, sz * 6.85);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.1), mats.suspenderSteel);
    railMid.position.set(0, 0.68, sz * 6.85);
    seg.add(railTop, railMid);

    // Rail posts
    for (const px of [-3.3, 0, 3.3]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), mats.deckFairing);
      post.position.set(px, 0.64, sz * 6.85);
      seg.add(post);
    }
  }

  // Underside transverse inspection ribs
  for (const rx of [-3.2, 3.2]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 11.4), mats.deckFairing);
    rib.position.set(rx, -2.95, 0);
    seg.add(rib);
  }

  // Toggleable blunt vertical rectangular plate-girder walls (shown cleanly during S10 vortex demo!)
  const bluntGroup = new THREE.Group();
  bluntGroup.visible = false;
  const bluntMat = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.62,
    metalness: 0.48,
  });
  for (const sz of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(length, 3.6, 0.65), bluntMat);
    wall.position.set(0, -1.2, sz * 7.65);
    bluntGroup.add(wall);
    // Vertical steel web stiffeners on blunt plate wall
    for (const sx of [-3.4, 0, 3.4]) {
      const stiff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.5, 0.9), mats.deckSteel);
      stiff.position.set(sx, -1.2, sz * 7.65);
      bluntGroup.add(stiff);
    }
  }
  const bluntBelly = new THREE.Mesh(new THREE.BoxGeometry(length, 0.45, 15.6), bluntMat);
  bluntBelly.position.set(0, -3.0, 0);
  bluntGroup.add(bluntBelly);
  seg.add(bluntGroup);

  return { seg, bluntGroup };
}

/**
 * Massive cliffside concrete anchorage block with animated cutaway wall revealing
 * the grooved splay saddle, 15 diverging steel strands, and buried eyebar anchor chains.
 */
export function buildAnchorageAssembly(mats, side = -1) {
  const root = new THREE.Group();
  // Build in local coordinates centered around splay saddle entry at x = 0, base y = 0 (world y = ANCHOR_TERRACE_Y = 14)
  // Local +X points toward the bridge span (inward), local -X points deeper into the cliff!
  const L = 32; // x from -32 to 0
  const W = 22; // z from -11 to +11
  const H = 22; // y from 0 to 22 (world y = 14..36)

  // Deep concrete foundation skirt extending down into headland rock (y = -12..0)
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(L + 2, 12, W + 2), mats.concrete);
  skirt.position.set(-L * 0.5, -6, 0);
  root.add(skirt);

  // Heavy solid rear dead-weight reaction block (x = -32..-17) — stays solid during cutaway!
  const rearMass = new THREE.Mesh(new RoundedBoxGeometry(16, H, W, 2, 0.25), mats.concrete);
  rearMass.position.set(-24, H * 0.5, 0);
  rearMass.castShadow = true;
  rearMass.receiveShadow = true;
  root.add(rearMass);

  // Back half (-Z) solid chamber wall & floor slab & top roof cap
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(17, H, 13.0), mats.concrete);
  backWall.position.set(-8.5, H * 0.5, -4.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  root.add(backWall);

  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(17, 3.0, 9.0), mats.concrete);
  floorSlab.position.set(-8.5, 1.5, 6.5);
  floorSlab.receiveShadow = true;
  root.add(floorSlab);

  const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(17, 3.2, 9.0), mats.concrete);
  roofDeck.position.set(-8.5, H - 1.6, 6.5);
  roofDeck.castShadow = true;
  root.add(roofDeck);

  // Front cable entry portal facade (x = -1.2..0) with crisp chamfered collar around cable entry
  const portalWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, H, 9.0), mats.concrete);
  portalWall.position.set(-1.0, H * 0.5, 6.5);
  portalWall.castShadow = true;
  root.add(portalWall);

  // Dark cutaway chamber backdrop behind internal strands for crisp figure-ground contrast
  const chamberBack = new THREE.Mesh(new THREE.BoxGeometry(14.6, 15.6, 0.5), mats.concreteCut);
  chamberBack.position.set(-9.2, 10.8, 2.25);
  root.add(chamberBack);

  // Internal Cast-Steel Splay Saddle (local x = -2.5, y = 6.5, z = +7.6)
  const splayX = -2.5;
  const splayY = GEO.SPLAY_Y - GEO.ANCHOR_TERRACE_Y; // 20.5 - 14.0 = 6.5
  const splayZ = GEO.CABLE_Z;
  const splayPedestal = new THREE.Mesh(new RoundedBoxGeometry(3.4, splayY - 1.5, 2.8, 2, 0.12), mats.concrete);
  splayPedestal.position.set(splayX, (splayY - 1.5) * 0.5 + 1.5, splayZ);
  root.add(splayPedestal);

  const splaySaddle = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1.6, 2.6, 2, 0.14), mats.saddleSteel);
  splaySaddle.position.set(splayX, splayY, splayZ);
  splaySaddle.castShadow = true;
  root.add(splaySaddle);

  // Heavy rear steel Anchor Reaction Girder embedded inside rear concrete mass
  const anchorBeam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 9.8, 5.2), mats.saddleSteel);
  anchorBeam.position.set(-16.2, 6.4, splayZ);
  root.add(anchorBeam);

  // 15 Diverging High-Tensile Steel Strands + Buried Steel Eyebar Chains fanning from splay saddle!
  const up = new THREE.Vector3(0, 1, 0);
  const pStart = new THREE.Vector3(splayX, splayY + 0.1, splayZ);
  const rows = 5;
  const cols = 3;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const targetY = 2.6 + r * 1.95;
      const targetZ = splayZ + (c - 1) * 1.35;
      const pMid = new THREE.Vector3(-12.2, targetY + 0.8, targetZ);
      const pEnd = new THREE.Vector3(-16.0, targetY, targetZ);

      // Strand rod from splay saddle to eyebar pin
      const dir1 = pMid.clone().sub(pStart);
      const len1 = dir1.length();
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len1, 8), mats.strandBright);
      strand.position.copy(pStart).addScaledVector(dir1, 0.5);
      strand.quaternion.setFromUnitVectors(up, dir1.normalize());
      root.add(strand);

      // Heavy steel Eyebar link & pin socket locking into concrete reaction beam
      const dir2 = pEnd.clone().sub(pMid);
      const len2 = dir2.length();
      const eyebar = new THREE.Mesh(new THREE.BoxGeometry(0.16, len2, 0.42), mats.eyebarSteel);
      eyebar.position.copy(pMid).addScaledVector(dir2, 0.5);
      eyebar.quaternion.setFromUnitVectors(up, dir2.normalize());
      root.add(eyebar);

      // Pinned clevis knuckle
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 10), mats.towerSteel);
      pin.rotation.x = Math.PI / 2;
      pin.position.copy(pMid);
      root.add(pin);
    }
  }

  // Animated Cutaway Outer Front Wall (+Z cover) that slides open smoothly during S9!
  const cutawayWall = new THREE.Group();
  const coverMat = mats.concrete.clone();
  const coverMesh = new THREE.Mesh(new RoundedBoxGeometry(15.2, 16.0, 1.4, 2, 0.12), coverMat);
  coverMesh.position.set(-9.2, 10.8, 10.35);
  coverMesh.castShadow = true;
  coverMesh.receiveShadow = true;
  cutawayWall.add(coverMesh);

  // Subtle architectural cut-border accent around opening frame
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.7 });
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.4, 0.4), trimMat);
  trimTop.position.set(-9.2, 18.8, 10.95);
  const trimBot = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.4, 0.4), trimMat);
  trimBot.position.set(-9.2, 2.9, 10.95);
  root.add(trimTop, trimBot, cutawayWall);

  // Mirror East anchorage cleanly
  if (side > 0) {
    root.scale.x = -1;
  }

  function setSlice(slice) {
    cutawayWall.position.set(0, slice * 2.5, slice * 12.5);
    coverMat.transparent = slice > 0.02;
    coverMat.opacity = Math.max(0, 1.0 - slice * 1.15);
    cutawayWall.visible = slice < 0.92;
  }

  return { group: root, setSlice };
}

function buildTruck(color, cabColor, tex, lampMat) {
  const g = new THREE.Group();

  // Contact shadow quad seated cleanly above roadbed
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 4.2),
    new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, depthWrite: false, opacity: 0.78 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.set(-0.5, 0.16, 0);
  g.add(sh);

  const trailerMat = new THREE.MeshStandardMaterial({ color, roughness: 0.54, metalness: 0.25 });
  const cabMat = new THREE.MeshStandardMaterial({ color: cabColor, roughness: 0.42, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1a3042, roughness: 0.18, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd2dce6, roughness: 0.2, metalness: 0.9 });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: new THREE.Color(0xff2b20),
    emissiveIntensity: 0.8,
  });

  // Long ribbed cargo trailer (length 10.6m)
  const trailer = new THREE.Mesh(new RoundedBoxGeometry(10.6, 2.75, 2.48, 2, 0.12), trailerMat);
  trailer.position.set(-2.2, 2.35, 0);
  trailer.castShadow = true;
  g.add(trailer);

  // Chassis beam
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.45, 1.8), darkMat);
  chassis.position.set(-0.4, 0.82, 0);
  g.add(chassis);

  // Sculpted cab
  const cab = new THREE.Mesh(new RoundedBoxGeometry(2.7, 2.35, 2.36, 2, 0.18), cabMat);
  cab.position.set(4.55, 2.02, 0);
  cab.castShadow = true;
  const hood = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.35, 2.15, 2, 0.14), cabMat);
  hood.position.set(6.05, 1.52, 0);
  hood.castShadow = true;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.86, 2.06), glassMat);
  windshield.position.set(5.88, 2.48, 0);
  windshield.rotation.z = 0.16;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 1.45), chromeMat);
  grille.position.set(6.74, 1.42, 0);

  // Headlights & taillights
  for (const lz of [-0.82, 0.82]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.34), lampMat);
    hl.position.set(6.76, 1.12, lz);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.32), tailMat);
    tl.position.set(-7.52, 1.05, lz);
    g.add(hl, tl);
  }
  g.add(cab, hood, windshield, grille);

  // 5 rotating axles (10 wheels, radius = 0.56m -> center at y = 0.68m above asphalt top 0.13m)
  const wheelR = 0.55;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.38, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.42, 10);
  hubGeo.rotateX(Math.PI / 2);

  const axles = [];
  for (const ax of [-6.0, -4.6, 2.8, 4.1, 5.9]) {
    const axle = new THREE.Group();
    axle.position.set(ax, wheelR + 0.13, 0);
    for (const wz of [-1.18, 1.18]) {
      const tire = new THREE.Mesh(wheelGeo, darkMat);
      tire.position.z = wz;
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      hub.position.z = wz;
      axle.add(tire, hub);
    }
    g.add(axle);
    axles.push(axle);
  }

  return { group: g, axles, wheelR };
}

function buildSedan(color, tex, lampMat) {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 2.5),
    new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, depthWrite: false, opacity: 0.7 })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.set(0, 0.15, 0);
  g.add(sh);

  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x162938, roughness: 0.15, metalness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d2329, roughness: 0.88 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(4.4, 0.78, 1.85, 2, 0.18), bodyMat);
  body.position.set(0, 0.82, 0);
  body.castShadow = true;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(2.25, 0.68, 1.56, 2, 0.16), glassMat);
  cabin.position.set(-0.2, 1.4, 0);
  g.add(body, cabin);

  for (const lz of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.28), lampMat);
    hl.position.set(2.21, 0.84, lz);
    g.add(hl);
  }

  const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10);
  wGeo.rotateX(Math.PI / 2);
  for (const wx of [-1.3, 1.35]) {
    for (const wz of [-0.9, 0.9]) {
      const w = new THREE.Mesh(wGeo, darkMat);
      w.position.set(wx, 0.49, wz);
      g.add(w);
    }
  }
  return g;
}

export function createBridge(scene, tex) {
  const mats = makeSharedMaterials(tex);
  const root = new THREE.Group();

  // 1. Twin Hero Towers at x = -105 (West) and x = +105 (East)
  const westTower = buildTowerAssembly(mats);
  westTower.position.set(-GEO.TOWER_X, 0, 0);
  const eastTower = buildTowerAssembly(mats);
  eastTower.position.set(GEO.TOWER_X, 0, 0);
  root.add(westTower, eastTower);

  // 2. Cliffside Concrete Anchorage Blocks at x = ±195 (seated parametrically on ANCHOR_TERRACE_Y = 14)
  const westAnchorage = buildAnchorageAssembly(mats, -1);
  westAnchorage.group.position.set(-GEO.ANCHOR_X, GEO.ANCHOR_TERRACE_Y, 0);
  const eastAnchorage = buildAnchorageAssembly(mats, 1);
  eastAnchorage.group.position.set(GEO.ANCHOR_X, GEO.ANCHOR_TERRACE_Y, 0);
  root.add(westAnchorage.group, eastAnchorage.group);

  // 3. Articulated Bridge Road Deck (40 segments across x = -200..+200 + approach spans to ±260)
  const deckSegs = [];
  const segCount = 40;
  const segLen = 10.0;
  for (let i = 0; i < segCount; i++) {
    const cx = -195 + i * segLen;
    const { seg, bluntGroup } = buildDeckSegmentMesh(mats, segLen + 0.08);
    seg.position.set(cx, GEO.DECK_Y, 0);
    // Attach modern twin arched LED streetlamps every 2nd segment (20m spacing)
    if (i % 2 === 0 && Math.abs(Math.abs(cx) - GEO.TOWER_X) > 6) {
      for (const sz of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 7), mats.deckFairing);
        pole.position.set(0, 3.1, sz * 6.85);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.5), mats.deckFairing);
        arm.position.set(0, 6.1, sz * 6.15);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.65), mats.lampWarm);
        head.position.set(0, 5.98, sz * 5.6);
        seg.add(pole, arm, head);
      }
    }
    root.add(seg);
    deckSegs.push({ cx, seg, bluntGroup, isCenterDemo: Math.abs(cx) < 85 });
  }

  // Solid headland approach road slabs continuing behind both anchorages so roads never end in mid-air!
  for (const side of [-1, 1]) {
    const appRoad = new THREE.Mesh(new THREE.BoxGeometry(90, 2.2, 13.4), mats.asphalt);
    appRoad.position.set(side * 245, GEO.DECK_Y - 1.0, 0);
    appRoad.receiveShadow = true;
    root.add(appRoad);
  }

  // 4. Dynamic Parabolic Main Cables (InstancedMesh tubular spine segments updated smoothly every frame)
  const cableStep = 4.0;
  const cableXs = [];
  for (let x = -GEO.SPLAY_X; x <= GEO.SPLAY_X + 0.01; x += cableStep) {
    cableXs.push(Math.min(GEO.SPLAY_X, x));
  }
  const cableSegsPerSide = cableXs.length - 1;
  const cableGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.0, 14);
  const cableMesh = new THREE.InstancedMesh(cableGeo, mats.cableSteel, cableSegsPerSide * 2);
  cableMesh.castShadow = true;
  root.add(cableMesh);

  // 5. Bolted Cable Band Clamps & Vertical Suspender Ropes (InstancedMesh)
  const suspXs = [];
  for (let x = -185; x <= 185; x += GEO.SUSPENDER_STEP) {
    if (Math.abs(Math.abs(x) - GEO.TOWER_X) < 7) continue;
    suspXs.push(x);
  }
  const clampGeo = new THREE.CylinderGeometry(0.74, 0.74, 1.2, 14);
  const clampMesh = new THREE.InstancedMesh(clampGeo, mats.towerSteel, suspXs.length * 2);
  root.add(clampMesh);

  // Paired vertical suspender wire ropes (2 cables per clamp x 2 sides = 4 per X)
  const suspGeo = new THREE.CylinderGeometry(0.095, 0.095, 1.0, 8);
  const suspMesh = new THREE.InstancedMesh(suspGeo, mats.suspenderSteel, suspXs.length * 4);
  root.add(suspMesh);

  // 6. Hero Macro Cable Peel-Away mounted directly onto front main cable at x = -24, z = +7.6
  const cableCutaway = buildCableCutawayAssembly(mats);
  root.add(cableCutaway.group);

  // 7. Moving Vehicles (3 Hero Semi-Trucks + 8 Passenger Sedans)
  const truckSpecs = [
    { color: 0xe6e9ec, cab: 0xd14b34 },
    { color: 0x3b627e, cab: 0x2c4a61 },
    { color: 0xd9a13b, cab: 0xb88022 },
  ];
  const truckObjs = truckSpecs.map((s) => {
    const obj = buildTruck(s.color, s.cab, tex, mats.lampWarm);
    root.add(obj.group);
    return obj;
  });

  const carColors = [0xd9e1e8, 0x3a5a75, 0xc24c38, 0xe2e6ea, 0x4b5c6b, 0xd49a3a, 0x2b4559, 0xcfd6dd];
  const carObjs = carColors.map((c) => {
    const obj = buildSedan(c, tex, mats.lampWarm);
    root.add(obj);
    return obj;
  });

  scene.add(root);

  // Pre-allocated scratch math objects (zero per-frame allocations!)
  const _p0 = new THREE.Vector3();
  const _p1 = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _up = new THREE.Vector3(0, 1, 0);

  function update(state, mood) {
    const t = state.t;

    // Update dusk/twilight emissive beacons & streetlamps
    mats.beaconRed.emissiveIntensity = 0.4 + mood.lampInt * 2.2 * (0.65 + 0.35 * Math.sin(t * 4.5));
    mats.lampWarm.emissiveIntensity = 0.08 + mood.lampInt * 2.4;

    // 1. Update Articulated Deck Segments (vertical sag + Act 6 torsional twist + blunt-vs-airfoil toggle)
    for (let i = 0; i < deckSegs.length; i++) {
      const ds = deckSegs[i];
      const y = deckYAt(ds.cx, t);
      const slope = deckSlopeAt(ds.cx, t);
      const twist = deckTwistAt(ds.cx, t);
      ds.seg.position.y = y;
      ds.seg.rotation.z = Math.atan(slope);
      ds.seg.rotation.x = twist;

      if (ds.isCenterDemo) {
        const showBlunt = state.bluntFactor > 0.03;
        ds.bluntGroup.visible = showBlunt;
        if (showBlunt) {
          ds.bluntGroup.scale.set(1, Math.max(0.05, state.bluntFactor), 1);
        }
      }
    }

    // 2. Update Twin Dynamic Parabolic Main Cables
    let cIdx = 0;
    for (const sz of [-1, 1]) {
      const z = sz * GEO.CABLE_Z;
      for (let i = 0; i < cableSegsPerSide; i++) {
        const x0 = cableXs[i];
        const x1 = cableXs[i + 1];
        // Hide the single normal cable segment occupied by the hero macro cutaway during S5 peel!
        const isCutZone = sz > 0 && state.cablePeel > 0.01 && x0 >= -28.5 && x1 <= -19.5;
        if (isCutZone) {
          _scale.set(0.0001, 0.0001, 0.0001);
          _mat4.compose(_p0.set(0, -500, 0), _quat.identity(), _scale);
          cableMesh.setMatrixAt(cIdx++, _mat4);
          continue;
        }
        _p0.set(x0, cableYAt(x0, t), z);
        _p1.set(x1, cableYAt(x1, t), z);
        _dir.subVectors(_p1, _p0);
        const len = _dir.length();
        _mid.addVectors(_p0, _p1).multiplyScalar(0.5);
        _quat.setFromUnitVectors(_up, _dir.normalize());
        _scale.set(1, len + 0.14, 1);
        _mat4.compose(_mid, _quat, _scale);
        cableMesh.setMatrixAt(cIdx++, _mat4);
      }
    }
    cableMesh.instanceMatrix.needsUpdate = true;

    // 3. Update Hero Macro Cable Cutaway pose & peel animation (aligned to cable tangent at x = -24)
    const cutX = -24.0;
    const cutY = cableYAt(cutX, t);
    const cutSlope = (cableYAt(cutX + 1.0, t) - cableYAt(cutX - 1.0, t)) * 0.5;
    cableCutaway.group.visible = state.shotId === "S5" || state.cablePeel > 0.01;
    cableCutaway.group.position.set(cutX, cutY, GEO.CABLE_Z);
    cableCutaway.group.rotation.set(0, 0, Math.atan(cutSlope));
    cableCutaway.setPeel(state.cablePeel);

    // 4. Update Cable Band Clamps & Vertical Suspender Ropes (100% locked to deformed cable & deck!)
    let clIdx = 0;
    let spIdx = 0;
    for (const sz of [-1, 1]) {
      const z = sz * GEO.CABLE_Z;
      for (let i = 0; i < suspXs.length; i++) {
        const x = suspXs[i];
        const cy = cableYAt(x, t);
        const dy = deckYAt(x, t);
        const twist = deckTwistAt(x, t);
        const deckEdgeY = dy - 0.55 + Math.sin(twist) * z;
        const slope = (cableYAt(x + 1.0, t) - cableYAt(x - 1.0, t)) * 0.5;

        // Clamp aligned to cable tangent
        _dir.set(1, slope, 0).normalize();
        _quat.setFromUnitVectors(_up, _dir);
        _scale.set(1, 1, 1);
        _mat4.compose(_p0.set(x, cy, z), _quat, _scale);
        clampMesh.setMatrixAt(clIdx++, _mat4);

        // Paired vertical suspender wire ropes connecting cable band -> deck edge
        const ropeLen = Math.max(0.5, cy - deckEdgeY);
        const ropeMidY = (cy + deckEdgeY) * 0.5;
        _quat.identity();
        for (const dx of [-0.26, 0.26]) {
          _scale.set(1, ropeLen, 1);
          _mat4.compose(_p0.set(x + dx, ropeMidY, z), _quat, _scale);
          suspMesh.setMatrixAt(spIdx++, _mat4);
        }
      }
    }
    clampMesh.instanceMatrix.needsUpdate = true;
    suspMesh.instanceMatrix.needsUpdate = true;

    // 5. Update West Anchorage cutaway wall slice
    westAnchorage.setSlice(state.anchorageSlice);

    // 6. Update Vehicles locked accurately to roadbed surface, deck slope, and wheel travel rotation
    state.vehicles.trucks.forEach((v, idx) => {
      const obj = truckObjs[idx];
      const y = deckYAt(v.x, t);
      const slope = deckSlopeAt(v.x, t);
      const twist = deckTwistAt(v.x, t);
      obj.group.position.set(v.x, y + Math.sin(twist) * v.z, v.z);
      obj.group.rotation.set(twist, v.dir > 0 ? 0 : Math.PI, v.dir * Math.atan(slope));
      const spin = -(v.x / obj.wheelR);
      for (const axle of obj.axles) {
        axle.rotation.z = spin;
      }
    });

    state.vehicles.cars.forEach((v, idx) => {
      const obj = carObjs[idx];
      const y = deckYAt(v.x, t);
      const slope = deckSlopeAt(v.x, t);
      const twist = deckTwistAt(v.x, t);
      obj.position.set(v.x, y + Math.sin(twist) * v.z, v.z);
      obj.rotation.set(twist, v.dir > 0 ? 0 : Math.PI, v.dir * Math.atan(slope));
    });
  }

  // Expose standalone asset builders for neutral-light Look-Dev Asset QA sheets!
  function createStandaloneAssets() {
    const qaTower = buildTowerAssembly(mats);
    const qaCable = buildCableCutawayAssembly(mats);
    qaCable.setPeel(0.72);
    const qaAnchorage = buildAnchorageAssembly(mats, -1);
    qaAnchorage.setSlice(0.95);
    const qaDeckWrap = new THREE.Group();
    const { seg } = buildDeckSegmentMesh(mats, 16.0);
    qaDeckWrap.add(seg);
    const qaTruck = buildTruck(0xe6e9ec, 0xd14b34, tex, mats.lampWarm);
    qaTruck.group.position.set(0, 0.08, 2.55);
    qaDeckWrap.add(qaTruck.group);

    return {
      tower: qaTower,
      cableCutaway: qaCable.group,
      anchorage: qaAnchorage.group,
      deckSection: qaDeckWrap,
    };
  }

  return { root, update, createStandaloneAssets, suspXs };
}
