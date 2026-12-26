// node bot/studio/film.mjs stories out.mp4        full video
// node bot/studio/film.mjs stories sheet.png 0.5  contact sheet, one picture every 0.5 s
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { createRequire } from "node:module";
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
let pw; try { pw = createRequire(import.meta.url)("playwright"); } catch { pw = createRequire("/opt/node22/lib/node_modules/")("playwright"); }
const [skit, out, every] = process.argv.slice(2); if (!skit || !out) { console.error("Usage: film.mjs <skit> <out.mp4|sheet.png> [seconds]"); process.exit(1); }
const types = { ".js": "text/javascript", ".html": "text/html", ".ttf": "font/ttf" };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "film-")), url = `http://127.0.0.1:${server.address().port}/studio/index.html?skit=${skit}`, sheet = !!every, N = os.cpus().length;
const browser = await pw.chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }); let sounds, frames;
await Promise.all(Array.from({ length: N }, async (_, w) => {
  const p = await browser.newPage(); p.on("pageerror", (e) => { console.error(e.message); process.exit(1); }); p.on("console", (m) => m.type() === "error" && console.error(m.text()));
  p.setDefaultTimeout(0); await p.goto(url); await p.waitForFunction(() => window.studio); const s = await p.evaluate(() => ({ f: studio.frames, s: studio.sounds })); frames = s.f; sounds = s.s;
  const list = sheet ? Array.from({ length: Math.ceil(frames / (every * 30)) }, (_, i) => Math.round(i * every * 30)) : Array.from({ length: frames }, (_, i) => i);
  for (let j = w; j < list.length; j += N) fs.writeFileSync(`${tmp}/${String(j).padStart(5, "0")}.jpg`, Buffer.from(await p.evaluate(([i, k]) => studio.draw(i, k), [list[j], sheet ? .5 : 1]), "base64"));
}));
await browser.close(); server.close();
const run = (c, a) => { const r = spawnSync(c, a, { stdio: "inherit" }); if (r.status) process.exit(r.status || 1); };
if (sheet) run("ffmpeg", ["-v", "error", "-y", "-i", `${tmp}/%05d.jpg`, "-vf", "scale=270:-1,tile=8x5", "-frames:v", "1", out]);
else { fs.writeFileSync(`${tmp}/s.json`, JSON.stringify({ sounds, length: frames / 30 })); run("python3", [`${here}/sound.py`, `${tmp}/s.json`, `${tmp}/a.wav`]);
  run("ffmpeg", ["-v", "error", "-y", "-framerate", "30", "-i", `${tmp}/%05d.jpg`, "-i", `${tmp}/a.wav`, "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", out]); }
fs.rmSync(tmp, { recursive: true }); console.log(out);
