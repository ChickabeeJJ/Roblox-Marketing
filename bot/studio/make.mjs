// node bot/studio/make.mjs [how many]
// Writes a story nobody has seen, films it, and leaves <name>.mp4 + <name>.json in bot/out for run.py to send.
// Every second video is a puzzle (puzzle.js): people watch those longer than the skits.
// bot/made.json remembers every story ever told, so none is told twice.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { next } from "./story.js"; import { next as puzzle } from "./puzzle.js"; import { film } from "./film.mjs";
const bot = path.dirname(path.dirname(fileURLToPath(import.meta.url))), log = path.join(bot, "made.json"), out = path.join(bot, "out");
const history = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, "utf8")) : []; fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(path.join(bot, f), "utf8")), { songs, fits } = read("songs.json"), auto = read("config.json").mode === "auto"; // nobody can add a song in auto mode, so only then the bot plays its own beats
let left = Math.max(1, Math.min(4, +process.argv[2] || 1)), tries = 0;
while (left > 0) {
  const isPuzzle = (h) => h.key.startsWith("puzzle"), turn = history.length > 0 && !isPuzzle(history.at(-1)), start = Math.floor(Math.random() * 1e9);
  const s = turn ? puzzle(history, start) : next(history.filter((h) => !isPuzzle(h)), start), name = `${s.plot}-${s.seed}`, file = path.join(out, `${name}.mp4`);
  console.log(`Story ${s.seed}: ${s.title} / ${s.caption}`);
  try { const secs = await film(`${turn ? "puzzle" : "story"}:${s.seed}`, file, 0, auto); if (fs.statSync(file).size < 400000) throw new Error("the video came out empty"); fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ caption: s.caption, tags: s.tags, title: s.title, seconds: secs, ...(auto ? {} : { song: songs[fits[s.plot][s.seed % fits[s.plot].length]] }) }, null, 2)); }
  catch (e) { fs.rmSync(file, { force: true }); if (++tries > 1) throw e; console.error(`Trying another story: ${e.message}`); continue; }
  history.push({ key: s.key, caption: s.caption, seed: s.seed, at: new Date().toISOString() }); fs.writeFileSync(log, JSON.stringify(history, null, 1)); left--;
}
