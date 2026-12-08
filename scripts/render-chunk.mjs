#!/usr/bin/env node
/**
 * Deterministic single-chunk Playwright -> FFmpeg frame renderer for GitHub Actions matrix.
 * Renders frames [startFrame, endFrame) at exact fps and resolution into an H.264 MP4 chunk
 * compatible with lossless `ffmpeg -f concat -c copy`.
 *
 * Usage:
 *   node scripts/render-chunk.mjs <filmDir>
 *     --start-frame 0 --end-frame 126 --fps 24 --size 720x1280
 *     --out out/chunks/chunk_00.mp4 [--crf 22] [--preset fast] [--angle swiftshader] [--q key=val]
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { spawn } from "node:child_process";
import { loadPlaywright, openFilmPage, parseSize, startServer } from "./_page.mjs";

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      const isBool = !next || next.startsWith("--");
      flags[k] = isBool ? true : next;
      if (!isBool) i++;
    } else {
      pos.push(a);
    }
  }
  return { flags, pos };
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));
  if (flags.help || !pos.length) {
    console.log(
      "Usage: node render-chunk.mjs <filmDir> --start-frame N --end-frame M " +
        "[--fps 24] [--size 720x1280] [--crf 22] [--preset fast] [--angle swiftshader] --out chunk.mp4"
    );
    process.exit(flags.help ? 0 : 2);
  }

  const filmDir = path.resolve(pos[0]);
  const startFrame = Number(flags["start-frame"]);
  const endFrame = Number(flags["end-frame"]);
  const fps = Number(flags.fps || 24);
  const crf = String(flags.crf ?? 22);
  const preset = String(flags.preset || "fast");
  const { width, height } = parseSize(flags.size || "720x1280");
  const outPath = path.resolve(flags.out || path.join(filmDir, "out/chunks/chunk.mp4"));

  if (!Number.isInteger(startFrame) || !Number.isInteger(endFrame) || startFrame < 0 || endFrame <= startFrame) {
    throw new Error(`Invalid frame range [${startFrame}, ${endFrame})`);
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const playwright = loadPlaywright(filmDir);
  const srv = await startServer(filmDir);
  let ctx = null;
  let ff = null;

  try {
    ctx = await openFilmPage(playwright, srv.url, {
      width,
      height,
      angle: flags.angle,
      query: flags.q || "",
    });
    const cdp = await ctx.page.context().newCDPSession(ctx.page);

    ff = spawn(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-c:v",
        "mjpeg",
        "-i",
        "-",
        "-vf",
        "scale=in_range=full:out_range=tv,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        preset,
        "-crf",
        crf,
        "-g",
        String(fps * 2),
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        "tv",
        "-video_track_timescale",
        String(fps * 1000),
        "-movflags",
        "+faststart",
        outPath,
      ],
      { stdio: ["pipe", "inherit", "inherit"] }
    );

    let ffErr = null;
    const closed = new Promise((resolve) => {
      ff.on("error", (e) => {
        ffErr = e;
        resolve(-1);
      });
      ff.on("close", resolve);
    });
    ff.stdin.on("error", () => {
      ffErr ??= new Error("ffmpeg stdin closed early");
    });

    const total = endFrame - startFrame;
    const t0 = Date.now();
    console.log(`Rendering chunk [${startFrame}, ${endFrame}) = ${total} frames (${width}x${height} @ ${fps}fps)...`);

    for (let f = startFrame; f < endFrame && !ffErr; f++) {
      await ctx.page.evaluate(async (sec) => {
        await window.render(sec);
      }, f / fps);

      if (ctx.getFatal()) throw ctx.getFatal();

      const { data } = await cdp.send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 95,
        fromSurface: true,
        optimizeForSpeed: true,
      });
      const buf = Buffer.from(data, "base64");
      if (ffErr) break;
      if (!ff.stdin.write(buf)) {
        await Promise.race([new Promise((r) => ff.stdin.once("drain", r)), closed]);
      }

      const done = f - startFrame + 1;
      if (done % 30 === 0 || f === endFrame - 1) {
        const lost = await ctx.glLost();
        if (lost) throw new Error(`WebGL context lost (${lost}) near frame ${f}`);
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`  ${done}/${total} frames (${elapsed}s)`);
      }
    }

    ff.stdin.end();
    const code = await closed;
    if (ffErr || code !== 0) {
      throw ffErr || new Error(`ffmpeg exited with code ${code}`);
    }
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`Chunk ready -> ${path.relative(process.cwd(), outPath)} (${kb} KB)`);
  } finally {
    if (ctx) await ctx.close();
    await srv.close();
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
