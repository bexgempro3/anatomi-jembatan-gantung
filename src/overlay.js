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

  function drawShadowText(text, x, y, { align = "center", fill = PALETTE.textLight, blur = 14, shadowAlpha = 0.88 } = {}) {
    ctx.textAlign = align;
    ctx.shadowColor = `rgba(7, 17, 27, ${shadowAlpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    // Crisp secondary micro-outline pass for legibility over bright sunlit clouds
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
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

      // Crisp 1.5px hairline bent leader line from 3D anchor dot -> label underline
      const elbowX = ax + (lx - ax) * 0.45;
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
        const endX = lx + (lx >= ax ? 110 : -110);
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

      // Floating Swiss editorial callout text (zero bulky boxed card!)
      const align = lx >= ax ? "left" : "right";
      const tx = lx >= ax ? elbowX + 6 : elbowX - 6;
      ctx.textBaseline = "bottom";
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      drawShadowText(c.title, tx, ly + 4, { align, fill: PALETTE.textLight, blur: 12, shadowAlpha: 0.92 });

      ctx.textBaseline = "top";
      ctx.font = '500 15px "JetBrains Mono", monospace';
      drawShadowText(c.sub, tx, ly + 16, { align, fill: c.accent === "#F8FAFC" ? "#DCE8F2" : c.accent, blur: 10, shadowAlpha: 0.92 });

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

    // Auto-wrap neatly to <= 2 balanced lines for 9:16 portrait readability
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = '700 27px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = "middle";
    const maxWidth = w * 0.84;

    const rawLines = active.text.split("\n");
    const lines = [];
    for (const rl of rawLines) {
      if (ctx.measureText(rl).width <= maxWidth) {
        lines.push(rl);
      } else {
        const words = rl.split(" ");
        let cur = "";
        for (const wd of words) {
          const cand = cur ? `${cur} ${wd}` : wd;
          if (ctx.measureText(cand).width > maxWidth && cur) {
            lines.push(cur);
            cur = wd;
          } else {
            cur = cand;
          }
        }
        if (cur) lines.push(cur);
      }
    }

    const lineH = 36;
    const baseY = h * 0.855 - ((lines.length - 1) * lineH) * 0.5;
    for (let i = 0; i < lines.length; i++) {
      drawShadowText(lines[i], w * 0.5, baseY + i * lineH, {
        align: "center",
        fill: PALETTE.textLight,
        blur: 16,
        shadowAlpha: 0.96,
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
