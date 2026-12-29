// node bot/studio/film.mjs stories out.mp4         a hand-made skit
// node bot/studio/film.mjs story:123 out.mp4       story number 123 from story.js
// node bot/studio/film.mjs puzzle:123 out.mp4      puzzle number 123 from puzzle.js
// node bot/studio/film.mjs story:123 sheet.png 0.5 contact sheet, one picture every 0.5 s
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const types = { ".js": "text/javascript", ".html": "text/html", ".ttf": "font/ttf", ".png": "image/png" };
const run = (c, a) => { const r = spawnSync(c, a, { stdio: "inherit" }); if (r.status !== 0) throw new Error(`${c} failed`); };

// beats = false leaves only the sound effects, so a trending song can be added in the TikTok or YouTube app
export async function film(what, out, every, beats = true) {
  let pw; try { pw = createRequire(import.meta.url)("playwright"); } catch { pw = createRequire("/opt/node22/lib/node_modules/")("playwright"); }
  const [skit, seed = ""] = what.split(":"), sheet = !!every, N = Math.max(1, os.cpus().length), t0 = Date.now();
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "film-")), url = `http://127.0.0.1:${server.address().port}/studio/${skit === "puzzle" ? "puzzle" : "index"}.html?skit=${skit}&seed=${seed}`;
  const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], browser = await pw.chromium.launch({ args }).catch(() => pw.chromium.launch({ args, channel: "chrome" }));
  try {
    const open = async () => { const p = await browser.newPage(); p.on("console", (m) => m.type() === "error" && console.error(m.text())); p.setDefaultTimeout(0); await p.goto(url);
      await p.waitForFunction(() => window.studio || window.failed, null, { timeout: 180000 }); const bad = await p.evaluate(() => window.failed); if (bad) throw new Error(bad); return p; };
    const shoot = (p, i, k) => p.evaluate(([i, k]) => studio.draw(i, k), [i, k]), first = await open(), s = await first.evaluate(() => ({ fps: studio.fps || 30, frames: studio.frames, sounds: studio.sounds, music: studio.music }));
    let scale = sheet ? .4 : .75; // the picture is drawn at 810x1440 and the words at full 1080x1920
    if (!sheet) { await shoot(first, 0, scale); const a = Date.now(); await shoot(first, 0, scale); const min = (Date.now() - a) * s.frames / 60000; console.log(`${s.frames} frames, about ${min.toFixed(0)} min of drawing`); if (min > 40) { scale = .5; console.log("Slow machine: drawing smaller"); } }
    const list = Array.from({ length: sheet ? Math.ceil(s.frames / (every * s.fps)) : s.frames }, (_, i) => sheet ? Math.round(i * every * s.fps) : i), pages = [first, ...await Promise.all(Array.from({ length: N - 1 }, open))];
    await Promise.all(pages.map(async (p, w) => { for (let j = w; j < list.length; j += N) fs.writeFileSync(`${tmp}/${String(j).padStart(5, "0")}.jpg`, Buffer.from(await shoot(p, list[j], scale), "base64")); }));
    if (sheet) run("ffmpeg", ["-v", "error", "-y", "-i", `${tmp}/%05d.jpg`, "-vf", "scale=270:-1,tile=8x5", "-frames:v", "1", out]);
    else {
      fs.writeFileSync(`${tmp}/s.json`, JSON.stringify({ sounds: s.sounds, music: beats ? s.music : [], length: s.frames / s.fps })); run("python3", [`${here}/sound.py`, `${tmp}/s.json`, `${tmp}/a.wav`]);
      run("ffmpeg", ["-v", "error", "-y", "-framerate", String(s.fps), "-i", `${tmp}/%05d.jpg`, "-i", `${tmp}/a.wav`, "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out]);
    }
    console.log(`${out} (${((Date.now() - t0) / 60000).toFixed(1)} min)`); return s.frames / s.fps;
  } finally { await browser.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, out, every] = process.argv.slice(2); if (!what || !out) { console.error("Usage: film.mjs <skit|story:number> <out.mp4|sheet.png> [seconds]"); process.exit(1); }
  await film(what, out, +every || 0);
}
