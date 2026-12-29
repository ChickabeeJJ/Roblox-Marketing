// "Find the wrong one": shelves full of the same pet, one of them is different. Three rounds; the last one is never solved on screen.
// write(seed) plans a puzzle (also used by make.mjs and the test). In a browser this file also draws it (puzzle.html?seed=1).
import { mulberry, TAGS } from "./story.js";
export const FPS = 60, W = 1080, H = 1920;
// How much of the picture changes: whole pet in a new colour, one part in a new colour (0 = nothing to paint). Measured, not guessed.
const COLOUR = { aurorix: [1.9, 2.3], bubbly: [2.1, 2.2], cinder: [2.1, 2.1], clamber: [1.6, 1.9], drakelet: [2.3, 0], emberling: [2.1, .9], finnow: [3.6, 1.1], frostkit: [.8, 0], gustail: [1.4, .4], hootlet: [2, 1.2], jewelby: [2.6, 1.5], kaleidrake: [2, 3.3], lumoth: [1.4, 2], magmole: [1.2, 1], mosskin: [1.3, .7], opaline: [.5, .7], pebbit: [.3, .6], prismail: [1.6, 2.3], puffle: [.4, .3], regalion: [3, 3.8], sproutling: [1.3, 0], stellune: [1.8, 0], tidewyrm: [2.5, 1], titanook: [2.3, 1.3], umbrill: [1.9, 3.7], zapkit: [2.2, .9] };
const FRONT = ["aurorix", "drakelet", "gustail", "hootlet", "kaleidrake", "lumoth", "sproutling", "stellune", "umbrill"]; // look almost the same in a mirror
export const PETS = Object.keys(COLOUR), KINDS = ["tint", "paint", "mirror", "small"];
const between = (lo, hi) => PETS.flatMap((p) => ["tint", "paint"].filter((_, i) => COLOUR[p][i] >= lo && COLOUR[p][i] < hi).map((k) => [p, k]));
export const LEVELS = [between(1.9, 9), [...between(.9, 1.5), ...PETS.filter((p) => !FRONT.includes(p)).map((p) => [p, "mirror"])], [...between(.3, .9), ...PETS.map((p) => [p, "small"]), ...FRONT.map((p) => [p, "mirror"])]];
const SIZES = [[3, 4], [4, 4], [4, 5]], LOOK = [4.5, 5.5, 6.5], SHOW = 1.3;                   // columns and rows, seconds to look, seconds of answer
const HEADS = [["ONE OF THEM IS WRONG", "FIND THE WRONG ONE", "ONE IS NOT LIKE THE REST"], ["TOO EASY? NOW THIS", "OK, NOW THIS ONE", "FASTER THIS TIME"], ["LAST ONE. NO ANSWER", "I WON'T SHOW THIS ONE", "THIS ONE IS HARD"]];
const CAPTIONS = ["The last one has no answer. Comment the spot 👀", "Comment the last spot, like B3 👀", "Did you get all 3? Comment the last spot 👇", "Nobody shows you the last one. Which spot? 👀", "Find the last one and comment the spot 👇"];

export function write(seed) {
  const r = mulberry(seed), pick = (a) => a[Math.floor(r() * a.length)], used = [], paint = Math.floor(r() * 5); let t = 0;
  const rounds = SIZES.map(([cols, rows], i) => {
    const [pet, kind] = pick(LEVELS[i].filter(([p]) => !used.includes(p))), col = Math.floor(r() * cols), row = Math.floor(r() * rows), at = t; used.push(pet); t += LOOK[i] + (i < 2 ? SHOW : 0);
    return { pet, cols, rows, col, row, spot: "ABCDE"[row] + (col + 1), kind, head: pick(HEADS[i]), wall: (paint + i * 2) % 5, at, solve: at + LOOK[i], end: t };
  });
  const sounds = []; for (const [i, q] of rounds.entries()) { sounds.push([i ? "whoosh" : "pop", q.at]); for (let s = 3; s > 0; s--) sounds.push(["boop", q.solve - s]); if (i < 2) sounds.push(["ding", q.solve]); }
  const caption = pick(CAPTIONS), tags = ["roblox", "elementrag", "findthedifference", "puzzle", pick(TAGS.extra.slice(0, 5))];
  return { seed, plot: "puzzle", key: "puzzle-" + rounds.map((q) => `${q.pet}.${q.kind}.${q.spot}`).join("-"), rounds, length: t, sounds, music: [["phonk", seed % 1000, 0, t, .5]], caption, title: "Find the wrong one", tags };
}
export function next(history, start) { // never the same puzzle, never the caption of the last three
  const old = new Set(history.map((x) => x.key)), said = history.filter((x) => x.key.startsWith("puzzle")).slice(-3).map((x) => x.caption);
  for (let s = start; ; s++) { const p = write(s); if (!old.has(p.key) && !said.includes(p.caption)) return p; }
}

/* ------------------------------------------------------------- drawing */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => 1 - (1 - clamp(x)) ** 3;
const WALLS = [["#2f6f6b", "#245551"], ["#8a3f4c", "#6d303b"], ["#3d5488", "#2f416b"], ["#a8702f", "#875822"], ["#5c7a3a", "#475f2c"]]; // painted boards: light, dark

function hsl(r, g, b) { const a = Math.max(r, g, b), i = Math.min(r, g, b), l = (a + i) / 2, d = a - i; if (!d) return [0, 0, l]; const h = a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]; }
function rgb(h, s, l) { const f = (n) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
export function trim(img) { // cut the empty edge away, so every pet stands on its shelf and is as big as it can be
  const n = img.naturalWidth, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0); const p = g.getImageData(0, 0, n, n).data; let x0 = n, x1 = 0, y0 = n, y1 = 0;
  for (let i = 0; i < n * n; i++) if (p[i * 4 + 3] > 60) { const x = i % n, y = i / n | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.max(x1 - x0, y1 - y0) + 3, o = document.createElement("canvas"); o.width = o.height = 320; o.getContext("2d").drawImage(img, (x0 + x1 + 1 - s) / 2, y1 + 2 - s, s, s, 0, 0, 320, 320); return o;
}
export function wrong(img, kind) { // the odd one out, as a picture of its own
  const n = img.width, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true });
  if (kind === "mirror") { g.translate(n, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); return c; }
  if (kind === "small") { const s = .86; g.drawImage(img, n * (1 - s) / 2, n * (1 - s), n * s, n * s); return c; }
  g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, n, n), p = d.data, bins = new Array(12).fill(0), hue = new Float32Array(n * n).fill(-1); let all = 0;
  for (let i = 0; i < n * n; i++) { if (p[i * 4 + 3] < 40) continue; all++; const [h, s, l] = hsl(p[i * 4] / 255, p[i * 4 + 1] / 255, p[i * 4 + 2] / 255); if (s > .28 && l > .12 && l < .93) { hue[i] = h; bins[Math.floor(((h + 15) % 360) / 30)]++; } }
  // paint: one coloured part (a scarf, a horn) gets another colour. tint: the whole pet shifts a little
  const order = bins.map((v, i) => [v / all, i]).sort((a, b) => b[0] - a[0]), part = order.slice(1).find(([v]) => v > .025 && v < .3), turn = kind === "tint" ? 24 : 130;
  if (kind === "paint" && !part) return wrong(img, "mirror");
  for (let i = 0; i < n * n; i++) { if (hue[i] < 0) continue; if (kind === "paint" && Math.floor(((hue[i] + 15) % 360) / 30) !== part[1]) continue; const [, s, l] = hsl(p[i * 4] / 255, p[i * 4 + 1] / 255, p[i * 4 + 2] / 255), q = rgb((hue[i] + turn) % 360, s, l); for (let j = 0; j < 3; j++) p[i * 4 + j] = q[j] * 255; }
  g.putImageData(d, 0, 0); return c;
}

async function stage() {
  const p = write(+new URLSearchParams(location.search).get("seed") || 1), out = document.createElement("canvas"), g = out.getContext("2d"); out.width = W; out.height = H; document.body.append(out);
  await Promise.all([document.fonts.load("40px TT"), document.fonts.load("40px TTB")]);
  for (const q of p.rounds) { const i = new Image(); i.src = `/studio/pets/${q.pet}.png`; await i.decode(); q.img = trim(i); q.odd = wrong(q.img, q.kind); }
  const TOP = 400, BOTTOM = 1500, LEFT = 50, RIGHT = 1030;
  const words = (text, x, y, size, color = "#fff", s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.font = `${size}px TTB`; while (g.measureText(text).width > W * .9) g.font = `${size -= 2}px TTB`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = size * .24; g.strokeStyle = "#15110f"; g.strokeText(text, 0, 0); g.fillStyle = color; g.fillText(text, 0, 0); g.restore(); };
  function room(q) { // painted boards on the wall and one plank per row
    const [a, b] = WALLS[q.wall]; for (let x = 0, i = 0; x < W; x += 135, i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(x, 0, 136, H); g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(x, 0, 4, H); }
    const v = g.createRadialGradient(W / 2, 900, 300, W / 2, 900, 1250); v.addColorStop(0, "rgba(255,240,205,.2)"); v.addColorStop(.45, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    const cw = (RIGHT - LEFT) / q.cols, ch = (BOTTOM - TOP) / q.rows;
    for (let y = 0; y < q.rows; y++) { const py = TOP + (y + 1) * ch - 44; g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(20, py + 44, W - 40, 22); g.fillStyle = "#c98f4e"; g.fillRect(14, py - 12, W - 28, 12); g.fillStyle = "#8f5c2c"; g.fillRect(14, py, W - 28, 46); g.fillStyle = "#6e4420"; g.fillRect(14, py + 40, W - 28, 6);
      for (let x = 0; x < q.cols; x++) { g.font = "34px TTB"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffe9c4"; g.fillText("ABCDE"[y] + (x + 1), LEFT + (x + .5) * cw, py + 21); } }
    return [cw, ch];
  }
  window.studio = {
    fps: FPS, frames: Math.round(p.length * FPS), sounds: p.sounds, music: p.music, plan: p,
    draw(i) {
      const t = i / FPS, n = Math.max(0, p.rounds.findIndex((q) => t < q.end)), q = p.rounds[n], u = t - q.at, solved = t >= q.solve, zoom = 1 + .1 * (1 - ease(u / .45)); let spot;
      g.save(); g.translate(W / 2, 950); g.scale(zoom, zoom); g.translate(-W / 2, -950); const [cw, ch] = room(q), size = Math.min(cw * 1.02, ch - 46);
      for (let y = 0; y < q.rows; y++) for (let x = 0; x < q.cols; x++) {
        const odd = x === q.col && y === q.row, cx = LEFT + (x + .5) * cw, base = TOP + (y + 1) * ch - 48, w = Math.sin(t * 5.2 + x * 1.9 + y * 2.7) * .018, hop = solved && odd ? Math.abs(Math.sin((t - q.solve) * 8)) * 26 * (1 - clamp(t - q.solve)) : 0;
        g.fillStyle = "rgba(20,10,0,.32)"; g.beginPath(); g.ellipse(cx, base, size * .34, 10, 0, 0, 7); g.fill();
        g.globalAlpha = solved && !odd ? 1 - .72 * clamp((t - q.solve) / .15) : 1; g.save(); g.translate(cx, base + 8 - hop); g.scale(1 - w, 1 + w); g.imageSmoothingQuality = "high"; g.drawImage(odd ? q.odd : q.img, -size / 2, -size, size, size); g.restore(); g.globalAlpha = 1;
        if (odd) spot = [cx, base - size / 2];
      }
      if (solved) { const a = ease((t - q.solve) / .28), R = size * .62; g.lineCap = "round"; for (const [w, c] of [[26, "#15110f"], [14, "#ffd23c"]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(...spot, R, -1.9, -1.9 + a * 6.6); g.stroke(); } }
      g.restore();
      if (solved) words(q.spot + "!", W / 2, 250, 150, "#ffd23c", 1 + .25 * (1 - ease((t - q.solve) / .25)));
      else { words(q.head, W / 2, 205, 92); const s = Math.ceil(q.solve - t), f = 1 - (q.solve - t - (s - 1)); words(String(s), W / 2, 318, 104, s < 4 ? "#ff6b4a" : "#ffd23c", 1 + .22 * (1 - ease(f / .25))); if (n === 2 && u > 2.2) words("COMMENT THE SPOT", W / 2, 1590, 76, "#ffd23c", 1 + .2 * (1 - ease((u - 2.2) / .25))); }
      return out.toDataURL("image/jpeg", .93).slice(23);
    },
  };
}
if (typeof document !== "undefined") stage().catch((e) => { window.failed = String(e.stack || e); throw e; });
