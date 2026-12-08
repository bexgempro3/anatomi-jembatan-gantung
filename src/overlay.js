import * as THREE from "three";
import { clamp, easeOutCubic, PALETTE, smoothstep } from "./palette.js";
import { CALLOUTS } from "./timeline.js";

function parseVttTime(str) {
  const [hms, ms] = str.trim().split(".");
  const [h, m, s] = hms.split(":").map(Number);
  return h * 3600 + m * 60 + s + Number(ms || 0) / 1000;
}

export function parseVtt(text) {
  const cues = [];
  const blocks = String(text || "").replace(/\r/g, "").split(/\n\n+/);
  for (const b of blocks) {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeLineIdx < 0) continue;
    const [a, c] = lines[timeLineIdx].split("-->");
    const start = parseVttTime(a);
    const end = parseVttTime(c);
    const body = lines.slice(timeLineIdx + 1).join("\n").trim();
    if (body) cues.push({ start, end, text: body });
  }
  return cues;
}

export function createOverlay(canvas, cues) {
  const ctx = canvas.getContext("2d");
  const _proj = new THREE.Vector3();

  function drawShadowText(text, x, y, { align = "center", fill = PALETTE.textLight, blur = 12, shadowAlpha = 0.9, strokeW = 3.2 } = {}) {
    ctx.textAlign = align;
    ctx.lineJoin = "round";
    ctx.shadowColor = `rgba(6, 15, 24, ${shadowAlpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    if (strokeW > 0) {
      ctx.strokeStyle = "rgba(6, 15, 24, 0.78)";
      ctx.lineWidth = strokeW;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  function drawOpeningTitle(w, h, t) {
    const alpha = smoothstep(0.35, 1.05, t) * (1 - smoothstep(4.35, 5.15, t));
    if (alpha <= 0.01) return;

    const lift = (1 - easeOutCubic(smoothstep(0.35, 1.15, t))) * 18;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textBaseline = "middle";

    // Kicker tucked cleanly into open upper morning sky
    ctx.font = '700 17px "JetBrains Mono", monospace';
    drawShadowText("ANATOMI REKAYASA SIPIL", w * 0.5, h * 0.105 + lift, {
      fill: "#E2ECF5",
      blur: 10,
      shadowAlpha: 0.78,
    });

    // Thin vermilion editorial accent rule
    const ruleW = 76 * easeOutCubic(smoothstep(0.5, 1.25, t));
    ctx.fillStyle = PALETTE.vermilionCss;
    ctx.fillRect(w * 0.5 - ruleW * 0.5, h * 0.128 + lift, ruleW, 3);

    // Bold two-line editorial display title
    ctx.font = '800 50px "Plus Jakarta Sans", sans-serif';
    drawShadowText("JEMBATAN", w * 0.5, h * 0.175 + lift, { blur: 18 });
    drawShadowText("GANTUNG", w * 0.5, h * 0.222 + lift, { blur: 18 });

    ctx.restore();
  }

  function drawForceLegend(w, h, state) {
    const hasTension = Math.max(state.tensionSuspender, state.tensionMain, state.laminarFactor, state.anchorForces);
    const hasComp = Math.max(state.compressionTower, state.compressionCaisson, state.bluntFactor, state.anchorForces);
    const alpha = clamp(Math.max(hasTension, hasComp), 0, 1);
    if (alpha <= 0.04) return;

    const items = [];
    if (hasTension > 0.08) {
      items.push({
        label: state.windDemoActive > 0.3 && state.laminarFactor > 0.2 ? "ALIRAN LAMINAR" : "GAYA TARIK",
        color: PALETTE.tensionCss,
        a: clamp(hasTension, 0, 1),
      });
    }
    if (hasComp > 0.08) {
      items.push({
        label: state.windDemoActive > 0.3 && state.bluntFactor > 0.2 ? "PUSARAN VORTEX" : "GAYA TEKAN",
        color: PALETTE.compressionCss,
        a: clamp(hasComp, 0, 1),
      });
    }
    if (!items.length) return;

    ctx.save();
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";
    let y = h * 0.055;
    const x = w * 0.065;

    for (const it of items) {
      ctx.globalAlpha = it.a * 0.94;
      // Glowing indicator dot + crisp floating label (zero bulky opaque box)
      ctx.beginPath();
      ctx.arc(x + 6, y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = it.color;
      ctx.shadowColor = it.color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      drawShadowText(it.label, x + 20, y + 0.5, {
        align: "left",
        fill: PALETTE.textLight,
        blur: 10,
        shadowAlpha: 0.9,
      });
      y += 28;
    }
    ctx.restore();
  }

  function drawCallouts(w, h, t, camera) {
    for (const c of CALLOUTS) {
      if (t < c.start || t > c.end) continue;
      const enter = easeOutCubic(smoothstep(c.start, c.start + 0.32, t));
      const exit = 1 - smoothstep(c.end - 0.32, c.end, t);
      const alpha = enter * exit;
      if (alpha <= 0.01) continue;

      // Project exact 3D anchor coordinate to 2D canvas pixels
      _proj.set(c.anchor[0], c.anchor[1], c.anchor[2]).project(camera);
      const ax = clamp((_proj.x * 0.5 + 0.5) * w, w * 0.12, w * 0.88);
      const ay = clamp((-_proj.y * 0.5 + 0.5) * h, h * 0.14, h * 0.74);

      const lx = c.boxNorm[0] * w;
      const ly = c.boxNorm[1] * h;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Floating Swiss editorial callout text (centered safely away from frame edges, zero bulky card boxes)
      const labelX = clamp(lx, w * 0.14, w * 0.56);
      const elbowX = ax + (labelX - ax) * 0.45;
      const elbowY = ly + 10;
      const dx1 = elbowX - ax;
      const dy1 = elbowY - ay;
      const p1 = clamp(enter * 1.4, 0, 1);
      const p2 = clamp((enter - 0.35) * 1.55, 0, 1);

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = c.accent;
      ctx.shadowColor = "rgba(8, 18, 28, 0.85)";
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + dx1 * p1, ay + dy1 * p1);
      if (p2 > 0) {
        const endX = clamp(elbowX + 210, elbowX + 120, w * 0.92);
        ctx.lineTo(elbowX + (endX - elbowX) * p2, elbowY);
      }
      ctx.stroke();

      // Ringed micro anchor dot on 3D feature
      ctx.beginPath();
      ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = c.accent;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ax, ay, 8.5, 0, Math.PI * 2);
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const tx = clamp(elbowX + 6, w * 0.08, w * 0.48);
      ctx.textBaseline = "bottom";
      ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
      drawShadowText(c.title, tx, ly + 4, { align: "left", fill: PALETTE.textLight, blur: 10, shadowAlpha: 0.92, strokeW: 3.4 });

      ctx.textBaseline = "top";
      ctx.font = '500 14.5px "JetBrains Mono", monospace';
      drawShadowText(c.sub, tx, ly + 16, { align: "left", fill: c.accent === "#F8FAFC" ? "#E2EDF7" : c.accent, blur: 10, shadowAlpha: 0.95, strokeW: 3.0 });

      ctx.restore();
    }
  }

  function drawSubtitles(w, h, t) {
    let active = null;
    for (const q of cues) {
      if (t >= q.start && t <= q.end) {
        active = q;
        break;
      }
    }
    if (!active) return;

    const fade =
      smoothstep(active.start, active.start + 0.14, t) *
      (1 - smoothstep(active.end - 0.14, active.end, t));
    if (fade <= 0.01) return;

    // Balanced 1-2 line wrapping (zero orphan 1-word 3rd lines!)
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = "middle";
    const maxWidth = w * 0.86;

    const flatText = active.text.replace(/\s+/g, " ").trim();
    const lines = [];
    if (ctx.measureText(flatText).width <= maxWidth) {
      lines.push(flatText);
    } else {
      const words = flatText.split(" ");
      let bestSplit = Math.ceil(words.length / 2);
      let bestScore = Infinity;
      for (let i = 1; i < words.length; i++) {
        const l1 = words.slice(0, i).join(" ");
        const l2 = words.slice(i).join(" ");
        const w1 = ctx.measureText(l1).width;
        const w2 = ctx.measureText(l2).width;
        const overflow = Math.max(0, w1 - maxWidth) + Math.max(0, w2 - maxWidth);
        const score = overflow * 10 + Math.abs(w1 - w2);
        if (score < bestScore) {
          bestScore = score;
          bestSplit = i;
        }
      }
      lines.push(words.slice(0, bestSplit).join(" "), words.slice(bestSplit).join(" "));
    }

    const lineH = 34;
    const baseY = h * 0.86 - ((lines.length - 1) * lineH) * 0.5;
    for (let i = 0; i < lines.length; i++) {
      drawShadowText(lines[i], w * 0.5, baseY + i * lineH, {
        align: "center",
        fill: PALETTE.textLight,
        blur: 14,
        shadowAlpha: 0.96,
        strokeW: 3.8,
      });
    }
    ctx.restore();
  }

  function render(state, camera, { hideHud = false } = {}) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (hideHud) return;

    drawOpeningTitle(w, h, state.t);
    drawForceLegend(w, h, state);
    drawCallouts(w, h, state.t, camera);
    drawSubtitles(w, h, state.t);

    // Subtle crisp opening fade-in from dark coastal blue (zero black fade-out at end)
    if (state.fadeIn < 0.999) {
      ctx.fillStyle = `rgba(10, 24, 38, ${(1 - state.fadeIn).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  return { render };
}
