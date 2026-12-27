// The writer. write(seed) invents one complete skit as plain data: cast, props, beats, camera, jokes, music, caption.
// No 3D code here, so it runs in Node (to pick a story nobody has seen) and in the browser (to film it).
// To add jokes: put more lines in the pools below. To add a kind of video: add a function to PLOTS.

export const mulberry = (a) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const PI = Math.PI;
const SKIN = ["#f5d030", "#f5d030", "#f2c08c", "#8d5a3b", "#f7d7b5", "#6f452c"], SHIRT = ["#2f6fe0", "#d33b3b", "#28a86b", "#7d3fc4", "#ff8a1f", "#1f1f25", "#ff8fb8", "#12b5b0", "#f2f2f2"], PANTS = ["#4aa94a", "#22304a", "#30343f", "#5b3a22", "#ececf2"];
const HAIR = ["none", "none", "bacon", "long", "spiky", "cap", "bun", "crown", "party", "beanie", "cat", "tophat"], HCOL = ["#5b3a22", "#17120f", "#e8c14b", "#e63946", "#ececec", "#7a3f22", "#3aa0ff"];
const SETS = ["lava", "ice", "storm", "meadow", "candy", "night"];

class Story {
  constructor(seed) {
    this.r = mulberry(seed); this.seed = seed; this.cast = {}; this.props = {}; this.beats = []; this.scene = 0; this.key = []; this.t = 0; this.hud = []; this.mus = []; this.n = 0;
    this.set = this.pick(SETS); this.main = { skin: "#f5d030", shirt: "#2f6fe0", pants: "#4aa94a", hair: "none" };
  }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  /** Picks a joke and remembers which one, so the same joke is never filmed twice. */
  joke(name, a) { const i = Math.floor(this.r() * a.length); this.key.push(name + i); return a[i]; }
  some(a, n) { const b = a.map((v, i) => [this.r(), i]).sort((x, y) => x[0] - y[0]).slice(0, n).map((x) => x[1]); this.key.push(b.join(".")); return b.map((i) => a[i]); }
  who(o = {}) { return { skin: this.pick(SKIN), shirt: this.pick(SHIRT), pants: this.pick(PANTS), hair: this.pick(HAIR), hairColor: this.pick(HCOL), ...o }; }
  actor(x = 0, z = 0, ry = 0, o = {}) { const k = "p" + this.n++; this.cast[k] = { x, z, ry, y: 0, scene: this.scene, from: this.t, ...this.who(), ...o }; return k; }
  prop(type, at, o = {}) { const k = "o" + this.n++; this.props[k] = { type, at, scene: this.scene, from: this.t, ...o }; return k; }
  beat(d, o = {}) { this.beats.push({ t: this.t, d, scene: this.scene, ...o }); this.t += d; return this; }
  cut() { this.scene++; return this; }
  music(style, gain = .8) { if (this.mus.length) this.mus.at(-1)[3] ??= this.t; if (style) this.mus.push([style, Math.floor(this.r() * 9999), this.t, null, gain]); return this; }
  show(kind, text, o = {}) { this.hud.push({ from: this.t, kind, text, ...o }); return this; }
}
const at = (on, d, o = {}) => ({ on: [].concat(on), d: [].concat(d), h: 1, lh: 3.6, az: 0, fov: 45, ...o });
const LAUNCH = { v: [-13, 13, -16], s: [9, 3, 6] };

/* ------------------------------------------------------- reusable gags: every plot is built from these */
/** A slow walk-in with a pillow, then the hit. Ends on the body. */
function pillowHit(S, a, line, after) {
  const n = S.actor(9, .4, -PI / 2, S.who({ s: .8 })), w = S.prop("pillow", [0, -9, 0], { held: n, color: S.pick(SHIRT) });
  S.beat(1.3, { go: { [n]: [2.3, .3] }, do: { [n]: "raise" }, sfx: [["patter", 0, 1.2]], cam: at(a, 12, { az: .1, h: 2 }) });
  S.beat(.55, { do: { [n]: "swing" }, face: { [a]: "shock" }, hit: { [a]: { ...LAUNCH, at: .22 } }, slow: [.22, .5], shake: .25, sfx: [["bonk", .22], ["vine", .24]], cam: at(a, 10, { az: .1, h: 2, still: true }) });
  S.beat(1.5, { cam: at(a, 13, { h: 6, az: .4 }), face: { [a]: "dead" }, sfx: [["thud", .35]] });
  S.beat(2, { turn: { [n]: 0 }, do: { [n]: "idle" }, say: [[n, line, .2, 1.7]], cam: at(n, [9, 7.5], { h: 1, lh: 3 }) }); if (after) after(n); return n;
}
/** Something huge lands on them. */
function squash(S, a, type, line) {
  const p = S.prop(type, [S.cast[a].x, 40, S.cast[a].z], { size: 1 });
  S.beat(.7, { do: { [a]: "lookup" }, face: { [a]: "shock" }, sfx: [["fall", 0, .65]], cam: at(a, 13, { h: 2 }) });
  S.beat(.45, { prop: { [p]: [S.cast[a].x, 0, S.cast[a].z] }, flat: { [a]: .3 }, sfx: [["vine", .3], ["splat", .3]], shake: .5, cam: at(a, 13, { h: 2, still: true }) });
  S.beat(1.6, { cam: at(p, [13, 11], { h: 2, lh: 2, still: true }), say: line ? [[p, line, .3, 1.3]] : [], shake: 0 });
}
const BIG = [
  { id: "sneeze", lines: ["ah...", "ACHOO"], act: "sneeze", after: "sorry i have allergies" }, { id: "flick", lines: ["ok.", null], act: "flick", after: "next" },
  { id: "step", lines: ["did u hear something?", null], act: "stomp", after: "ew i stepped in something" }, { id: "yawn", lines: ["what time is it", "yaaawn"], act: "sneeze", after: "goodnight" },
  { id: "clap", lines: ["wow so brave", null], act: "clapping", after: "round of applause everyone" }, { id: "turn", lines: ["who said that", null], act: "spin", after: "is anybody there??" },
  { id: "hug", lines: ["ur so small", "come here"], act: "clapping", after: "i love making friends" },
];
/** The boss casually deletes somebody. */
function bossDeletes(S, a, b, w) {
  S.beat(1.5, { do: { [b]: w.act === "sneeze" ? "inhale" : "idle" }, say: [[b, w.lines[0], .1, 1.3]], cam: at(b, 21, { h: 1, lh: 11, az: .15 }), sfx: w.act === "sneeze" ? [["rise", .1, 1.35]] : [] });
  S.beat(.7, { do: { [b]: w.act }, say: w.lines[1] ? [[b, w.lines[1], 0, .7]] : [], face: { [a]: "shock" }, hit: { [a]: { v: [-6, 24, 44], s: [14, 5, 2], at: .24 } }, slow: [.24, .42], shake: .7, sfx: [["vine", .22], ["whoosh", .25]], cam: at([a, b], 26, { h: 4, lh: 6, az: -.5, still: true }) });
  S.beat(1.7, { face: { [a]: "dead" }, cam: at(a, 14, { h: 5, az: .3 }), sfx: [["fall", 0, .5], ["thud", .6], ["thud", .95]] });
}

/* ------------------------------------------------------------------- plots: one kind of video each */
export const PLOTS = {
  // Somebody claims to be a god of something and fails at exactly that thing.
  god(S) {
    const g = S.joke("god", [
      { t: "god of dodging", l: "you can't touch me.", w: "hit", e: "he dodged nothing" }, { t: "god of silence", l: "...", w: "sneeze", e: "bless you" },
      { t: "god of balance", l: "one leg. no effort.", w: "trip", e: "gravity won" }, { t: "god of strength", l: "i can lift anything.", w: "lift", e: "it was a pillow" },
      { t: "god of patience", l: "i can wait forever.", w: "wait", e: "4 seconds btw" }, { t: "god of sleep", l: "i never sleep.", w: "sleep", e: "bro was tired" },
      { t: "god of storms", l: "the sky obeys me.", w: "sky", e: "the sky said no" }, { t: "god of bravery", l: "i fear nothing.", w: "scare", e: "it was a duck" },
      { t: "god of aim", l: "i never miss.", w: "miss", e: "he hit himself" }, { t: "god of planning", l: "all part of my plan.", w: "sky", e: "was that the plan" },
      { t: "god of speed", l: "try to keep up.", w: "trip", e: "0.2 seconds of speed" }, { t: "god of reflexes", l: "i see everything.", w: "hit", e: "he saw nothing" },
    ]), a = S.actor(0, 0, 0, { ...S.main, hair: S.pick(["crown", "long", "spiky"]), cape: S.pick(SHIRT), face: "flat" }), fans = [-4.7, -1.6, 1.6, 4.7].map((x, i) => S.actor(x, 13 + (i % 2) * 2, PI, { from: 2.6, to: 4.3 }));
    S.title = g.t; S.caption = g.e;
    S.music("phonk", .85).show("line", g.t + "... 😭✌️");
    S.beat(2.6, { do: { [a]: "wide" }, sfx: [["choir", 0, 2.5]], cam: at(a, [17, 10.5], { h: 0 }) });
    S.beat(1.7, { do: Object.fromEntries(fans.map((f) => [f, "cheer"])), say: [[fans[1], S.pick(["bro is actually HIM", "the aura is crazy", "im crying rn", "he's so real for this"]), .1, 1.5]], cam: at(fans.slice(1, 3), 11, { az: PI, h: 1, fov: 60 }) });
    S.beat(1.9, { do: { [a]: "arms" }, face: { [a]: "smug" }, say: [[a, g.l, .2, 1.6]], cam: at(a, [8, 6.5], { lh: 4.4 }) });
    S.show("none").music(null);
    if (g.w === "hit") pillowHit(S, a, S.pick(["who was that", "is he ok", "oh my bad", "i thought u were a statue"]));
    else if (g.w === "sky") squash(S, a, S.pick(["anvil", "piano", "duck"]), null);
    else if (g.w === "sneeze") { S.beat(1.4, { do: { [a]: "inhale" }, face: { [a]: "strain" }, sfx: [["rise", 0, 1.3]], cam: at(a, 7, { lh: 4.6 }) }); S.beat(.6, { do: { [a]: "sneeze" }, say: [[a, "ACHOO", 0, .6]], hit: { [a]: { v: [0, 15, -30], s: [-14, 0, 0], at: .15 } }, slow: [.15, .4], sfx: [["vine", .12], ["whoosh", .15]], shake: .4, cam: at(a, 12, { still: true }) }); S.beat(2, { face: { [a]: "dead" }, cam: at(a, 13, { h: 5 }), sfx: [["thud", .5]] }); }
    else if (g.w === "trip") { S.beat(1.2, { do: { [a]: "oneleg" }, face: { [a]: "strain" }, sfx: [["strain", 0, 1.1]], cam: at(a, 11, { h: 0 }) }); S.beat(.5, { face: { [a]: "shock" }, hit: { [a]: { v: [1, 3, 7], s: [4, 0, 1], at: .05 } }, sfx: [["squeak", 0]], cam: at(a, 11, { h: 0, still: true }) }); S.beat(2, { face: { [a]: "dead" }, cam: at(a, 9, { h: 5 }), sfx: [["thud", .05], ["vine", .06]], shake: .15 }); }
    else if (g.w === "lift") { const p = S.prop("pillow", [0, .55, 1.6], { flat: true, color: "#ff8fb8" }); S.beat(2.4, { do: { [a]: "heave" }, face: { [a]: "strain" }, sfx: [["strain", 0, 2.3]], shake: .08, cam: at(a, [11, 9], { h: 0, lh: 2.8 }) }); S.beat(.5, { hit: { [a]: { v: [0, 9, -13], s: [-7, 0, 0], at: .05 } }, sfx: [["pfft", 0]], cam: at(a, 12, { still: true }) }); S.beat(1.9, { face: { [a]: "dead" }, cam: at(p, 13, { h: 4, lh: 1 }), sfx: [["thud", .3]] }); }
    else if (g.w === "wait") { S.beat(2.4, { do: { [a]: "arms" }, face: { [a]: "flat" }, sfx: [["crickets", .1, 2.2]], cam: at(a, [9, 8], { lh: 4 }) }); S.beat(1.5, { say: [[a, S.pick(["ok im bored", "is it over yet", "nah im out"]), .1, 1.3]], face: { [a]: "side" }, cam: at(a, 9, { lh: 4 }) }); S.beat(1.6, { go: { [a]: [-14, -2] }, do: { [a]: "run" }, sfx: [["patter", 0, 1.5]], cam: at(a, 13, { still: true, lh: 3 }) }); }
    else if (g.w === "sleep") { S.beat(2, { do: { [a]: "nap" }, face: { [a]: "sleep" }, say: [[a, "zzz", .5, 1.4]], sfx: [["crickets", .2, 1.7]], cam: at(a, 8, { lh: 4 }) }); S.beat(.5, { hit: { [a]: { v: [0, 1, 4], s: [2, 0, 0], at: .02 } }, cam: at(a, 11, { still: true }), sfx: [["fall", 0, .45]] }); S.beat(2, { cam: at(a, 9, { h: 5 }), sfx: [["thud", .05]] }); }
    else if (g.w === "scare") { const d = S.prop("duck", [0, 0, 5], { size: .35, ry: PI }); S.beat(1.4, { say: [[d, "quack", .4, .9]], sfx: [["squeak", .4]], cam: at(d, 7, { h: 1, lh: 1, az: PI * .85 }) }); S.beat(1, { face: { [a]: "shock" }, do: { [a]: "cheer" }, sfx: [["scream", 0]], cam: at(a, 7, { lh: 4.3 }) }); S.beat(1.8, { go: { [a]: [4, -30] }, do: { [a]: "run" }, sfx: [["patter", 0, 1.7]], cam: at(d, 15, { h: 3, lh: 3 }) }); }
    else { const p = S.prop("pillow", [0, -9, 0], { held: a, color: "#ff8a1f" }); S.beat(1, { do: { [a]: "raise" }, cam: at(a, 10), sfx: [["windup", 0, .95]] }); S.beat(.8, { do: { [a]: "swing" }, sfx: [["whoosh", .1]], cam: at(a, 12) }); S.beat(1.2, { face: { [a]: "smug" }, do: { [a]: "arms" }, sfx: [["crickets", 0, 1.1]], cam: at(a, 9) }); const q = S.prop("pillow", [0, 5, 34], { color: "#ff8a1f", spin: 9 }); S.beat(.5, { prop: { [q]: [0, 5, 1.4], [p]: [0, -9, 0] }, face: { [a]: "shock" }, sfx: [["whoosh", .1]], cam: at(a, 10) }); S.beat(2, { prop: { [q]: [0, .6, 3] }, hit: { [a]: { v: [0, 10, -22], s: [-9, 0, 2], at: .02 } }, slow: [.02, .3], sfx: [["bonk", 0], ["vine", .02], ["thud", .8]], cam: at(a, 13, { h: 4 }) }); }
    S.music("funk", 1.15).show("line", g.t + " 💀"); S.beat(2.2, { cam: at(a, [12, 8], { h: 5, az: -.3 }), turn: { [a]: 0 }, punch: true });
  },

  // Tiny challenger against a gigantic boss.
  tiny(S) {
    const c = S.joke("tiny", [["fight me.", "aura"], ["1v1 me rn", "ego"], ["ur in my spot", "manners"], ["say sorry.", "bravery"], ["i could take u", "math"], ["ur shoelace is untied", "strategy"], ["give me ur crown", "negotiation"], ["i have a black belt", "karate"], ["my dad is bigger", "backup"], ["pay ur taxes", "authority"]]), w = S.joke("big", BIG);
    const b = S.actor(0, -6, 0, { boss: true }), a = S.actor(0, 12, PI, { ...S.main, hair: S.pick(HAIR), s: .8, face: "smug" });
    S.title = `lil bro thinks he's him`; S.caption = `lil bro had 0 ${c[1]} 💀`; S.music("phonk", .9).show("line", S.pick(["lil bro thinks he's him 😭", "who let him in 😭", "bro has no fear 💀", "watch this kid 😭"]));
    S.beat(2.6, { go: { [a]: [0, 3.5] }, do: { [a]: "strut" }, cam: at([a, b], [27, 24], { h: 1, lh: 6, az: .25 }) });
    S.beat(1.8, { turn: { [a]: PI * .82 }, do: { [a]: "arms" }, say: [[a, c[0], .15, 1.6]], cam: at(a, [7, 6], { h: 0, lh: 3.4, az: PI * .72 }) });
    S.beat(1.3, { do: { [b]: "peer" }, sfx: [["crickets", 0, 1.2]], cam: at([a, b], 25, { h: 2, lh: 6, az: -.55 }) }).music(null);
    bossDeletes(S, a, b, w);
    S.music("funk", 1.15).show("line", S.pick(["he was NOT him 😭", "lil bro got deleted 💀", "rip lil bro 🥀"])); S.beat(2.3, { do: { [b]: "idle" }, say: [[b, w.after, .15, 2]], cam: at(b, [20, 17], { h: 0, lh: 11, az: -.1 }) });
  },

  // One glowing word. He ignores everything. Then something very small beats him.
  oneword(S) {
    const word = S.joke("word", ["DISCIPLINE", "FOCUS", "CONFIDENCE", "PATIENCE", "LOCKED IN", "AURA", "SIGMA", "NO FEAR"]), a = S.actor(0, 0, 0, { ...S.main, face: "flat" });
    const T = S.some([["gem", "FREE GEMS"], ["duck", "HI!!"], ["chest", "OPEN ME"], ["button", "PRESS ME"], ["cake", "FREE CAKE"], ["trophy", "TAKE IT"], ["party", "COME DANCE!!"], ["boss", "BOO"], ["friend", "HELP ME"], ["friend2", "UR SHOE IS UNTIED"], ["rain", null]], 3), P = S.joke("payoff", ["banana", "pole", "duck", "wrong", "cake", "boss"]);
    S.title = word; S.caption = `${word.toLowerCase()} 💀`; S.music("phonk", 1.1).show("bar", word); let z = 0; const step = 9;
    for (const [i, [k, l]] of T.entries()) {
      const side = i % 2 ? 1 : -1, z1 = z + step, say = [], x = side * 3.1; let sfx = [], extra = {}, sh = 0;
      if (k === "party") for (let j = 0; j < 3; j++) { const f = S.actor(side * (3.6 + j * 1.7), z + 5 + j * 2, -side * PI / 2, { face: "smile", from: 0 }); (extra.do ??= {})[f] = "dance"; if (!j) say.push([f, l, .3, 2]); }
      else if (k === "boss") { const b = S.actor(side * 9, z + 2, -side * .9, { boss: true, small: 1.7 }); say.push([b, l, .5, 1.6]); (extra.do ??= {})[b] = "cheer"; }
      else if (k[0] === "f") { const f = S.actor(x, z + 6, -side * PI / 2, { face: "shock", from: 0 }); say.push([f, l, .3, 2]); (extra.do ??= {})[f] = k === "friend" ? "cheer" : "point"; if (k === "friend") extra.hit = { [f]: { v: [side * 12, 26, -12], s: [8, 4, 4], at: 1.5 } }, sfx.push(["whoosh", 1.5]); }
      else if (k === "rain") { sfx = [["boom", .5], ["boom", 1.1], ["boom", 1.7]]; extra.blast = [[-6, z - 1, .5], [6, z + 2, 1.1], [-5, z + 4, 1.7]]; sh = .25; }
      else { const p = S.prop(k, [x, 0, z + 6.5], { size: k === "duck" ? .55 : 1, ry: -side * .4, bob: true, from: 0 }); say.push([p, l, .3, 2]); }
      S.beat(2.7, { go: { [a]: [0, z1] }, do: { [a]: "strut", ...extra.do }, say, sfx, shake: sh, ...("hit" in extra && { hit: extra.hit }), blast: extra.blast, cam: at(a, 16, { h: 1, lh: 3, az: side * .12 }) }); z = z1;
    }
    S.beat(1.4, { go: { [a]: [0, z + 4.6] }, do: { [a]: "strut" }, face: { [a]: "smug" }, cam: at(a, 9, { h: 0, lh: 3.8 }) }); z += 4.6;
    if (P === "banana") { S.prop("banana", [0, 0, z + 2.4]); S.beat(.55, { go: { [a]: [0, z + 2] }, do: { [a]: "strut" }, cam: at(a, 12, { az: .9 }) }).music(null); S.beat(2.2, { face: { [a]: "shock" }, hit: { [a]: { v: [0, 12, -5], s: [-11, 0, 0], at: .02, part: "legL" } }, slow: [.05, .35], sfx: [["squeak", 0], ["vine", .05], ["thud", 1.1]], cam: at(a, 13, { h: 3, az: .9 }) }); }
    else if (P === "pole") { S.prop("pole", [0, 0, z + 3.4]); S.beat(.9, { go: { [a]: [0, z + 2.6] }, do: { [a]: "strut" }, cam: at(a, 13, { az: 1.2 }) }).music(null); S.beat(2.2, { face: { [a]: "dead" }, hit: { [a]: { v: [0, 2, -5], s: [-3, 0, 0], at: .02 } }, sfx: [["bonk", 0], ["vine", .02], ["thud", .5]], shake: .2, cam: at(a, 13, { h: 2, az: 1.2 }) }); }
    else if (P === "duck" || P === "cake") { const d = S.prop(P, [0, 0, z + 5], { size: P === "duck" ? .35 : 1, ry: PI }); S.beat(1.3, { do: { [a]: "idle" }, sfx: [["ting", .2]], cam: at(d, 10, { h: 1.6, lh: 2, az: .5 }) }).music(null); S.beat(1.4, { face: { [a]: "cry" }, cam: at(a, [7, 5.5], { lh: 4.4 }), sfx: [["sad", 0]] }); S.beat(1.4, { go: { [a]: [0, z + 3.8] }, do: { [a]: "run" }, say: [[a, P === "duck" ? "HES SO CUTE" : "I LOVE CAKE", .1, 1.2]], cam: at(d, 13, { h: 2, lh: 3, az: .5 }) }); }
    else if (P === "wrong") { const f = S.actor(2.8, z + 3.5, -PI * .75, { face: "side" }); S.beat(1.8, { do: { [a]: "idle", [f]: "point" }, say: [[f, "bro ur going the wrong way", .1, 1.7]], cam: at([a, f], 14, { h: 1 }) }).music(null); S.beat(1.1, { face: { [a]: "flat" }, sfx: [["crickets", 0, 1]], cam: at(a, 6.5, { lh: 4.4 }) }); S.beat(1.5, { go: { [a]: [0, z - 9] }, do: { [a]: "strut" }, cam: at([a, f], 15, { h: 2, still: true }) }); }
    else { const b = S.actor(0, z + 14, PI, { boss: true }); S.beat(1.2, { go: { [a]: [0, z + 4.6] }, do: { [a]: "strut" }, cam: at([a, b], 25, { az: 1.25, h: 2, lh: 6 }) }).music(null); S.beat(1.2, { do: { [a]: "lookup" }, face: { [a]: "shock" }, sfx: [["crickets", 0, 1.1]], cam: at(a, 6, { h: 0, lh: 4.2, az: .3 }) }); S.beat(1.4, { go: { [a]: [0, z - 16] }, do: { [a]: "run" }, sfx: [["scream", 0]], cam: at([a, b], 26, { az: 1.1, h: 3, lh: 5, still: true }) }); }
    S.music("funk", 1.15); S.beat(1.9, { cam: at(a, [13, 9], { h: 3, az: .3 }), sfx: [["ting", .1]], punch: true });
  },

  // A calm quote, a kind act, an instant betrayal.
  quote(S) {
    const q = S.joke("quote", ["Kindness is the greatest strength.", "A true friend always stays.", "Sharing makes everyone happy.", "Trust takes years to build.", "Everyone deserves a second chance.", "Real friends never let you fall.", "Forgive, and you will be free.", "Helping others is its own reward.", "Peace is always an option.", "Family is everything."]), e = S.joke("betray", ["bomb", "pull", "run", "pillow", "duck", "boss"]);
    const a = S.actor(-1.7, 0, PI / 2 - .5, { ...S.main, face: "smile" }), b = S.actor(2, 0, -PI / 2 + .5, { face: "sad" }); S.title = q; S.caption = S.pick(["never again 🥀", "i trusted him 🥀", "lesson learned 🥀", "this one hurt 🥀", "bro was fake 🥀", "tag a friend like this 🥀"]);
    S.music("sad", .95).show("quote", q);
    S.beat(2.2, { do: { [b]: "sit" }, cam: at([a, b], [17, 15], { h: 1, lh: 2.6 }) });
    S.beat(1.8, { do: { [b]: "sit", [a]: "offer" }, face: { [b]: "shock" }, cam: at([a, b], [13, 12], { h: 0, lh: 3 }) });
    S.beat(1.9, { do: { [b]: "offer", [a]: "offer" }, face: { [b]: "smile" }, say: [[b, S.pick(["thank you...", "ur so nice", "best friends?", "nobody did this before"]), .3, 1.5]], cam: at([a, b], [13, 11], { h: 0, lh: 3.4 }) });
    S.beat(1.7, { do: { [a]: "hug", [b]: "hug" }, go: { [a]: [-.75, 0], [b]: [.75, 0] }, cam: at([a, b], [11, 9.5], { h: 0, lh: 3.6, az: -.4 }) });
    if (e === "bomb") { const p = S.prop("bomb", [0, 2.6, 1.3], { size: .8 }); S.beat(1.5, { go: { [b]: [16, -5] }, do: { [b]: "run", [a]: "offer" }, turn: { [a]: 0 }, face: { [a]: "shock" }, say: [[b, "hold this", 0, .9]], sfx: [["beeps", 0, 1.45], ["patter", 0, 1.3]], cam: at(a, 9.5, { h: 0 }) }).music(null); S.beat(2.4, { prop: { [p]: [0, -20, 0] }, blast: [[0, 1, .02]], soot: { [a]: true }, face: { [a]: "blank" }, do: { [a]: "offer" }, sfx: [["vine", 0], ["boom", 0], ["ring", .2, 2]], shake: .4, cam: at(a, [10, 7], { h: 0, lh: 4 }) }); }
    else if (e === "pull") { S.beat(1, { go: { [b]: [5, 0] }, face: { [b]: "smug" }, do: { [b]: "idle", [a]: "offer" }, cam: at([a, b], 14, { h: 0, still: true }) }).music(null); S.beat(2.3, { hit: { [a]: { v: [7, 2, 1], s: [0, 0, -4], at: .05 } }, say: [[b, "too slow", .5, 1.6]], sfx: [["fall", 0, .4], ["vine", .45], ["thud", .5]], cam: at([a, b], 14, { h: 2, still: true }) }); }
    else if (e === "run") { const g = S.prop("chest", [-4, 0, -1], { size: 1, ry: .4 }); S.beat(1.2, { say: [[b, "can i see ur gems", .05, 1.1]], face: { [b]: "side" }, cam: at([a, b], 11, { h: 0 }) }).music(null); S.beat(1.6, { go: { [b]: [22, -3] }, attach: { [g]: b }, do: { [b]: "run", [a]: "idle" }, face: { [a]: "shock", [b]: "smug" }, sfx: [["scream", 0], ["patter", 0, 1.5]], cam: at(a, 14, { h: 1 }) }); S.beat(1.8, { turn: { [a]: 0 }, face: { [a]: "blank" }, sfx: [["crickets", 0, 1.6]], cam: at(a, [8, 6], { lh: 4.2 }) }); }
    else if (e === "pillow") { const p = S.prop("pillow", [0, -9, 0], { held: b, color: "#e2467f" }); S.beat(.8, { go: { [b]: [2.3, 0] }, do: { [b]: "raise", [a]: "wide" }, face: { [b]: "angry", [a]: "smile" }, cam: at([a, b], 12, { h: 0 }) }).music(null); S.beat(2.4, { do: { [b]: "swing" }, hit: { [a]: { v: [-20, 14, -4], s: [2, 4, 12], at: .2 } }, slow: [.2, .48], sfx: [["bonk", .2], ["vine", .22], ["thud", 1.2]], shake: .25, face: { [a]: "dead" }, cam: at(b, 15, { h: 1 }) }); }
    else if (e === "duck") squash(S.music(null), b, "duck", "quack");
    else { const x = S.actor(0, -11, 0, { boss: true }); S.beat(1.4, { do: { [x]: "peer" }, say: [[x, "can i join", .2, 1.2]], face: { [a]: "shock", [b]: "shock" }, cam: at([a, x], 23, { h: 1, lh: 6 }) }).music(null); S.beat(1.9, { do: { [x]: "clapping" }, hit: { [a]: { v: [-24, 18, 10], s: [3, 6, 9], at: .3 }, [b]: { v: [24, 18, 10], s: [3, -6, -9], at: .3 } }, slow: [.3, .5], sfx: [["vine", .3], ["thud", 1.4]], shake: .6, cam: at(x, 25, { h: 3, lh: 6 }) }); }
    S.music("funk", 1.15).show("quote", S.pick(["never again 🥀", "ok nevermind 🥀", "forget what i said 🥀"])); S.beat(2.1, { cam: at(a, [12, 8], { h: 2, az: .2 }), punch: true });
  },

  // Three short gags with a countdown list.
  ranking(S) {
    const [t, tail] = S.joke("rank", [["Ranking {red:DUMBEST} {yellow:Ragdolls}", "ragdolls"], ["Ranking {red:WORST} {yellow:Teammates}", "teammates"], ["Ranking {green:FUNNIEST} {yellow:Fails}", "fails"], ["Ranking {red:FASTEST} {yellow:Defeats}", "defeats"], ["Ranking {green:SMARTEST} {yellow:Plans}", "plans"]]), G = S.some(Object.keys(GAGS), 3);
    S.title = t.replace(/\{\w+:([^}]*)\}/g, "$1"); S.caption = S.pick(["number 1 is personal 😭", `wait for "${GAGS[G[2]].name}" 💀`, `"${GAGS[G[0]].name}" should be number 1 😭`, `the ${tail} are getting worse 💀`, "which one is u 😭"]); S.show("rank", t, { items: [] });
    G.forEach((k, i) => { if (i) S.cut(); S.music(i % 2 ? "goofy" : "funk", .9); S.show("rank", t, { items: G.slice(0, i + 1).map((n, j) => [3 - j, GAGS[n].name]) }); GAGS[k].play(S); });
    S.music("funk", 1.15); S.beat(1.5, { cam: at(S.last, S.cast[S.last]?.boss ? [24, 21] : [11, 8.5], { h: 3, lh: S.cast[S.last]?.boss ? 6 : 3.6 }), punch: true, sfx: [["ding", .05]] });
  },

  // The same thing done badly, then done far too well.
  versus(S) {
    const v = S.joke("vs", [["{white:WEAKEST} vs {green:STRONGEST} pillow", "weakest", "strongest"], ["{white:NOOB} vs {green:PRO} entrance", "noob", "pro"], ["{white:1%} vs {green:100%} power", "1%", "100%"], ["{white:DAY 1} vs {green:DAY 100}", "day 1", "day 100"], ["{white:QUIET} vs {green:LOUD} sneeze", "quiet", "loud"], ["{white:NICE} vs {green:ANGRY} boss", "nice", "angry"], ["{white:SMALL} vs {green:BIG} jump", "small", "big"]]), first = S.joke("v1", ["pfft", "miss", "tap"]), second = S.joke("v2", ["boss", "sky", "orbit"]);
    S.title = v[0].replace(/\{\w+:([^}]*)\}/g, "$1"); S.caption = S.pick(["wait for the second one 😱", `${v[1]} vs ${v[2]} 😭`, `${v[2]} was NOT necessary 💀`, "he did not hold back 😭"]); S.music("goofy", .85).show("vs", v[0], { label: v[1] });
    const a = S.actor(-2.4, 0, PI / 2 - .3, { ...S.main, face: "strain" }), b = S.actor(2.8, 0, -PI / 2 + .3, { face: "flat" });
    S.beat(2.6, { do: { [a]: "charge" }, sfx: [["charge", 0, 2.5]], shake: .12, aura: { [a]: "#ffd23c" }, cam: at([a, b], [17, 14], { h: 0, lh: 3.2 }) });
    S.beat(1.2, { do: { [a]: first === "tap" ? "point" : "push" }, face: { [a]: "strain" }, go: first === "miss" ? { [b]: [2.8, -3] } : first === "tap" ? { [a]: [.6, 0] } : {}, sfx: [[first === "miss" ? "whoosh" : first === "tap" ? "squeak" : "pfft", .1]], cam: at([a, b], 14, { h: 0, lh: 3.2 }) }).music(null);
    S.beat(1.7, { do: { [a]: "idle", [b]: "idle" }, face: { [a]: "blank" }, say: [[b, S.pick(["did u do something?", "was that it?", "that tickled", "ok my turn"]), .3, 1.4]], sfx: [["crickets", 0, .4]], cam: at([a, b], [14, 12], { h: 0, lh: 3.4 }) });
    S.cut().music("phonk", 1).show("vs", v[0], { label: v[2], green: true });
    const c = S.actor(second === "boss" ? 0 : -2.6, second === "boss" ? 5 : 0, second === "boss" ? PI : PI / 2 - .3, { ...S.main, face: "side" });
    if (second === "boss") { const x = S.actor(0, -7, 0, { boss: true }), w = S.joke("big", BIG); S.beat(1.2, { cam: at([c, x], 25, { h: 1, lh: 6, az: .4 }), do: { [x]: "peer" }, sfx: [["ting", 0]] }).music(null); bossDeletes(S, c, x, w); S.music("funk", 1.15); S.beat(2.2, { say: [[x, w.after, .1, 2]], cam: at(x, [20, 18], { h: 0, lh: 11 }) }); }
    else { const d = S.actor(2.8, 0, -PI / 2 + .3, { face: "smug", hair: "crown" }), sky = second === "sky"; S.beat(1.7, { do: { [d]: "arms" }, say: [[d, S.pick(["my turn.", "watch closely.", "stand back."]), .1, 1.4]], face: { [c]: "side" }, cam: at([c, d], 14, { h: 0, lh: 3.4 }) }); S.beat(1.4, { do: { [d]: "charge" }, aura: { [d]: "#3aa0ff" }, face: { [c]: "shock", [d]: "strain" }, sfx: [["charge", 0, 1.35]], shake: .3, cam: at([c, d], [14, 12], { h: 0, lh: 3.4 }) }).music(null);
      S.beat(.7, { do: { [d]: "push" }, hit: { [c]: { v: sky ? [-5, 62, 0] : [-52, 24, -6], s: [6, 6, 14], at: .1 } }, slow: [.1, .32], blast: [[-2.6, 0, .1]], sfx: [["vine", .1], ["whoosh", .12]], shake: .7, cam: at([c, d], 14, { h: 0, lh: 3.4, still: true }) }); S.beat(1.8, { cam: at(c, 18, { h: 0 }), sfx: [["fall", .2, .9], ["thud", 1.4]], face: { [c]: "dead" } }); S.music("funk", 1.15); S.beat(2.1, { turn: { [d]: 0 }, do: { [d]: "shrug" }, face: { [d]: "blank" }, say: [[d, S.pick(["oops", "that was 1%", "is he coming back", "sorry"]), .1, 1.8]], cam: at(d, [9, 7.5], { lh: 4 }) }); }
  },

  // First person. Something shows up behind you.
  pov(S) {
    const p = S.joke("pov", [["the boss joins your server", "wanna trade?"], ["you said the boss was easy", "say it again"], ["you took the boss's seat", "that's my spot"], ["you are the last one alive", "hi bestie"], ["you woke up the boss", "five more minutes"], ["you forgot the boss's birthday", "u forgot."], ["the boss wants to be friends", "do u like my crown"], ["you ate the boss's lunch", "was it good"], ["you lied to the boss", "bro."], ["you called the boss short", "stand up."]]), f = S.joke("povend", ["faint", "duck", "wave"]);
    const N = [-3.6, 0, 3.6].map((x, i) => S.actor(x, 13 + (i % 2) * 2, PI, { face: "smile" })), o = S.actor(0, -13, 0, { boss: true, face: "flat" }); S.title = `POV: ${p[0]}`; S.caption = S.pick(["nobody waited for me 😭", "they left me 😭", "why did they run 💀", `pov: ${p[0]} 💀`, "turn around 😭"]);
    S.music("goofy", .85).show("line", `POV: ${p[0]}`, { big: true }); const E = (yaw, pitch = 0, o = {}) => ({ eye: [0, 5, 0], yaw, pitch, fov: 62, ...o });
    S.beat(2.5, { say: [[N[0], S.pick(["this server is chill", "nothing ever happens", "so what now", "we are so safe"]), .3, 1.9]], cam: E(0) });
    S.beat(1.4, { face: Object.fromEntries(N.map((n) => [n, "shock"])), do: Object.fromEntries(N.map((n) => [n, "lookup"])), shake: .12, sfx: [["rumble", 0, 1.4]], cam: E(0) }).music("funk", 1).show("line", `POV: ${p[0]}`, { big: true, pill: S.pick(["RUN!!", "BEHIND U", "TURN AROUND"]) });
    S.beat(1.5, { go: Object.fromEntries(N.map((n, i) => [n, [S.cast[n].x * 1.8, 50]])), do: Object.fromEntries(N.map((n) => [n, "panic"])), sfx: [["scream", 0], ["patter", 0, 1.4]], shake: .15, cam: E(0) });
    S.beat(1.9, { do: { [o]: "idle" }, sfx: [["choirlow", .3, 1.6]], cam: E([0, PI], [0, .45]) }); S.show("none").music(null);
    S.beat(1.9, { do: { [o]: "peer" }, say: [[o, p[1], .15, 1.7]], sfx: [["vine", .1]], cam: E(PI, .45, { fov: [62, 54] }) });
    S.beat(1.2, { sfx: [["crickets", 0, 1.1]], cam: E(PI, .45, { fov: 54 }) });
    if (f === "faint") { S.beat(.5, { sfx: [["fall", 0, .4], ["thud", .42]], cam: E(PI, [.45, .5], { eye: [0, [5, 1], 0], roll: [0, 1.35], fov: 54 }) }).music("funk", 1.15); S.beat(2.2, { say: [[o, S.pick(["ok maybe later", "why do they always do this", "was it something i said"]), .2, 1.9]], cam: E(PI, .5, { eye: [0, 1, 0], roll: 1.35, fov: 54 }) }); }
    else if (f === "duck") { S.beat(.6, { cam: E(PI, [.45, -.45], { fov: 54 }) }); const d = S.prop("duck", [0, 0, -5], { size: .4, ry: 0 }); S.music("funk", 1.15); S.beat(2.3, { say: [[d, "he's with me", .2, 2]], sfx: [["squeak", .2]], cam: E(PI, -.45, { fov: [54, 40] }) }); }
    else { S.music("funk", 1.15); S.beat(2.6, { do: { [o]: "dance" }, cam: E(PI, .42, { fov: 62 }) }); }
  },

  // Types of players, one label each.
  types(S) {
    const [t, c] = S.joke("typ", [["types of teammates", "which one are u 😭"], ["types of players in every server", "tag ur friend 😭"], ["people u meet in element rag", "number 3 is my brother 💀"], ["who u get in random matches", "every single time 😭"]]), G = S.some(Object.keys(TYPES), 4); S.title = t; S.caption = c; S.set = S.pick(["meadow", "lava", "candy", "ice"]);
    G.forEach((k, i) => { if (i) S.cut(); if (i % 2 === 0) S.music(i ? "funk" : "goofy", .9); S.show("line", t, { label: TYPES[k].name }); S.beat(0.001, {}); TYPES[k].play(S); });
    S.music("funk", 1.1); S.beat(1.2, { cam: at(S.last, [10, 8], { h: 1 }), punch: true, sfx: [["ding", 0]] });
  },

  // A big red button nobody should press.
  button(S) {
    const sign = S.joke("sign", ["DO NOT PRESS", "FREE GEMS", "SECRET", "BOSS OFF SWITCH", "MAKE ME TALL", "UNDO", "EASY WIN"]), res = S.joke("res", ["anvil", "duck", "piano", "launch", "boss", "copies"]);
    const b = S.prop("button", [0, 0, 1.9], { size: 1.2 }), a = S.actor(-1, -1.4, .15, { ...S.main, face: "side" }), f = S.actor(4.4, -1, -PI / 2 + .5, { face: "flat" }); S.title = `he pressed the ${sign.toLowerCase()} button`; S.caption = S.pick(["he had ONE job 😭", "why would u press it 💀", "curiosity won 😭", `would u press "${sign.toLowerCase()}" 😭`]);
    S.music("goofy", .9).show("line", `the button says "${sign.toLowerCase()}"`);
    S.beat(2.2, { do: { [f]: "point" }, say: [[f, S.pick(["dont.", "i know what ur thinking", "leave it.", "we talked about this"]), .4, 1.6]], cam: at([a, f], [17, 14], { h: 2, lh: 2.8, az: -.1 }) });
    S.beat(1.6, { face: { [a]: "smug" }, do: { [a]: "arms" }, say: [[a, S.pick(["im not gonna press it", "relax", "i would never"]), .1, 1.4]], cam: at(a, [8, 7], { lh: 4.2 }) });
    S.beat(1.5, { face: { [a]: "strain" }, do: { [a]: "tremble" }, sfx: [["strain", 0, 1.4]], shake: .05, cam: at(a, [8, 5.6], { lh: 4.3 }) });
    S.beat(.7, { do: { [a]: "press" }, sfx: [["boop", .3], ["ding", .32]], cam: at(b, 9, { h: 4, lh: 1.4 }) }).music(null); S.beat(1.3, { face: { [a]: "blank" }, do: { [a]: "idle" }, sfx: [["crickets", 0, 1.2]], cam: at([a, f], 14, { h: 1 }) });
    if (["anvil", "duck", "piano"].includes(res)) squash(S, S.pick([a, f]), res, res === "duck" ? "quack" : null);
    else if (res === "launch") { S.beat(2.3, { hit: { [a]: { v: [3, 70, 0], s: [5, 3, 8], at: .15 } }, blast: [[-1, -1.4, .15]], face: { [a]: "shock" }, sfx: [["vine", .15], ["whoosh", .16], ["ting", 1.6]], do: { [f]: "lookup" }, shake: .4, cam: at(f, 15, { h: 0, lh: 5, az: -.2 }) }); }
    else if (res === "boss") { const x = S.actor(0, -13, 0, { boss: true }); S.beat(1.8, { do: { [x]: "peer" }, say: [[x, S.pick(["you called?", "who rang", "delivery"]), .3, 1.4]], sfx: [["vine", .1]], face: { [f]: "shock" }, cam: at([a, x], 25, { h: 1, lh: 6 }) }); S.beat(1.4, { go: { [f]: [22, 8], [a]: [-22, 8] }, do: { [a]: "panic", [f]: "panic" }, sfx: [["scream", 0]], cam: at(x, 25, { h: 1, lh: 6 }) }); }
    else { const C = [-5.4, -3.4, 2.2, 6.4, 0].map((x, i) => S.actor(x, -3 - i % 2 * 2, 0, { ...S.main, face: "smile", from: S.t })); S.beat(2.4, { do: Object.fromEntries(C.map((x) => [x, "dance"])), say: [[C[1], "hi", .2, 2], [C[3], "hi", .5, 1.7], [C[4], "hi", .8, 1.4]], face: { [a]: "shock" }, sfx: [["pop", .1], ["vine", .02]], cam: at([a, f], 21, { h: 3 }) }); }
    S.music("funk", 1.15); const e = res === "launch" ? f : f; S.beat(2.2, { face: { [e]: "side" }, do: { [e]: "arms" }, turn: { [e]: 0 }, say: [[e, S.pick(["every time.", "i told him", "im getting a new friend", "worth it?"]), .15, 1.9]], cam: at(e, [9, 7.5], { lh: 4 }) });
  },

  // A detailed plan that lasts one second.
  plan(S) {
    const p = S.joke("plan", [["we sneak up on him", "step 2 is running"], ["u distract, i win", "im the distraction?"], ["we all jump at once", "i jumped alone"], ["nobody panics", "everybody panicked"], ["we ask nicely", "he said no"], ["we pretend to be trees", "he hates trees"], ["we wait till he sleeps", "he heard us"], ["i go left, u go right", "which left"]]), w = S.joke("big", BIG);
    const L = [-3.1, 0, 3.1].map((x, i) => S.actor(x, i === 1 ? -1 : .6, i === 1 ? 0 : i ? -PI / 2 - .5 : PI / 2 + .5, { face: i === 1 ? "smug" : "flat", ...(i === 1 ? S.main : {}) })), m = L[1]; S.title = "the plan was perfect"; S.caption = S.pick(["the plan: 10/10. us: 0/10 😭", `the plan was "${p[0]}" 💀`, `${p[1]} 😭`]);
    S.music("goofy", .9).show("line", S.pick(["the plan was perfect 🧠", "trust the plan 🧠", "300 iq plan 🧠"]));
    S.beat(2.4, { do: { [m]: "point" }, say: [[m, `ok so ${p[0]}`, .2, 2.1]], cam: at(L, [15, 13], { h: 1 }) });
    S.beat(1.5, { do: { [L[0]]: "nod", [L[2]]: "nod" }, say: [[L[2], S.pick(["genius", "got it", "what could go wrong"]), .2, 1.2]], cam: at(L, 13, { h: 1, az: .3 }) });
    S.cut(); const b = S.actor(0, -7, 0, { boss: true }), T = [-3, 0, 3].map((x, i) => S.actor(x, 14, PI, { ...S.cast[L[i]], x, z: 14, ry: PI, scene: S.scene, s: .9, face: "strain" })); S.music("phonk", .9);
    S.beat(2.2, { go: Object.fromEntries(T.map((k, i) => [k, [(i - 1) * 3, 4.5]])), do: Object.fromEntries(T.map((k) => [k, "sneak"])), sfx: [["tiptoe", 0, 2]], cam: at([b, ...T], [28, 25], { h: 2, lh: 6, az: .3 }) }).music(null);
    S.beat(1.5, { do: { [b]: "peer" }, say: [[b, S.pick(["i can see u", "hello??", "is this the plan"]), .1, 1.3]], face: Object.fromEntries(T.map((k) => [k, "shock"])), cam: at(b, 22, { h: 0, lh: 10 }) });
    S.beat(.7, { do: { [b]: w.act }, hit: Object.fromEntries(T.map((k, i) => [k, { v: [(i - 1) * 24, 22 + i * 3, 30], s: [9, i * 4 - 4, 6], at: .22 }])), slow: [.22, .42], shake: .8, sfx: [["vine", .2], ["whoosh", .22]], cam: at([b, ...T], 27, { h: 4, lh: 6, still: true }) }); S.beat(1.7, { face: Object.fromEntries(T.map((k) => [k, "dead"])), sfx: [["thud", .6], ["thud", .85], ["thud", 1.1]], cam: at(T, 21, { h: 9 }) });
    S.music("funk", 1.15).show("line", p[1] + " 💀"); S.beat(2.3, { do: { [b]: "shrug" }, say: [[b, w.after, .2, 2]], cam: at(b, [21, 18], { h: 0, lh: 11 }) });
  },

  // Serious duel, very unserious result.
  duel(S) {
    const w = S.joke("duel", ["both", "leave", "duck", "trip", "dance", "nap", "chair"]), l = S.joke("duelline", ["1v1 for all my gems", "loser leaves the server", "this ends today", "winner gets the crown", "u took my pillow", "say goodbye"]);
    const a = S.actor(-3.6, 0, PI / 2 - .25, { ...S.main, face: "angry" }), b = S.actor(3.6, 0, -PI / 2 + .25, { face: "angry", hair: S.pick(["spiky", "tophat", "cap"]) }); S.title = l; S.caption = S.pick(["most intense 1v1 ever 😭", "we trained for this 💀", "nobody won 😭", `"${l}" 💀`]);
    S.music("phonk", 1).show("line", S.pick(["the most serious 1v1 ever", "this was personal 💀", "final battle 😤"]));
    S.beat(2, { say: [[a, l, .2, 1.7]], cam: at([a, b], [21, 18], { h: 0, lh: 3 }) }); S.beat(1, { cam: at(a, [6.5, 5.6], { lh: 4.4, az: .35 }), sfx: [["ting", .1]] }); S.beat(1, { cam: at(b, [6.5, 5.6], { lh: 4.4, az: -.35 }), sfx: [["ting", .1]] });
    for (const n of ["3", "2", "1"]) { S.show("line", n, { huge: true }); S.beat(.62, { sfx: [["boop", 0]], cam: at([a, b], 17, { h: 0, lh: 3 }) }); } S.show("line", "GO", { huge: true }).music(null);
    const go = { go: { [a]: [-.9, 0], [b]: [.9, 0] }, do: { [a]: "run", [b]: "run" }, sfx: [["patter", 0, .6]], cam: at([a, b], 17, { h: 0, lh: 3, still: true }) };
    if (w === "both") { S.beat(.6, go); S.beat(2.6, { hit: { [a]: { v: [-5, 7, 1], s: [0, 0, 5], at: .02 }, [b]: { v: [5, 7, 1], s: [0, 0, -5], at: .02 } }, face: { [a]: "dead", [b]: "dead" }, slow: [.02, .3], sfx: [["bonk", 0], ["vine", .02], ["thud", .9]], shake: .3, cam: at([a, b], 17, { h: 3, lh: 2, still: true }) }); }
    else if (w === "leave") { S.beat(1.3, { face: { [a]: "flat" }, sfx: [["crickets", 0, 1.2]], cam: at([a, b], 17, { h: 0, lh: 3 }) }); S.beat(1.3, { say: [[b, S.pick(["mom said dinner", "gtg", "my phone is at 1%"]), 0, 1.2]], face: { [b]: "blank" }, cam: at(b, 8, { lh: 4 }) }); S.beat(1.4, { go: { [b]: [20, -3] }, do: { [b]: "run" }, sfx: [["patter", 0, 1.3]], cam: at([a, b], 17, { h: 0, lh: 3, still: true }) }); }
    else if (w === "duck") { S.beat(.6, go); squash(S, b, "duck", "quack"); }
    else if (w === "trip") { S.prop("banana", [-1.6, 0, 0]); S.beat(.45, { go: { [a]: [-1.8, 0] }, do: { [a]: "run", [b]: "arms" }, cam: at([a, b], 17, { h: 0, lh: 3 }) }); S.beat(2.6, { hit: { [a]: { v: [9, 13, 0], s: [0, 0, 12], at: .02, part: "legL" } }, face: { [a]: "shock", [b]: "blank" }, slow: [.05, .35], sfx: [["squeak", 0], ["vine", .06], ["thud", 1.3]], cam: at([a, b], 17, { h: 1, lh: 3 }) }); }
    else if (w === "dance") { S.beat(1.1, { go: { [a]: [-1.8, 0], [b]: [1.8, 0] }, do: { [a]: "walk", [b]: "walk" }, cam: at([a, b], 16, { h: 0, lh: 3 }) }); S.beat(2, { do: { [a]: "dance", [b]: "dance" }, face: { [a]: "smile", [b]: "smile" }, turn: { [a]: 0, [b]: 0 }, sfx: [["ding", 0]], cam: at([a, b], 13, { h: 0 }) }); }
    else if (w === "nap") { S.beat(1.8, { do: { [a]: "nap" }, face: { [a]: "sleep" }, say: [[a, "zzz", .3, 1.3]], cam: at(a, 8, { lh: 4 }) }); S.beat(1.6, { do: { [b]: "shrug" }, face: { [b]: "side" }, say: [[b, "bro??", .1, 1.3]], cam: at([a, b], 16, { h: 0, lh: 3 }) }); }
    else { const x = S.actor(0, -12, 0, { boss: true }); S.beat(1.7, { do: { [x]: "peer" }, say: [[x, S.pick(["can u keep it down", "who is winning", "im trying to sleep"]), .2, 1.4]], face: { [a]: "shock", [b]: "shock" }, turn: { [a]: PI, [b]: PI }, cam: at([a, b, x], 27, { h: 1, lh: 6 }) }); S.beat(1.4, { go: { [a]: [-25, 6], [b]: [25, 6] }, do: { [a]: "panic", [b]: "panic" }, sfx: [["scream", 0]], cam: at(x, 25, { lh: 6 }) }); }
    S.music("funk", 1.15).show("line", S.pick(["10/10 fight", "wow", "legendary"]) + " 💀"); S.beat(2.1, { cam: at(w === "leave" ? a : [a, b], [18, 14], { h: 2, lh: 2.6 }), do: w === "dance" ? { [a]: "dance", [b]: "dance" } : w === "leave" ? { [a]: "shrug" } : { [b]: "shrug" }, turn: w === "leave" ? { [a]: 0 } : {}, punch: true });
  },
};

/** Short self-contained jokes for the ranking videos. Each ends with S.last = who to look at. */
const GAGS = {
  trust: { name: "trust fall", play(S) { const a = S.actor(0, 1, -.5, { ...S.main, face: "smile" }), b = S.actor(0, -3.2, 0, { face: "flat" }); S.beat(1.5, { do: { [a]: "wide", [b]: "offer" }, say: [[a, "trust fall!", .1, 1.3]], cam: at([a, b], 14, { az: -.7, h: 1 }) }); S.beat(.8, { go: { [b]: [9, -8] }, do: { [b]: "walk" }, say: [[b, S.pick(["ooh a gem", "brb", "wait my phone"]), 0, .8]], cam: at(a, 14, { az: -.7, h: 1 }) }); S.beat(1.7, { hit: { [a]: { v: [0, 0, -3], s: [-2, 0, 0], at: .02 } }, face: { [a]: "blank" }, sfx: [["fall", 0, .4], ["vine", .5], ["thud", .5]], cam: at(a, 11, { h: 4, az: -.7 }) }); S.last = a; } },
  hug: { name: "free hugs", play(S) { const a = S.actor(0, 2, 0, { face: "smile", hair: "party" }), b = S.actor(0, -34, 0, { boss: true, small: 1.7 }); S.beat(1.6, { do: { [a]: "wide" }, say: [[a, "free hugs :)", .1, 1.5]], cam: at(a, 12, { h: 0 }) }); S.beat(.9, { go: { [b]: [0, -1.5] }, do: { [b]: "run" }, sfx: [["gallop", 0, .85]], shake: .15, cam: at(a, 12, { h: 0 }) }); S.beat(1.7, { do: { [b]: "clapping" }, hit: { [a]: { v: [2, 15, 25], s: [12, 3, 2], at: .02 } }, slow: [.02, .3], face: { [a]: "dead" }, say: [[b, "hug?", .7, 1]], sfx: [["vine", 0], ["thud", 1.1]], shake: .4, cam: at(b, 17, { h: 2, lh: 5 }) }); S.last = b; } },
  duck: { name: "quack", play(S) { const a = S.actor(0, 0, 0, { face: "smug" }); S.beat(1.6, { do: { [a]: "arms" }, say: [[a, S.pick(["nothing can stop me", "best day ever", "i feel lucky"]), .1, 1.4]], cam: at(a, 12, { h: 1 }) }); squash(S, a, "duck", "quack"); S.last = a; } },
  skip: { name: "he slipped", play(S) { const a = S.actor(-9, 0, PI / 2, { ...S.main, face: "smile" }); S.prop("banana", [.6, 0, 0]); S.beat(1.4, { go: { [a]: [0, 0] }, do: { [a]: "strut" }, cam: at(a, 14, { h: 1 }) }); S.beat(2.2, { hit: { [a]: { v: [14, 15, 0], s: [0, 0, 15], at: .02, part: "legL" } }, slow: [.06, .5], face: { [a]: "shock" }, sfx: [["squeak", 0], ["vine", .08], ["thud", 1.3]], cam: at(a, 14, { h: 2 }) }); S.last = a; } },
  seesaw: { name: "bro is gone 💀", play(S) { const a = S.actor(-3.6, 0, .3, { ...S.main, face: "smug", y: .7 }); const p = S.prop("anvil", [3.6, 40, 0], { size: .8 }); S.prop("plank", [0, 0, 0]); S.beat(1.5, { do: { [a]: "arms" }, say: [[a, "watch this", .1, 1.3]], cam: at(a, 22, { h: 1, off: 3.6 }) }); S.beat(.5, { prop: { [p]: [3.6, .6, 0] }, sfx: [["fall", 0, .45]], cam: at(a, 22, { h: 1, off: 3.6, still: true }) }); S.beat(1.9, { hit: { [a]: { v: [2, 74, 0], s: [4, 3, 11], at: .01 } }, face: { [a]: "shock" }, sfx: [["vine", 0], ["whoosh", .02], ["ting", 1.5]], shake: .4, cam: at(a, [20, 26], { h: 0, lh: 4.5 }) }); S.last = p; } },
  mirror: { name: "wrong target", play(S) { const a = S.actor(-2.2, 0, PI / 2 - .3, { ...S.main, face: "angry" }), b = S.actor(2.6, 0, -PI / 2 + .3, { face: "smile" }); S.prop("pillow", [0, -9, 0], { held: a }); S.beat(1.2, { do: { [a]: "raise" }, sfx: [["windup", 0, 1.1]], cam: at([a, b], 14, { h: 0 }) }); S.beat(2.2, { do: { [a]: "swing", [b]: "bow" }, hit: { [a]: { v: [8, 7, 8], s: [6, 9, 0], at: .3 } }, face: { [a]: "shock" }, sfx: [["whoosh", .15], ["vine", .75], ["thud", .8]], say: [[b, "oh hi", 1, 1.1]], cam: at([a, b], 15, { h: 2 }) }); S.last = b; } },
  nap: { name: "afk", play(S) { const a = S.actor(0, 0, 0, { face: "sleep" }), b = S.actor(3.4, 1, -PI / 2, { face: "shock" }); S.beat(1.5, { do: { [a]: "nap", [b]: "cheer" }, say: [[b, "WAKE UP", .1, 1.3]], cam: at([a, b], 13, { h: 0 }) }); S.beat(2.2, { do: { [b]: "point" }, hit: { [a]: { v: [-2, 1, 3], s: [1, 0, 1], at: .3 } }, sfx: [["squeak", .25], ["vine", .8], ["thud", .8]], face: { [b]: "blank" }, cam: at([a, b], 13, { h: 2 }) }); S.last = a; } },
  orbit: { name: "goodbye", play(S) { const a = S.actor(1.6, 0, 0, { face: "flat" }), b = S.actor(0, -8, 0, { boss: true }); S.beat(1.5, { do: { [b]: "peer" }, say: [[a, "is he behind me", .1, 1.4]], cam: at([a, b], 23, { h: 0, lh: 6 }) }); S.beat(2, { do: { [b]: "flick" }, hit: { [a]: { v: [44, 30, 6], s: [3, 8, 14], at: .25 } }, face: { [a]: "shock" }, slow: [.25, .45], sfx: [["vine", .24], ["whoosh", .26], ["ting", 1.6]], shake: .5, cam: at(b, 24, { h: 0, lh: 6 }) }); S.last = b; } },
  domino: { name: "teamwork", play(S) { const L = [-4.5, -1.5, 1.5, 4.5].map((x) => S.actor(x, 0, PI / 2, { face: "smile" })); S.beat(1.4, { do: Object.fromEntries(L.map((k) => [k, "cheer"])), say: [[L[1], "TEAMWORK", .1, 1.2]], cam: at(L, 19, { h: 1 }) }); S.beat(2.3, { hit: Object.fromEntries(L.map((k, i) => [k, { v: [6, 1, 0], s: [0, 0, -4], at: .1 + i * .22 }])), face: Object.fromEntries(L.map((k) => [k, "dead"])), sfx: [["bonk", .1], ["bonk", .32], ["bonk", .54], ["vine", .8]], cam: at(L, 19, { h: 3 }) }); S.last = L[1]; } },
  lift: { name: "so strong", play(S) { const a = S.actor(0, 0, 0, { ...S.main, face: "strain" }); const p = S.prop("trophy", [0, 0, 1.7], { size: .7 }); S.beat(1.9, { do: { [a]: "heave" }, sfx: [["strain", 0, 1.8]], shake: .06, cam: at(a, [12, 10], { h: 0, lh: 2.8 }) }); S.beat(1.9, { hit: { [a]: { v: [0, 14, -16], s: [-12, 0, 0], at: .02 } }, face: { [a]: "shock" }, sfx: [["pfft", 0], ["vine", .7], ["thud", .9]], cam: at(p, 14, { h: 3, lh: 2 }) }); S.last = p; } },
};
/** One player type each, about three seconds. */
const TYPES = {
  afk: { name: "the afk one", play(S) { const a = S.actor(0, 0, 0, { face: "blank" }), b = S.actor(0, -24, 0, { boss: true }); S.beat(2.9, { go: { [b]: [0, -11] }, do: { [b]: "walk" }, sfx: [["stomp", .4], ["stomp", 1.4], ["crickets", 1.9, .9]], shake: .06, cam: at(a, [19, 16], { h: 0, lh: 5 }) }); S.last = a; } },
  scream: { name: "the screamer", play(S) { const a = S.actor(0, 0, 0, { face: "shock" }), d = S.prop("duck", [2.4, 0, 1.5], { size: .3, ry: -.6 }); S.beat(2.8, { do: { [a]: "panic" }, say: [[a, "AAAAAAAAAA", .2, 2.4]], sfx: [["scream", .2], ["scream", 1.4]], shake: .07, cam: at(a, [11, 8], { h: 0 }) }); S.last = a; } },
  leader: { name: "the leader", play(S) { const a = S.actor(0, 0, 0, { face: "angry", hair: "crown" }), C = [-3, 3].map((x) => S.actor(x, -3, 0)); S.beat(1.4, { do: { [a]: "raise", [C[0]]: "cheer", [C[1]]: "cheer" }, say: [[a, "FOLLOW ME", .1, 1.2]], cam: at(a, 12, { h: 0 }) }); S.beat(1.7, { hit: { [a]: { v: [2, 3, 9], s: [6, 0, 1], at: .05 } }, face: { [a]: "dead", [C[0]]: "blank", [C[1]]: "blank" }, sfx: [["squeak", 0], ["vine", .4], ["thud", .45]], cam: at([a, ...C], 14, { h: 2 }) }); S.last = C[0]; } },
  trustme: { name: "mr \"trust me\"", play(S) { const a = S.actor(0, 0, 0, { face: "smug" }); S.beat(1.3, { do: { [a]: "arms" }, say: [[a, "trust me", .1, 1.1]], cam: at(a, 10, { h: 0 }) }); squash(S, a, S.pick(["anvil", "piano"]), null); S.last = a; } },
  greedy: { name: "the gem goblin", play(S) { const a = S.actor(-7, 0, PI / 2, { face: "smile" }), g = S.prop("gem", [0, 0, 0], { size: 1, bob: true }), b = S.actor(5, 0, -PI / 2, { face: "shock" }); S.beat(1.1, { go: { [a]: [-1.4, 0] }, do: { [a]: "run", [b]: "point" }, say: [[b, "that's my-", .1, 1]], sfx: [["patter", 0, 1]], cam: at([g, b], 18, { h: 1, lh: 3 }) }); S.beat(1.8, { go: { [a]: [-24, 0] }, attach: { [g]: a }, turn: { [b]: 0 }, do: { [a]: "run", [b]: "idle" }, face: { [b]: "blank", [a]: "smug" }, sfx: [["ting", 0], ["patter", 0, 1.2]], cam: at(b, 13, { h: 0 }) }); S.last = b; } },
  coach: { name: "the coach", play(S) { const a = S.actor(-1.9, 0, .5, { face: "angry", hair: "cap" }), b = S.actor(2.1, 0, -.4, { face: "sad" }); S.beat(2.9, { do: { [a]: "point", [b]: "nap" }, say: [[a, "jump LEFT not RIGHT", .1, 1.4], [a, "there is no left", 1.6, 1.2]], sfx: [["pop", 1.6]], cam: at([a, b], [14, 12], { h: 0 }) }); S.last = b; } },
  dancer: { name: "the dancer", play(S) { const a = S.actor(0, 1, 0, { face: "smile", hair: "party" }), C = [-6, -4, 4, 6].map((x) => S.actor(x, -5, 0, { face: "shock" })); S.beat(2.8, { do: { [a]: "dance", ...Object.fromEntries(C.map((c) => [c, "panic"])) }, blast: [[-7, -9, .4], [6, -8, 1.1], [-3, -10, 1.8]], sfx: [["boom", .4], ["boom", 1.1], ["boom", 1.8]], shake: .12, cam: at(a, [14, 11], { h: 0 }) }); S.last = a; } },
  tiny: { name: "the little brother", play(S) { const a = S.actor(0, 2, 0, { face: "angry", s: .5 }), b = S.actor(2.6, -1, -.4, { face: "side" }); S.beat(2.8, { do: { [a]: "raise" }, say: [[a, "I WILL WIN", .2, 1.2], [b, "ok buddy", 1.5, 1.2]], cam: at([a, b], [12, 10], { h: 0, lh: 2.6 }) }); S.last = a; } },
  sorry: { name: "the \"my bad\" guy", play(S) { const a = S.actor(-2.4, 0, PI / 2 - .3, { face: "smile" }), b = S.actor(1.6, 0, 0, { face: "smile" }); S.prop("pillow", [0, -9, 0], { held: a }); S.beat(1, { do: { [a]: "raise" }, cam: at([a, b], 14, { h: 0 }) }); S.beat(1.9, { do: { [a]: "swing" }, hit: { [b]: { v: [22, 14, 3], s: [2, 5, -12], at: .2 } }, slow: [.2, .4], face: { [b]: "dead", [a]: "blank" }, say: [[a, "my bad", .8, 1]], sfx: [["bonk", .2], ["vine", .22]], shake: .2, cam: at(a, 14, { h: 0, off: 2 }) }); S.last = a; } },
};

/* Hashtags: five per video, the game's own tag always among them. Picked from the most-watched Shorts in TRENDS.md. */
export const TAGS = { core: ["roblox", "elementrag", "robloxmemes"], extra: ["shorts", "funny", "fyp", "brainrot", "viral", "robloxedit", "ragdoll", "memes"] };
export function write(seed) {
  const S = new Story(seed), names = Object.keys(PLOTS), plot = names[Math.floor(S.r() * names.length)]; S.key.push(plot); PLOTS[plot](S);
  for (const m of S.mus) m[3] ??= S.t;
  const mix = TAGS.extra.map((t) => [S.r(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { seed, plot, key: S.key.join("-"), set: S.set, length: S.t, cast: S.cast, props: S.props, beats: S.beats, hud: S.hud, music: S.mus, title: S.title, caption: S.caption, tags: [...TAGS.core, ...mix.slice(0, 2)] };
}
/** The next story nobody has seen: a new set of jokes, not the same kind as the last four, and a caption that was not used lately. history = [{ key, caption }]. */
export function next(history, start) {
  const recent = history.slice(-4).map((h) => h.key.split("-")[0]), seen = new Set(history.map((h) => h.key)), said = new Set(history.slice(-25).map((h) => h.caption));
  for (let i = 0; i < 40000; i++) { const s = write(start + i); if (!seen.has(s.key) && (i > 9000 || !recent.includes(s.plot)) && (i > 20000 || !said.has(s.caption))) return s; }
  throw new Error("Every story has been told: add jokes to bot/studio/story.js");
}
