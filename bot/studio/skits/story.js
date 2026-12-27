// The director. Takes a story from ../story.js (plain data) and films it: poses, props, camera, captions.
import { arena, Player, boss, pillow, walk, cheer, idle, ramp, smooth, rnd, onFrame, light, add, THREE, V, box, mat, glow, at, W, H, FPS, retire, flameTex } from "/studio/stage.js";
import { write } from "/studio/story.js";
const PI = Math.PI, sin = Math.sin, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;

/* ---- poses: (t = clock, u = seconds since the pose began, i = whose) */
const arms = (a, b = a) => ({ armL: a, armR: b });
export const POSE = {
  idle: (t, u, i) => idle(t, i), walk: (t) => walk(t, .6, 1.5), strut: (t) => ({ ...walk(t, .62, 1.35), lean: -.08, twist: sin(t * 8.5) * .12, nod: -.08 }),
  run: (t) => ({ ...walk(t, 1.15, 2.7), lean: .3, nod: -.2 }), panic: (t, u, i) => ({ ...walk(t, 1.1, 3), ...arms([-2.8 + sin(t * 21 + i) * .3, .35], [-2.8 + sin(t * 23) * .3, .35]), nod: -.2 }),
  sneak: (t) => ({ ...walk(t, .45, 1.2), lean: .45, nod: -.35, up: -.12, ...arms([-1.3, -.25]) }),
  cheer: (t, u, i) => cheer(t, i), raise: (t, u) => ({ armR: [-3.1 - Math.min(u, .4) * .5, .1], armL: [-.4, .3], twist: -.4, lean: -.12 }),
  swing: (t, u) => { const s = ramp(u, .08, .26); return { armR: [lerp(-3.3, -.7, s), lerp(.1, -.5, s)], armL: [.5 * s, .4], twist: lerp(-.45, .75, s), lean: lerp(-.12, .32, s) }; },
  wide: (t, u) => { const s = ramp(u, 0, .7); return { ...arms([-.25 * s, 1.45 * s]), nod: -.22 * s, lean: -.08 * s, up: sin(t * 2.4) * .04 }; },
  arms: (t) => ({ ...arms([-1.25, -.62], [-1.12, -.62]), nod: -.08 + sin(t * 2) * .02, lean: -.05 }),
  inhale: (t, u) => { const s = ramp(u, 0, 1.2); return { lean: -.35 * s, nod: -.4 * s, ...arms([-.8 * s, .5 * s]), up: .05 * s }; },
  sneeze: (t, u) => { const s = ramp(u, .02, .16); return { lean: lerp(-.35, .6, s), nod: lerp(-.4, .4, s), ...arms([lerp(-.8, .9, s), .5]) }; },
  oneleg: (t) => ({ ...arms([0, 1.5 + sin(t * 9) * .22], [0, 1.5 - sin(t * 9) * .22]), legL: [-1.4, 0], tilt: sin(t * 7) * .1 }),
  heave: (t, u) => ({ lean: .95 - ramp(u % 1.1, .2, .9) * .18, nod: -.35, ...arms([-1.15, -.25]), legL: [-.25, .15], legR: [-.25, .15], up: -.15, twist: sin(t * 45) * .02 }),
  nap: (t, u) => ({ nod: .55 * ramp(u, 0, .6), lean: .1 + sin(t * 1.6) * .04, ...arms([.05, .04]) }),
  lookup: (t, u) => ({ nod: -.75 * ramp(u, 0, .3), lean: -.1, ...arms([-.1, .2]) }),
  peer: (t, u) => { const s = ramp(u, 0, .6); return { lean: .42 * s, nod: .3 * s, ...arms([.25 * s, .3 * s]), legL: [0, .1], legR: [0, .1] }; },
  flick: (t, u) => ({ armR: [lerp(-.6, -1.4, ramp(u, .1, .24)), lerp(.9, -.4, ramp(u, .16, .26))], armL: [.2, .1], lean: .4, nod: .25, twist: ramp(u, .14, .26) * .35 }),
  stomp: (t, u) => ({ legR: [lerp(-1.3, -.15, ramp(u, .12, .24)), 0], lean: .15, nod: .4, ...arms([-.2, .6]) }),
  clapping: (t, u) => { const c = Math.abs(((u * 3.6 + .1) % 1) * 2 - 1); return { ...arms([-1.35, lerp(-.5, .7, c)]), lean: .3, nod: .25 }; },
  spin: (t, u) => ({ twist: ramp(u, .08, .42) * PI * 2, ...arms([0, 1.4 * ramp(u, 0, .15) * (1 - ramp(u, .45, .7))]) }),
  dance: (t, u, i) => { const b = t * 8.8 + (i % 2) * PI, s = sin(b); return { ...arms([-1.5 - s * 1.1, .4], [-1.5 + s * 1.1, .4]), twist: s * .4, tilt: sin(b) * .12, up: Math.abs(s) * .35, legL: [s * .4, .12], legR: [-s * .4, .12], nod: Math.abs(s) * .25 }; },
  point: (t, u) => ({ armR: [-1.5 * ramp(u, 0, .16) + sin(t * 11) * .06, 0], armL: [.15, .1], lean: .08 }),
  sit: (t) => ({ up: -1.5, legL: [-1.5, .12], legR: [-1.5, .12], nod: .38 + sin(t * 1.7) * .03, lean: .12, ...arms([-.7, -.1]) }),
  offer: (t, u) => ({ ...arms([-1.35 * ramp(u, 0, .3), -.1]), lean: .1 }), hug: (t, u) => ({ ...arms([-1.45 * ramp(u, 0, .4), -.35 * ramp(u, .2, .6)]), lean: .12, nod: .1, tilt: sin(t * 2.2) * .05 }),
  push: (t, u) => ({ ...arms([-1.55 * ramp(u, 0, .1), -.12]), lean: .3 * ramp(u, 0, .12), legR: [.5, 0], legL: [-.3, 0] }),
  charge: (t) => ({ ...arms([.45, .75]), lean: .16, nod: -.2, up: -.2, legL: [-.2, .28], legR: [-.2, .28], twist: sin(t * 60) * .035 }),
  tremble: (t) => ({ armR: [-1.25 + sin(t * 55) * .05, -.25], armL: [.1, .1], lean: .18, twist: sin(t * 47) * .03, nod: .2 }),
  press: (t, u) => { const s = ramp(u, .1, .32); return { armR: [-1.3 + s * .35, -.3], armL: [.4, .2], lean: .2 + s * .45, nod: -.1 }; },
  nod: (t) => ({ ...idle(t), nod: .18 + sin(t * 11) * .2 }), shrug: (t, u) => { const s = ramp(u, 0, .2); return { ...arms([-.55 * s, .85 * s]), cock: .22 * s, up: .06 * s }; }, bow: (t, u) => ({ lean: 1.1 * ramp(u, .05, .3), nod: .3, ...arms([.2, .1]) }),
};
const LOCO = new Set(["walk", "strut", "run", "panic", "sneak"]), KEYS = ["up", "lean", "twist", "tilt", "nod", "look", "cock"], LIMB = ["armL", "armR", "legL", "legR"];
function mixPose(a, b, u) { const o = {}; for (const n of KEYS) o[n] = lerp(a[n] || 0, b[n] || 0, u); for (const n of LIMB) { const p = a[n] || [0, 0], q = b[n] || [0, 0]; o[n] = [lerp(p[0], q[0], u), lerp(p[1], q[1], u)]; } return o; }

/* ---- props. Each returns a group standing on y = 0 and its height. */
const M = {}, m_ = (c, o) => M[c + JSON.stringify(o || 0)] ??= mat(c, o), ball = (r, m, sy = 1) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); b.scale.y = sy; b.castShadow = b.receiveShadow = true; return b; };
const cyl = (a, b, h, m, n = 28) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, n), m); c.castShadow = c.receiveShadow = true; return c; };
const gold = () => m_("#ffc42e", { metalness: .15, roughness: .3 });
const MAKE = {
  pillow: (o) => { const g = new THREE.Group(); g.add(pillow(o.color)); return [g, 1.6]; },
  anvil: () => { const i = m_("#5b6372", { metalness: .1, roughness: .42 }); return [[at(box(3.6, .7, 2.2, i, .16), 0, .35, 0), at(box(1.7, 1.3, 1.3, i, .2), 0, 1.3, 0), at(box(4.2, 1.2, 1.9, i, .16), 0, 2.4, 0), at(new THREE.Mesh(new THREE.ConeGeometry(.75, 1.9, 20), i), 2.9, 2.55, 0, 0, 0, -PI / 2)], 3]; },
  piano: () => { const b = m_("#23171c", { roughness: .25 }), k = [at(box(5.2, 4, 1.5, b, .14), 0, 2.2, -.5), at(box(5.2, .5, 2.4, b, .12), 0, 1.7, .5), at(box(4.6, .16, .8, m_("#fbf7ea"), .04), 0, 2.02, 1.05), at(box(4.4, .1, .5, gold(), .04), 0, 3.4, .28), at(box(.4, 1.6, .4, b), -2.2, .8, 1.3), at(box(.4, 1.6, .4, b), 2.2, .8, 1.3)]; for (let i = 0; i < 11; i++) if (i % 7 !== 2 && i % 7 !== 6) k.push(at(box(.2, .16, .45, m_("#17171b"), .03), -2 + i * .4, 2.14, .88)); return [k, 4.2]; },
  duck: () => { const y = m_("#ffd21f", { roughness: .35 }), o = m_("#ff8420", { roughness: .4 }), b = m_("#17171b", { roughness: .2 }), w = m_("#ffffff"); const body = ball(2.2, y, .8); body.scale.z = 1.2; const wing = (s) => { const q = ball(1.1, y, .7); q.scale.x = .45; return at(q, s * 2.05, 1.9, -.2, -.25, 0, 0); }; const bill = ball(.85, o, .34); bill.scale.z = 1.05;
    return [[at(body, 0, 1.75, 0), at(ball(1.55, y), 0, 4.1, 1), wing(1), wing(-1), at(bill, 0, 3.8, 2.55), ...[1, -1].flatMap((s) => [at(ball(.27, b), s * .72, 4.55, 2.18), at(ball(.09, w), s * .72 + .08, 4.66, 2.42)]), at(new THREE.Mesh(new THREE.ConeGeometry(.8, 1.5, 16), y), 0, 2.4, -2.5, -.9, 0, 0)], 5.8]; },
  gem: () => { const s = new THREE.Mesh(new THREE.OctahedronGeometry(1.15), new THREE.MeshStandardMaterial({ color: "#19d3ff", emissive: "#0a7fd6", emissiveIntensity: .7, roughness: .12, flatShading: true })); s.scale.y = 1.25; s.castShadow = true; return [[at(s, 0, 2.3, 0)], 3.9]; },
  chest: () => { const w = m_("#8a4c22"), g = gold(); return [[at(box(3, 1.4, 2, w, .12), 0, .7, 0), at(box(3.1, .9, 2.1, m_("#a05c2b"), .3), 0, 1.75, 0), ...[-1, 1].map((x) => at(box(.32, 2.35, 2.2, g, .06), x, 1.15, 0)), at(box(.7, .8, .3, g, .08), 0, 1.35, 1.05)], 2.4]; },
  button: () => { const d = cyl(.62, .68, .42, new THREE.MeshStandardMaterial({ color: "#ff2436", emissive: "#a00014", emissiveIntensity: .6, roughness: .3 })); d.name = "press"; return [[at(box(1.9, 1.7, 1.9, m_("#e8b02a"), .16), 0, .85, 0), at(box(2.05, .25, 2.05, m_("#2a2a32"), .06), 0, 1.72, 0), at(cyl(.8, .85, .16, m_("#d9d9e2")), 0, 1.9, 0), at(d, 0, 2.12, 0), ...[-.6, 0, .6].map((x) => at(box(.24, 1.2, .06, m_("#2a2a32"), .02), x, .85, .95, 0, 0, -.5))], 2.4]; },
  cake: () => { const p = m_("#ff8fc0"), c = m_("#fff3df"), f = glow("#ffb52e", 2.6); return [[at(cyl(1.5, 1.55, 1.1, m_("#c98a52")), 0, .55, 0), at(cyl(1.6, 1.58, .35, p), 0, 1.15, 0), at(cyl(1, 1.05, .8, c), 0, 1.7, 0), at(cyl(1.08, 1.06, .25, p), 0, 2.15, 0), ...[0, 1, 2, 3, 4].map((i) => at(ball(.2, m_("#e6203a")), sin(i * 1.257) * .8, 2.4, Math.cos(i * 1.257) * .8)), at(cyl(.09, .09, .7, m_("#5ac8ff")), 0, 2.6, 0), at(ball(.15, f, 1.6), 0, 3.12, 0)], 3.4]; },
  trophy: () => { const g = gold(), t = (s) => at(new THREE.Mesh(new THREE.TorusGeometry(.55, .13, 10, 24), g), s * 1.2, 2.9, 0); return [[at(box(1.7, .6, 1.7, m_("#3b2621"), .1), 0, .3, 0), at(cyl(.28, .6, 1.1, g), 0, 1.1, 0), at(cyl(1.2, .45, 1.7, g), 0, 2.5, 0), t(1), t(-1), at(ball(.45, m_("#fff1b8")), 0, 2.6, .75)], 3.8]; },
  banana: () => { const y = m_("#ffe135", { roughness: .5 }), a = [at(ball(.28, y), 0, .42, 0), at(cyl(.07, .1, .35, m_("#6b4a1c")), 0, .75, 0)]; for (let i = 0; i < 4; i++) { const p = new THREE.Group(), q = ball(.62, y, .16); q.scale.z = .42; at(q, .62, 0, 0, 0, 0, -.42); p.add(q); a.push(at(p, 0, .36, 0, 0, i * PI / 2 + .4, 0)); } return [a, 1]; },
  pole: () => { const r = m_("#e63946"), w = m_("#f6f3ec"), a = []; for (let i = 0; i < 8; i++) a.push(at(cyl(.42, .42, 1, i % 2 ? r : w), 0, i + .5, 0)); a.push(at(ball(.65, gold()), 0, 8.3, 0)); return [a, 8.6]; },
  bomb: () => [[at(ball(1, m_("#22232b", { roughness: .3, metalness: .3 })), 0, 0, 0), at(cyl(.28, .28, .3, m_("#6a6c78")), 0, 1, 0), at(cyl(.06, .06, .6, m_("#d8b77a")), .12, 1.35, 0, 0, 0, -.4), at(ball(.17, glow("#ffb52e", 3)), .25, 1.65, 0)], 1.8],
  plank: () => [[at(box(9.6, .35, 1.8, m_("#b47a40"), .08), 0, .55, 0, 0, 0, 0), at(cyl(.45, .45, 1.8, m_("#5a5f6c")), 0, .2, 0, PI / 2, 0, 0)], .8],
};
function makeProp(o) { let [parts, h] = MAKE[o.type](o); const g = Array.isArray(parts) ? new THREE.Group().add(...parts) : parts; const s = o.size || 1; g.scale.setScalar(s); add(g); return { g, h: h * s, o, pos: [...o.at], from: [...o.at], held: o.held, ry: o.ry || 0 }; }

/* ---- the shoot */
export function setup() {
  const q = new URLSearchParams(location.search), S = write(+q.get("seed")); window.story = S; arena(S.set);
  const A = {}, P = {}; let n = 0;
  for (const [k, c] of Object.entries(S.cast)) {
    const p = c.boss ? boss() : new Player(c); if (c.boss && c.small) p.s = c.small; Object.assign(p, { x: c.x, y: c.y || 0, z: c.z, ry: c.ry, n: n++ });
    A[k] = { p, c, act: "idle", since: 0, last: {}, now: {}, ry0: c.ry, ry1: c.ry, x0: c.x, z0: c.z, x1: c.x, z1: c.z };
  }
  for (const [k, o] of Object.entries(S.props)) P[k] = makeProp(o);
  const total = Math.round(S.length * FPS), B = S.beats, wt = [0]; // slow motion: story time in, physics time out
  const beatAt = (t) => { let i = B.length - 1; while (i > 0 && B[i].t > t + 1e-6) i--; return i; };
  for (let i = 1; i <= total + 2; i++) { const b = B[beatAt(i / FPS)], u = i / FPS - b.t; wt.push(wt.at(-1) + (b.slow && u >= b.slow[0] && u < b.slow[1] ? .2 : 1) / FPS); }

  // effects: hit stars, blasts, aura, soot smoke
  const hits = [], stars = [], booms = [], tex = flameTex; const fx = light("#ffb060", 0, 4, 0, 0, 40);
  const sprite = (color, blend = THREE.AdditiveBlending) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, blending: blend, transparent: true, depthWrite: false })); s.visible = false; add(s); return s; };
  const starTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"); g.translate(128, 128); for (const [r, f] of [[124, "#ff9a1f"], [96, "#fff2b0"], [64, "#ffffff"]]) { g.fillStyle = f; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i * PI / 9, d = i % 2 ? r * .48 : r * (.8 + rnd(i) * .2); g[i ? "lineTo" : "moveTo"](sin(a) * d, Math.cos(a) * d); } g.fill(); } return new THREE.CanvasTexture(c); })();
  const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false, depthTest: false })); star.visible = false; add(star);
  const embers = Array.from({ length: 22 }, () => sprite("#ffb050")), ring = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 8, 48), new THREE.MeshBasicMaterial({ color: "#ffe0a0", transparent: true })); ring.rotation.x = PI / 2; ring.visible = false; add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true })); core.visible = false; add(core);
  const wisps = Array.from({ length: 14 }, () => sprite("#ffffff")), smoke = Array.from({ length: 8 }, () => sprite("#4a4450", THREE.NormalBlending));

  let bi = -1, focus = null, cur = null, room = 0;
  const where = (k) => A[k] ? (A[k].p.body ? { x: A[k].p.body.torso.position.x, y: A[k].p.body.torso.position.y + .2, z: A[k].p.body.torso.position.z, limp: true } : { x: A[k].p.x, z: A[k].p.z }) : { x: P[k].pos[0], z: P[k].pos[2] };
  const centre = (c) => { let x = 0, z = 0, y = 0; for (const k of c.on) { const w = where(k); x += w.x; z += w.z; y += w.limp ? w.y : c.lh; } const m = c.on.length; return [x / m + (c.off || 0), y / m, z / m]; };
  /** How far back the camera has to stand so everybody in the shot fits the narrow frame. */
  const roomFor = (c) => { if (c.on.length < 2) return 0; const w = c.on.map((k) => { const p = where(k), s = A[k]?.p.s || 1; return [p.x * Math.cos(c.az) - p.z * sin(c.az), 1.75 * s]; }), m = (focus[0] - (c.off || 0)) * Math.cos(c.az) - focus[2] * sin(c.az); return Math.min(34, Math.max(...w.map(([x, r]) => Math.abs(x - m) + r)) / (Math.tan(c.fov * PI / 360) * W / H)); };
  function begin(b, t) {
    if (cur && cur.scene !== b.scene) for (const a of Object.values(A)) if (a.c.scene !== b.scene) retire(a.p);
    for (const [k, a] of Object.entries(A)) {
      a.x0 = a.p.x; a.z0 = a.p.z; [a.x1, a.z1] = b.go?.[k] || [a.p.x, a.p.z]; a.ry0 = a.p.ry; a.ry1 = a.p.ry; const moves = !!b.go?.[k];
      const next = b.do?.[k] || (LOCO.has(a.act) && !moves ? "idle" : a.act); if (next !== a.act || b.do?.[k] === "swing") { a.act = next; a.since = t; a.last = a.now; }
      if (moves && LOCO.has(a.act)) a.ry1 = Math.atan2(a.x1 - a.x0, a.z1 - a.z0); if (b.turn && k in b.turn) a.ry1 = b.turn[k];
      let d = (a.ry1 - a.ry0) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; a.ry1 = a.ry0 + d;
      if (b.face?.[k]) a.p.setFace(b.face[k]); if (b.soot?.[k]) { a.p.soot(); a.sooty = t; }
    }
    for (const [k, p] of Object.entries(P)) { p.from = [...p.pos]; p.to = b.prop?.[k]; if (b.attach?.[k]) p.carried = b.attach[k]; if (p.to) p.held = null; }
  }
  for (const b of B) {
    for (const [k, h] of Object.entries(b.hit || {})) hits.push([b.t + h.at, () => { const a = A[k]; if (a.p.body) return; a.p.sync(b.t + h.at); const top = a.p.top(); a.p.drop(h.v, h.s, h.part || "head"); if (Math.hypot(...h.v) > 11) stars.push([b.t + h.at, top]); }]);
    for (const [k, o] of Object.entries(b.flat || {})) hits.push([b.t + o, () => { A[k].p.flat = .07; stars.push([b.t + o, V(A[k].p.x, 1.2, A[k].p.z + 1)]); }]);
    for (const [x, z, o] of b.blast || []) booms.push([b.t + o, x, z]);
  }

  function act(t) {
    const i = beatAt(t); while (bi < i) { bi++; begin(B[bi], B[bi].t); cur = B[bi]; focus = null; } const b = cur, u = t - b.t, f = clamp(u / Math.max(b.d, .01));
    for (const a of Object.values(A)) {
      const p = a.p; p.hidden = a.c.scene !== b.scene || t < (a.c.from || 0) - 1e-6 || t >= (a.c.to ?? 1e9) - 1e-6; if (p.body) continue; const ease = LOCO.has(a.act) ? f : smooth(clamp(u / .4));
      p.x = lerp(a.x0, a.x1, ease); p.z = lerp(a.z0, a.z1, ease); p.ry = lerp(a.ry0, a.ry1, smooth(clamp(u / .22)));
      p.pose = a.now = mixPose(a.last, POSE[a.act](t, t - a.since, p.n), smooth(clamp((t - a.since) / (a.act === "swing" ? .05 : .16))));
    }
    carry(t);
    const fresh = !focus; if (!focus || !b.cam?.still) { if (b.cam?.on) { const c = centre(b.cam); focus = focus ? focus.map((v, j) => lerp(v, c[j], .35)) : c; const r = roomFor(b.cam); room = fresh ? r : lerp(room, r, .2); } }
  }
  function carry(t) { // props move in here, not while drawing, because workers skip frames
    const b = cur, u = t - b.t;
    for (const [k, p] of Object.entries(P)) {
      p.g.visible = p.o.scene === b.scene && t >= p.o.from - 1e-6; const fall = p.to && p.to[1] < p.from[1] - 5 && p.to[1] >= 0; p.g.rotation.set(0, p.ry, 0);
      if (p.to) { const d = b.flat ? .3 : b.d, s = clamp(u / d); p.pos = p.from.map((v, j) => lerp(v, p.to[j], fall ? s * s : s)); if (fall && s >= 1) { const w = Math.exp(-(u - d) * 14) * sin((u - d) * 40) * .12; p.g.scale.set((1 - w) * (p.o.size || 1), (1 + w) * (p.o.size || 1), (1 - w) * (p.o.size || 1)); } }
      if (p.held && !A[p.held].p.body) { const h = A[p.held].p; h.sync(t); p.out ||= A[p.held].act === "raise" || A[p.held].act === "swing"; p.g.visible &&= !!p.out; const e = h.hand("armR"), up = h.g.armR.matrix.elements; p.pos = [e.x - up[4] * .75, e.y - up[5] * .75, e.z - up[6] * .75]; p.g.rotation.set(0, h.ry, up[4] * .6); }
      else if (p.held && !p.fell) { p.fell = true; p.pos[1] = .6; }
      if (p.carried) { const h = A[p.carried].p; p.pos = [h.x, h.y + 5.1 * h.s, h.z]; }
      const y = p.o.bob ? sin(t * 3 + p.pos[2]) * .22 + .15 : 0; if (p.o.bob && p.o.type === "gem") p.g.rotation.y = t * 2; if (p.o.spin && p.to) p.g.rotation.z = t * p.o.spin * 2; if (p.o.flat && !p.to) p.g.rotation.x = -PI / 2;
      p.g.position.set(p.pos[0], p.pos[1] + y, p.pos[2]);
      const d = p.g.getObjectByName?.("press"); if (d) { const hit = B.find((x) => Object.values(x.do || {}).includes("press")); d.position.y = 2.12 - .22 * (hit ? ramp(t, hit.t + .26, hit.t + .32) * (1 - ramp(t, hit.t + .6, hit.t + .8)) : 0); }
    }
  }
  function late(t) {
    const b = cur, u = t - b.t;
    const s = stars.findLast((x) => t >= x[0] && t < x[0] + .2); star.visible = !!s; if (s) { const v = (t - s[0]) / .2; star.position.copy(s[1]); star.scale.setScalar(2.5 + v * 5); star.material.opacity = 1 - v * v; star.material.rotation = v; }
    const e = booms.findLast((x) => t >= x[0] && t < x[0] + 1.1), v = e ? t - e[0] : 9; ring.visible = core.visible = !!e && v < .5; fx.intensity = e ? 900 * Math.exp(-v * 7) : 0;
    if (e) { fx.position.set(e[1], 4, e[2]); core.position.set(e[1], 1, e[2]); core.scale.setScalar(.6 + ramp(v, 0, .28) * 3.6); core.material.opacity = 1 - ramp(v, .08, .42); ring.position.set(e[1], .3, e[2]); ring.scale.setScalar(1 + v * 20); ring.material.opacity = 1 - v * 2; }
    embers.forEach((m, j) => { m.visible = !!e; if (!e) return; const a = rnd(j) * 7, r = 5 + rnd(j + 40) * 12, up = 9 + rnd(j + 80) * 13; m.position.set(e[1] + sin(a) * r * v, .8 + up * v - 15 * v * v, e[2] + Math.cos(a) * r * v); const z = (1 - v / 1.1) * (.7 + rnd(j + 9)); m.scale.set(z, z * 1.5, 1); m.material.opacity = 1 - v / 1.1; });
    const w = Object.entries(b.aura || {})[0]; wisps.forEach((m, j) => { m.visible = !!w; if (!w) return; const p = A[w[0]].p, c = (t * 1.7 + rnd(j)) % 1, a = j * 2.4 + t * 2, g = ramp(u, 0, 1.2); m.material.color.set(w[1]); m.position.set(p.x + sin(a) * 1.7, c * 6.5, p.z + Math.cos(a) * 1.3); m.scale.set(1.5 * g * (1 - c * .6), 3 * g * (1 - c * .5), 1); m.material.opacity = (1 - c) * .8; });
    const so = Object.values(A).find((a) => a.sooty && !a.p.hidden); smoke.forEach((m, j) => { m.visible = !!so; if (!so) return; const c = (t * .7 + j / 8) % 1, h = so.p.top(); m.position.set(h.x + sin(j * 2 + t * 2) * .4 * c, h.y - .5 + c * 2.6, h.z); m.scale.setScalar(.7 + c * 1.5); m.material.opacity = (1 - c) * .55; });
  }

  const one = (v, f) => Array.isArray(v) ? lerp(v[0], v[1], smooth(f)) : v;
  function shot(t) {
    const b = cur, u = t - b.t, f = clamp(u / Math.max(b.d, .01)), c = b.cam || { on: Object.keys(A).slice(0, 1), d: [12], h: 1, lh: 3.6, az: 0, fov: 45 }, F = c.on ? focus || centre(c) : null;
    const punch = b.punch ? Math.exp(-u * 9) * .16 : 0, h = stars.findLast((x) => t >= x[0]), flash = Math.max(h ? .55 * Math.exp(-(t - h[0]) * 26) : 0, b.punch ? .4 * Math.exp(-u * 16) : 0);
    const shakeT = b.hit ? Math.min(...Object.values(b.hit).map((x) => x.at)) : b.flat ? .3 : 0, shake = (b.shake || 0) * (u >= shakeT ? (b.hit || b.flat ? Math.exp(-(u - shakeT) * 3.5) * 1.5 : 1) : .1);
    if (c.eye) { const g = clamp(u / Math.min(b.d, .85)), y = one(c.yaw, g), p = one(c.pitch, g), e = c.eye.map((v) => one(v, f * 1.6 > 1 ? 1 : f * 1.6)); return { cam: e, look: [e[0] + sin(y) * Math.cos(p), e[1] + sin(p), e[2] + Math.cos(y) * Math.cos(p)], fov: one(c.fov, f), roll: one(c.roll || 0, clamp(f * 1.4)), shake, flash }; }
    const d = one(c.d.length > 1 ? c.d : c.d[0], f) * Math.max(1, room / c.d.at(-1)) * (1 - punch), ly = Math.max(.6, F[1]) + (showing(t, S)?.label ? d * .05 : 0), y = Math.max(.7, ly + c.h * 1.15);
    return { cam: [F[0] + sin(c.az) * d, y, F[2] + Math.cos(c.az) * d], look: [F[0], ly, F[2]], fov: c.fov, shake, flash };
  }

  const says = [], sounds = [];
  for (const b of B) { for (const [k, text, o, d] of b.say || []) { says.push([b.t + o, b.t + o + d, A[k] ? A[k].p : () => V(P[k].pos[0], P[k].pos[1] + P[k].h + .3, P[k].pos[2]), text]); sounds.push(["pop", b.t + o]); } for (const [name, o, d] of b.sfx || []) sounds.push(d ? [name, b.t + o, d] : [name, b.t + o]); }
  return { length: S.length, act, hits, late, says, shot, sounds, music: S.music, worldTime: (t) => wt[Math.min(wt.length - 1, Math.round(t * FPS))], hud: (g, t) => hud(g, t, S), sayTop: (t) => hudBottom(t, S) };
}

/* ---- captions, in the styles of the most-watched Shorts (TRENDS.md) */
const COL = { red: "#ff3b47", yellow: "#ffd92e", green: "#4dff6a", white: "#ffffff" }, EMO = ', "Noto Color Emoji", "Segoe UI Emoji"';
function rich(text) { const out = []; for (const m of text.matchAll(/\{(\w+):([^}]*)\}|([^{]+)/g)) for (const w of (m[2] ?? m[3]).split(/\s+/).filter(Boolean)) out.push([w, COL[m[1]] || "#fff"]); return out; }
function words(g, list, y, size, o = {}) { // centred, wrapped, thick outline; returns the bottom edge
  g.font = `${size}px ${o.font || "TTB"}${EMO}`; g.textBaseline = "middle"; g.textAlign = "left"; g.lineJoin = "round"; const sp = size * .26, rows = [[]]; let w = 0;
  for (const [s, c] of list) { const l = g.measureText(s).width; if (w && w + sp + l > W * .84) { rows.push([]); w = 0; } rows.at(-1).push([s, c, l]); w += (w ? sp : 0) + l; }
  rows.forEach((r, i) => { let x = W / 2 - (r.reduce((a, b) => a + b[2], 0) + sp * (r.length - 1)) / 2; const yy = y + i * size * 1.16; for (const pass of [0, 1]) { let xx = x; for (const [s, c, l] of r) { if (!pass) { g.lineWidth = size * .24; g.strokeStyle = "#000"; g.strokeText(s, xx, yy); } else { g.fillStyle = c; g.fillText(s, xx, yy); } xx += l + sp; } } });
  return y + (rows.length - .5) * size * 1.16;
}
const showing = (t, S) => { let h = null; for (const x of S.hud) if (x.from <= t + 1e-6) h = x; return h; };
function hudBottom(t, S) { const h = showing(t, S); return !h || h.kind === "none" ? 300 : h.kind === "bar" ? 480 : h.kind === "rank" ? 520 : h.label || h.kind === "vs" ? 560 : h.kind === "quote" ? 520 : 460; }
function hud(g, t, S) {
  const h = showing(t, S); if (!h || h.kind === "none") return; const u = t - h.from, plain = (s, c = "#fff") => s.split(" ").map((w) => [w, c]), Y = H * .148; g.save();
  if (h.huge) { const s = 1 + .8 * Math.exp(-u * 14); g.translate(W / 2, H * .3); g.scale(s, s); g.translate(-W / 2, -H * .3); words(g, plain(h.text, h.text === "GO" ? COL.green : COL.yellow), H * .3, 230); }
  else if (h.kind === "bar") { // one glowing word on black, the "discipline" look
    const b = 330; g.fillStyle = "#000"; g.fillRect(0, 0, W, b); g.fillRect(0, H - 250, W, 250); let z = 150; g.font = `${z}px TTB`; const l = g.measureText(h.text).width; if (l > W * .86) z *= W * .86 / l; g.font = `${z}px TTB`; g.textAlign = "center"; g.textBaseline = "middle"; g.shadowColor = "#fff"; g.shadowBlur = 34 + sin(t * 5) * 10; g.fillStyle = "#fff"; g.fillText(h.text, W / 2, b - 92); g.fillText(h.text, W / 2, b - 92);
  } else if (h.kind === "quote") words(g, plain(h.text), Y, 74, { font: "TT" });
  else if (h.kind === "rank") {
    words(g, rich(h.text), Y - 30, 82); const cs = [COL.red, "#ff9a2e", COL.green]; // 3, 2, 1 fill in as they happen
    for (let n = 1; n <= 3; n++) { const it = h.items.find((x) => x[0] === n), y = H * .62 + n * 96; g.font = `68px TTB${EMO}`; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 16; g.strokeStyle = "#000"; const s = `${n}.`; g.strokeText(s, 60, y); g.fillStyle = cs[3 - n]; g.fillText(s, 60, y); if (it) { g.font = `56px TTB${EMO}`; const pop = n === h.items.at(-1)[0] ? 1 - Math.exp(-u * 12) : 1; g.globalAlpha = pop; g.strokeText(it[1], 146, y); g.fillStyle = "#fff"; g.fillText(it[1], 146, y); g.globalAlpha = 1; } }
  } else {
    let y = words(g, h.kind === "vs" ? rich(h.text) : plain(h.text), Y, h.kind === "vs" ? 84 : 78);
    if (h.label) { const s = 1 + .5 * Math.exp(-u * 14); y += 66; g.translate(W / 2, y); g.scale(s, s); g.translate(-W / 2, -y); words(g, plain(h.label, h.green ? COL.green : COL.yellow), y, 76); }
    if (h.pill) { g.font = `78px TTB`; const l = g.measureText(h.pill).width + 90; y += 82 + sin(t * 26) * 5; g.fillStyle = "#e5132b"; g.beginPath(); g.roundRect(W / 2 - l / 2, y - 60, l, 120, 28); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(h.pill, W / 2, y + 4); }
  }
  g.restore();
}
