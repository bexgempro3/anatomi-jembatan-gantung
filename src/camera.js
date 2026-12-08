import * as THREE from "three";
import { easeInOutCubic, easeOutCubic, lerp, smoothstep } from "./palette.js";
import { cableBaseY } from "./timeline.js";

const _pos = new THREE.Vector3();
const _tgt = new THREE.Vector3();

function setShotCam(cam, px0, py0, pz0, px1, py1, pz1, tx0, ty0, tz0, tx1, ty1, tz1, u, fov0, fov1 = fov0) {
  const e = easeInOutCubic(u);
  _pos.set(lerp(px0, px1, e), lerp(py0, py1, e), lerp(pz0, pz1, e));
  _tgt.set(lerp(tx0, tx1, e), lerp(ty0, ty1, e), lerp(tz0, tz1, e));
  cam.fov = lerp(fov0, fov1, e);
  cam.position.copy(_pos);
  cam.lookAt(_tgt);
  cam.updateProjectionMatrix();
}

/**
 * Computes exact vertical 9:16 cinema framing across all 12 VTT-locked shots.
 * Zero allocations; all corridors maintain safe clearance from towers, water, and cliffs.
 */
export function updateCamera(cam, state) {
  const { shotId, shotU, t, leadTruckX } = state;

  switch (shotId) {
    case "S1": {
      // Hero bay-to-tower vertical establishing shot: West Tower crown, main span, truck & cargo ship in bay!
      setShotCam(
        cam,
        -18, 16.0, 134,
        -32, 24.0, 116,
        -76, 48.0, 0,
        -80, 52.0, 0,
        shotU,
        64, 60
      );
      break;
    }

    case "S2": {
      // High 3/4 span overview pushing toward mid-span truck convoy with zero pillars below
      setShotCam(
        cam,
        44, 52.0, 126,
        24, 44.0, 96,
        -12, 34.0, 0,
        -4, 30.5, 0,
        shotU,
        54, 50
      );
      break;
    }

    case "S3": {
      // Roadway eye-level tracking alongside lead heavy semi-truck showing elastic deck sag with clean breathing room
      const tx = leadTruckX;
      const e = easeOutCubic(shotU);
      const cx = tx + lerp(18.0, 13.5, e);
      const cy = lerp(34.8, 32.8, e);
      const cz = lerp(24.5, 20.5, e);
      cam.fov = lerp(48, 45, e);
      cam.position.set(cx, cy, cz);
      cam.lookAt(tx + 2.2, lerp(31.2, 30.2, e), 2.5);
      cam.updateProjectionMatrix();
      break;
    }

    case "S4": {
      // Low-to-high upward tilt along tall 25m vertical suspenders at West quarter-span (x = -55, cable at y = 55m!)
      setShotCam(
        cam,
        -38, 32.5, 28.0,
        -44, 43.0, 32.0,
        -55, 36.0, 7.6,
        -58, 48.0, 7.6,
        shotU,
        54, 52
      );
      break;
    }

    case "S5": {
      // Macro cutaway on front main cable centered at x = -22, z = 7.6 as solid wrapping sleeve slides open
      const cy = cableBaseY(-22);
      setShotCam(
        cam,
        -28.5, cy + 1.5, 19.2,
        -22.4, cy + 0.6, 15.8,
        -22.2, cy + 0.1, 7.6,
        -21.6, cy + 0.0, 7.6,
        shotU,
        42, 36
      );
      break;
    }

    case "S6": {
      // Dramatic 3/4 elevation sweep showing full glowing Cyan parabolic curve spanning both towers
      setShotCam(
        cam,
        -126, 62.0, 142,
        -36, 54.0, 168,
        -18, 54.0, 0,
        14, 50.0, 0,
        shotU,
        56, 54
      );
      break;
    }

    case "S7": {
      // Sweeping summit arc around West Tower grooved cast-steel saddle redirecting pull -> push
      setShotCam(
        cam,
        -82, 115.0, 35.0,
        -95, 111.5, 25.5,
        -105, 105.0, 6.0,
        -105, 102.5, 5.5,
        shotU,
        42, 38
      );
      break;
    }

    case "S8": {
      // Waterline Split Cutaway plunge: chase Amber compression down tower -> underwater bedrock caisson
      const plungeU = smoothstep(0.0, 0.72, shotU);
      const settleU = smoothstep(0.55, 1.0, shotU);
      const camX = lerp(-80, -89, plungeU) + lerp(0, -5, settleU);
      const camY = lerp(56.0, -14.0, easeInOutCubic(plungeU)) + lerp(0, -3.0, settleU);
      const camZ = lerp(62.0, 58.0, plungeU) + lerp(0, 6.0, settleU);
      const tgtY = lerp(34.0, -16.5, easeInOutCubic(plungeU)) + lerp(0, -2.5, settleU);
      cam.fov = lerp(52, 56, plungeU);
      cam.position.set(camX, camY, camZ);
      cam.lookAt(-105, tgtY, 1.5);
      cam.updateProjectionMatrix();
      break;
    }

    case "S9": {
      // Golden-hour Cliffside Earth-Slice inside clear coastal sightline corridor (zero cliff occlusion!)
      setShotCam(
        cam,
        -180, 25.5, 36.0,
        -201, 18.8, 33.5,
        -204, 18.5, 6.5,
        -205, 18.0, 6.5,
        shotU,
        48, 45
      );
      break;
    }

    case "S10": {
      // Stormy dusk locked cross-section tripod with subtle wind micro-shake on blunt girder vortex flutter
      const windJitter = Math.sin(t * 21.0) * 0.08 * state.windIntensity;
      setShotCam(
        cam,
        32.0, 35.2 + windJitter, 26.5,
        28.5, 33.8 - windJitter, 24.5,
        0.0, 29.8, 2.5,
        0.0, 29.4, 2.5,
        shotU,
        48, 46
      );
      break;
    }

    case "S11": {
      // Smooth steady cross-section glide along tapered airfoil fairing splitting Cyan laminar flow
      setShotCam(
        cam,
        28.0, 33.8, 24.0,
        21.0, 32.5, 19.5,
        0.0, 29.5, 2.0,
        0.0, 29.6, 1.5,
        shotU,
        46, 44
      );
      break;
    }

    case "S12":
    default: {
      // Grand sapphire-and-gold twilight crane reveal framing West Tower crown, glowing cables, deck & bay!
      setShotCam(
        cam,
        14, 38.0, 96,
        -22, 62.0, 196,
        -52, 40.0, 0,
        -68, 48.0, 0,
        shotU,
        54, 62
      );
      break;
    }
  }
}
