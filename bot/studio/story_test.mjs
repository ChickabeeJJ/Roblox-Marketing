// node bot/studio/story_test.mjs   checks thousands of stories without drawing them
import { write, next, PLOTS } from "./story.js"; import * as puzzle from "./puzzle.js";
export function check(n = 4000) {
  const bad = [], seen = new Set(), plots = {}; const say = (s, m) => bad.length < 20 && bad.push(`${s.seed} ${s.plot}: ${m}`);
  for (let i = 1; i <= n; i++) {
    const s = write(i), who = (k) => s.cast[k] || s.props[k]; seen.add(s.key); plots[s.plot] = (plots[s.plot] || 0) + 1;
    if (JSON.stringify(write(i)) !== JSON.stringify(s)) say(s, "not repeatable");
    if (s.length < 8 || s.length > 24) say(s, `length ${s.length}`);
    if (!s.caption || s.caption.length > 70) say(s, `caption "${s.caption}"`);
    if (s.tags.length !== 5 || !s.tags.includes("elementrag")) say(s, "tags");
    for (const b of s.beats) {
      for (const k of [...Object.keys({ ...b.go, ...b.do, ...b.face, ...b.turn, ...b.hit, ...b.flat, ...b.soot, ...b.aura, ...b.prop, ...b.attach }), ...(b.cam?.on || []), ...(b.say || []).map((x) => x[0])]) { if (!who(k)) say(s, `nobody called ${k}`); else if (who(k).scene !== b.scene) say(s, `${k} is in another scene`); }
      for (const [, text] of b.say || []) if (typeof text !== "string" || text.length > 34) say(s, `line "${text}"`);
      if (b.d > .01 && !b.cam) say(s, "no camera");
    }
    for (const m of s.music) if (!(m[3] > m[2])) say(s, `music ${m}`);
    const covered = s.music.reduce((a, m) => a + m[3] - m[2], 0) / s.length; if (covered < .4) say(s, `music covers only ${covered.toFixed(2)}`);
  }
  for (const p of Object.keys(PLOTS)) if (!plots[p]) bad.push(`${p} never comes up`);
  const h = []; for (let i = 0; i < 300; i++) { const s = next(h, i * 7919); if (h.some((x) => x.key === s.key)) bad.push("a story came back"); if (h.slice(-4).some((x) => x.key.split("-")[0] === s.plot)) bad.push("same kind too soon"); if (h.slice(-25).some((x) => x.caption === s.caption)) bad.push("same caption too soon"); h.push(s); }
  return { stories: n, different: seen.size, plots, bad };
}
/** Every puzzle has three different pets, a real answer on the shelf, and fits the time. */
export function checkPuzzles(n = 2000) {
  const bad = [], h = []; for (let i = 1; i <= n; i++) {
    const p = puzzle.write(i); if (JSON.stringify(puzzle.write(i)) !== JSON.stringify(p)) bad.push(`${i} not repeatable`);
    if (new Set(p.rounds.map((q) => q.pet)).size !== 3) bad.push(`${i} same pet twice`); if (p.length < 12 || p.length > 24) bad.push(`${i} length`); if (p.tags.length !== 5 || new Set(p.tags).size !== 5 || p.caption.length > 70) bad.push(`${i} text`);
    for (const q of p.rounds) if (q.col >= q.cols || q.row >= q.rows || !puzzle.PETS.includes(q.pet) || !puzzle.KINDS.includes(q.kind)) bad.push(`${i} no answer`);
    if (i <= 300) { const s = puzzle.next(h, i * 7919); if (h.some((x) => x.key === s.key)) bad.push("a puzzle came back"); h.push(s); }
  }
  return { puzzles: n, levels: puzzle.LEVELS.map((l) => l.length), bad: bad.slice(0, 20) };
}
if (typeof process !== "undefined") { const r = check(), q = checkPuzzles(); console.log(r, q); if (r.bad.length || q.bad.length) process.exit(1); }
