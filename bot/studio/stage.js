// The 3D stage: blocky cast, lava arena, boss, ragdoll physics, speech bubbles. Skits live in skits/*.js.
// Everything is a function of time, so any frame can be drawn on its own by any worker.
import * as THREE from "three";
import * as C from "cannon";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

export const W = 1080, H = 1920, FPS = 30;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const ramp = (t, a, b) => smooth((t - a) / (b - a));
/** k(t, [[0, 1], [2, 5]]): eased value between keyframes. Values can be arrays. */
export function k(t, keys, ease = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const [t0, a] = keys[i - 1], [t1, b] = keys[i], u = ease((t - t0) / (t1 - t0));
    return Array.isArray(a) ? a.map((v, j) => v + (b[j] - v) * u) : a + (b - a) * u;
  }
  return keys.at(-1)[1];
}
export const rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 600);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o });
const glow = (color, i = 2.2) => new THREE.MeshStandardMaterial({ color: "#000", emissive: color, emissiveIntensity: i });
const box = (w, h, d, m, r = 0.07) => { const x = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); x.castShadow = x.receiveShadow = true; return x; };
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

/* ---------------------------------------------------------------- world */
const world = new C.World({ gravity: new C.Vec3(0, -52, 0) });
world.allowSleep = false; world.solver.iterations = 30;
world.defaultContactMaterial.friction = 0.5; world.defaultContactMaterial.restitution = 0.18;
export function solid(x, y, z, w, h, d) {
  const b = new C.Body({ mass: 0, shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)) }); b.position.set(x, y, z); world.addBody(b);
}
const updaters = [];
export const onFrame = (f) => updaters.push(f);
const eyeOn = V(0, 0, 0); // where the camera is looking

function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export const flameTex = canvasTex(64, 128, (g) => {
  const r = g.createRadialGradient(32, 88, 2, 32, 84, 40); r.addColorStop(0, "#fff6c0"); r.addColorStop(.35, "#ffb52e"); r.addColorStop(.7, "rgba(255,84,10,.55)"); r.addColorStop(1, "rgba(255,40,0,0)");
  g.fillStyle = r; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(44, 44, 62, 64, 58, 94); g.bezierCurveTo(54, 124, 10, 124, 6, 94); g.bezierCurveTo(2, 64, 20, 44, 32, 4); g.fill();
});
const dotTex = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 2, 16, 16, 15); r.addColorStop(0, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
export function fire(x, y, z, s = 1, seed = x * 7 + z) {
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    scene.add(m);
    onFrame((t) => { const p = (t * (1.1 + rnd(seed + i) * .5) + rnd(seed + i * 9)) % 1, w = s * (1.25 - p * .9);
      m.position.set(x + Math.sin(t * 5 + i * 2 + seed) * .16 * s, y + p * 1.7 * s, z + (i % 3 - 1) * .1); m.scale.set(w, w * 1.7, 1); m.material.opacity = (1 - p) * .85; });
  }
}
/** Six worlds, one per element group of the game. sky = [horizon, middle, top], tile = floor stones, gap = what glows between them. */
const PLACES = {
  lava: { sky: ["#ff5c14", "#9e0d12", "#1c020d"], dim: .8, fog: "#a52a14", hemi: ["#ffd9c0", "#5a2a22", 1.7], sun: "#fff0dc", rim: "#ff6a1a", tile: ["#4b3a3a", "#43332f", "#55413c", "#3b2d2f"], gap: "#ff5a10", dots: "#ffb040", up: 1, far: "spikes", hill: "#241318", hot: "#ff7a18", fire: true },
  ice: { sky: ["#b8e4fb", "#58aeea", "#1f5cb5"], dim: .9, fog: "#b9e2f7", hemi: ["#eaf8ff", "#6d93bd", 1.7], sun: "#ffffff", rim: "#7fd4ff", soft: .62, tile: ["#a9d3ea", "#93c5e2", "#7fb7da", "#bfe0f0"], gap: "#38c8ff", dots: "#ffffff", up: -1, far: "spikes", hill: "#9fd3f0", hot: "#66e2ff" },
  storm: { sky: ["#6b79a8", "#38406b", "#14162e"], dim: .9, fog: "#4a5480", hemi: ["#b9c6ff", "#2b2d4a", 1.5], sun: "#e6ecff", rim: "#ffe14a", tile: ["#4c5270", "#434964", "#565d7d", "#3c4159"], gap: "#ffd92e", dots: "#cfe0ff", up: -6, far: "spikes", hill: "#262a45", hot: "#ffe14a" },
  meadow: { sky: ["#dff5ff", "#74c6ff", "#2b86e8"], dim: 1, fog: "#c3e8ff", hemi: ["#e6f6ff", "#6f9a4a", 1.75], sun: "#fff4d6", rim: "#fff0b0", soft: .78, tile: ["#6cc24a", "#62b843", "#77cc52", "#5cae3f"], gap: "#8a5a34", dull: true, dots: "#ffffff", up: .4, far: "trees", hill: "#4fa53a" },
  candy: { sky: ["#ffd9b8", "#ff8fc2", "#9a5fe0"], dim: .95, fog: "#ffb0d4", hemi: ["#fff1f7", "#c98ab0", 1.75], sun: "#fff6ea", rim: "#ff9ed0", soft: .62, tile: ["#f79cc4", "#f28ab8", "#f6c08a", "#ea7fb0"], gap: "#7a4632", dull: true, dots: "#ffffff", up: .5, far: "lollies", hill: "#ff8fc0" },
  night: { sky: ["#3d5aa8", "#1b2a66", "#080c26"], dim: .95, fog: "#22336e", hemi: ["#a9bfff", "#24324f", 1.45], sun: "#dfe7ff", rim: "#6aa0ff", tile: ["#3f6b57", "#386150", "#47765f", "#335847"], gap: "#1c2a3a", dull: true, dots: "#fff3a0", up: .3, far: "trees", hill: "#23483c", moon: true, lamps: true },
};
const tint = (c) => { const x = new THREE.Color(c); return `vec3(${x.r.toFixed(4)},${x.g.toFixed(4)},${x.b.toFixed(4)})`; };
export function arena(kind = "lava") {
  const T = PLACES[kind], [a, b, c] = T.sky.map(tint);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;void main(){float h=clamp(p.y*1.5+.08,0.,1.);vec3 a=${a},b=${b},c=${c};
      vec3 col=h<.35?mix(a,b,h/.35):mix(b,c,(h-.35)/.65);gl_FragColor=vec4(col*${T.dim.toFixed(2)},1.);}` }));
  scene.add(sky); scene.fog = new THREE.Fog(T.fog, 55, 190);
  scene.add(new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2] * (T.soft || 1)));
  const sun = new THREE.DirectionalLight(T.sun, 2.6 * (T.soft ? .86 : 1)); sun.position.set(14, 30, 20); sun.castShadow = true; scene.add(sun.target);
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = .04; scene.add(sun);
  const rim = new THREE.DirectionalLight(T.rim, 2.2 * (T.soft || 1)); rim.position.set(-12, 10, -22); scene.add(rim);
  onFrame(() => { const z = Math.round((eyeOn.z || 0) / 5) * 5; sun.position.z = 20 + z; sun.target.position.z = z; }); // shadows follow a long walk
  const under = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), T.dull ? new THREE.MeshStandardMaterial({ color: T.gap, roughness: 1 }) : new THREE.MeshBasicMaterial({ color: T.gap })); under.rotation.x = -Math.PI / 2; under.position.y = -.55; scene.add(under);
  const tiles = T.tile.map(() => []);
  for (let i = -9; i <= 9; i++) for (let j = -11; j <= 15; j++) {
    const s = i * 31 + j * 17, far = Math.abs(i) > 6 || j < -7 || j > 12; if (far && rnd(s) < .35) continue;
    tiles[Math.floor(rnd(s + 2) * 4)].push(new THREE.Matrix4().compose(V(i * 5, -.45 - rnd(s + 3) * .06, j * 5), new THREE.Quaternion(), V(1 - rnd(s) * .02, 1, 1 - rnd(s + 1) * .02)));
  }
  const slab = new RoundedBoxGeometry(4.88, .9, 4.88, 2, .16);
  tiles.forEach((l, n) => { const m = new THREE.InstancedMesh(slab, mat(T.tile[n], { roughness: .95 }), l.length); l.forEach((x, i) => m.setMatrixAt(i, x)); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });
  solid(0, -1, 0, 400, 2, 400);
  const leaf = [mat(T.hill, { roughness: .9 }), mat(new THREE.Color(T.hill).offsetHSL(0, .02, .07), { roughness: .9 })], bark = mat("#6b4427"), stick = mat("#fff6f0");
  const tree = (x, z, s) => scene.add(at(box(.9 * s, 3.4 * s, .9 * s, bark), x, 1.7 * s, z), at(box(4.2 * s, 2.6 * s, 4.2 * s, leaf[0], .4), x, 4.2 * s, z, 0, x), at(box(2.9 * s, 2.2 * s, 2.9 * s, leaf[1], .4), x, 6.2 * s, z, 0, x + .5));
  const lolly = (x, z, s, i) => { const top = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * s, 2.2 * s, .7 * s, 30), mat(["#ff4f8b", "#ffd23c", "#5ad1ff", "#8be36b"][i % 4], { roughness: .3 })), mid = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * s, 1.2 * s, .8 * s, 30), mat("#ffffff", { roughness: .3 })); scene.add(at(box(.4 * s, 6 * s, .4 * s, stick), x, 3 * s, z), at(top, x, 7 * s, z, Math.PI / 2, 0, 0), at(mid, x, 7 * s, z, Math.PI / 2, 0, 0)); };
  for (let i = 0; i < 30; i++) {
    const q = i / 30 * Math.PI * 2, r = 46 + rnd(i) * 34, x = Math.cos(q) * r, z = Math.sin(q) * r + 8;
    if (T.far === "trees") tree(x, z, 1.4 + rnd(i + 50) * 1.6); else if (T.far === "lollies") lolly(x, z, 1.2 + rnd(i + 50) * 1.6, i);
    else { const h = 7 + rnd(i + 50) * 20, m = new THREE.Mesh(new THREE.ConeGeometry(2.5 + rnd(i + 9) * 4, h, 5), i % 5 ? mat(T.hill, { flatShading: true }) : glow(T.hot, 1.1)); at(m, x, h / 2 - 1, z, 0, i, (rnd(i + 3) - .5) * .35); scene.add(m); }
  }
  const iron = mat("#1d1719");
  if (T.fire || T.lamps) for (const [x, z] of [[-11, -9], [11, -9], [-14, 4], [14, 4], [-13, 20], [13, 20], [-13, 36], [13, 36]]) { scene.add(at(box(.7, 5, .7, iron), x, 2.5, z), at(box(1.7, .7, 1.7, mat("#c8791f")), x, 5.2, z)); if (T.fire) fire(x, 6.1, z, 2); else scene.add(at(box(1.1, 1.3, 1.1, glow("#ffd27a", 1.8), .2), x, 6.1, z)); }
  else for (const [x, z, i] of [[-19, -14, 0], [19, -13, 1], [-20, 5, 2], [20, 6, 3], [-19, 21, 1], [19, 23, 2], [-19, 38, 3], [20, 39, 0]]) { if (T.far === "trees") tree(x, z, 1); else if (T.far === "lollies") lolly(x, z, 1, i); else for (const [dx, h, w] of [[0, 6.5, 1.3], [1.5, 3.6, .9], [-1.3, 2.7, .8]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), glow(T.hot, .55)); at(m, x + dx, h / 2 - .2, z + dx * .4, 0, i, dx * -.12); scene.add(m); } }
  if (T.far !== "spikes" && !T.moon) for (let i = 0; i < 14; i++) { const x = (rnd(i) - .5) * 190, z = i % 2 ? -100 - rnd(i + 5) * 40 : 110 + rnd(i + 5) * 40, y = 34 + rnd(i + 9) * 34, w = mat("#ffffff", { emissive: "#dfefff", emissiveIntensity: .35, fog: false }); for (const [dx, dy, s] of [[0, 0, 1], [7, -1.5, .75], [-7, -2, .7]]) scene.add(at(box(13 * s, 6.5 * s, 7 * s, w, 2.4), x + dx, y + dy, z)); }
  if (T.moon) { const m = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 20), new THREE.MeshBasicMaterial({ color: "#fff6d8", fog: false })); scene.add(at(m, -34, 62, -150)); const st = new THREE.BufferGeometry(), v = []; for (let i = 0; i < 420; i++) { const a1 = rnd(i) * 6.283, e = .12 + rnd(i + 3) * 1.3; v.push(Math.cos(a1) * Math.cos(e) * 260, Math.sin(e) * 260, Math.sin(a1) * Math.cos(e) * 260); } st.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); scene.add(new THREE.Points(st, new THREE.PointsMaterial({ color: "#ffffff", size: 1.5, fog: false }))); }
  const n = 170, geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: T.dots, size: .2, map: dotTex, transparent: true, opacity: .85, blending: T.fire || T.moon ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  onFrame((t) => { const p = geo.attributes.position; for (let i = 0; i < n; i++) { let u = (rnd(i) + t * T.up * (.03 + rnd(i + 7) * .05)) % 1; if (u < 0) u += 1; p.setXYZ(i, (rnd(i + 1) - .5) * 46 + Math.sin(t + i) * (T.up < -2 ? .1 : 1), u * 24, (rnd(i + 2) - .5) * 46 + (eyeOn.z || 0)); } p.needsUpdate = true; });
}

/* ----------------------------------------------------------------- cast */
const faces = {
  smile: (g) => { eyes(g); g.lineWidth = 7; g.beginPath(); g.arc(128, 132, 44, .25 * Math.PI, .75 * Math.PI); g.stroke(); },
  smug: (g) => { g.fillRect(74, 92, 30, 10); g.fillRect(150, 92, 30, 10); g.beginPath(); g.ellipse(89, 108, 12, 13, 0, 0, 7); g.ellipse(166, 108, 12, 13, 0, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(96, 170); g.quadraticCurveTo(140, 184, 170, 156); g.stroke(); },
  shock: (g) => { for (const x of [86, 170]) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x, 104, 24, 28, 0, 0, 7); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.arc(x, 104, 9, 0, 7); g.fill(); } g.beginPath(); g.ellipse(128, 176, 20, 27, 0, 0, 7); g.fill(); },
  strain: (g) => { g.lineWidth = 10; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 66, 88); g.lineTo(128 + s * 28, 110); g.lineTo(128 + s * 66, 122); g.stroke(); } g.fillStyle = "#fff"; g.fillRect(92, 156, 72, 26); g.lineWidth = 6; g.strokeRect(92, 156, 72, 26); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(92 + i * 18, 156); g.lineTo(92 + i * 18, 182); g.stroke(); } },
  flat: (g) => { eyes(g); g.lineWidth = 8; g.beginPath(); g.moveTo(98, 168); g.lineTo(158, 168); g.stroke(); },
  dead: (g) => { g.lineWidth = 10; for (const x of [86, 170]) { g.beginPath(); g.moveTo(x - 16, 88); g.lineTo(x + 16, 120); g.moveTo(x + 16, 88); g.lineTo(x - 16, 120); g.stroke(); } g.beginPath(); g.arc(128, 184, 24, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); },
  sad: (g) => { eyes(g); g.lineWidth = 8; g.beginPath(); g.arc(128, 196, 34, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 64, 80); g.lineTo(128 + s * 28, 62); g.stroke(); } },
  cry: (g) => { faces.sad(g); g.fillStyle = "#49b8ff"; for (const x of [84, 172]) g.fillRect(x - 11, 126, 22, 90); },
  angry: (g) => { eyes(g); g.lineWidth = 11; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 66, 66); g.lineTo(128 + s * 22, 88); g.stroke(); } g.lineWidth = 8; g.beginPath(); g.arc(128, 192, 30, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); },
  side: (g) => { for (const x of [88, 168]) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x, 104, 24, 20, 0, 0, 7); g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.arc(x + 12, 105, 10, 0, 7); g.fill(); } g.lineWidth = 8; g.beginPath(); g.moveTo(104, 168); g.lineTo(152, 168); g.stroke(); },
  sleep: (g) => { g.lineWidth = 8; for (const x of [88, 168]) { g.beginPath(); g.arc(x, 96, 20, .15 * Math.PI, .85 * Math.PI); g.stroke(); } g.beginPath(); g.ellipse(128, 168, 11, 14, 0, 0, 7); g.fill(); },
  blank: (g) => { for (const x of [88, 168]) { g.beginPath(); g.arc(x, 106, 9, 0, 7); g.fill(); } g.lineWidth = 7; g.beginPath(); g.moveTo(116, 164); g.lineTo(140, 164); g.stroke(); },
};
function eyes(g) { g.beginPath(); g.ellipse(88, 104, 12, 19, 0, 0, 7); g.ellipse(168, 104, 12, 19, 0, 0, 7); g.fill(); }
const faceTex = {};
const face = (n) => faceTex[n] ??= canvasTex(256, 256, (g) => { g.strokeStyle = g.fillStyle = "#15100f"; g.lineCap = g.lineJoin = "round"; faces[n](g); });

const PARTS = { torso: [2, 2, 1], head: [1.22, 1.2, 1.22], armL: [.96, 2, .96], armR: [.96, 2, .96], legL: [.96, 2, .96], legR: [.96, 2, .96] };
const HAIR = {
  none: () => [],
  bacon: (m) => [[1.4, .42, 1.42, 0, .62, -.02], [.34, .75, .3, -.6, .3, .58], [.3, .95, .3, .62, .2, .52], [.36, .6, .3, 0, .42, .68], [1.42, .95, .34, 0, .2, -.6], [.4, .5, .4, .35, .95, .1, .4], [.4, .55, .4, -.4, .92, -.1, -.4]].map((a) => hb(a, m)),
  long: (m) => [[1.44, .42, 1.44, 0, .62, 0], [.24, 1.5, 1.2, -.7, 0, -.1], [.24, 1.5, 1.2, .7, 0, -.1], [1.44, 1.9, .3, 0, -.25, -.62]].map((a) => hb(a, m)),
  spiky: (m) => [[1.36, .34, 1.36, 0, .6, 0], ...[-.5, 0, .5].flatMap((x) => [-.4, .1, .5].map((z) => [.42, .8, .42, x, .9, z, x * .7]))].map((a) => hb(a, m)),
  cap: (m) => [[1.36, .5, 1.36, 0, .62, 0], [1.1, .12, .9, 0, .45, .9]].map((a) => hb(a, m)),
  bun: (m) => [[1.4, .4, 1.4, 0, .6, 0], [1.4, .9, .3, 0, .25, -.6], [.7, .7, .7, 0, 1.1, -.2]].map((a) => hb(a, m)),
  crown: () => { const y = mat("#ffc42e", { metalness: .15, roughness: .3 }), r = mat("#e0203c", { roughness: .3 }); return [hb([1.34, .34, 1.34, 0, .72, 0], y), ...[[-.5, .5], [0, .5], [.5, .5], [-.5, -.5], [0, -.5], [.5, -.5]].map(([x, z]) => hb([.26, .6, .26, x, 1.05, z], y)), hb([.24, .24, .12, 0, .72, .68], r)]; },
  party: () => { const c = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.4, 22), mat("#ff4fa0")), b = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), mat("#ffe14a")); c.castShadow = true; return [at(c, 0, 1.25, 0), at(b, 0, 1.98, 0), hb([1.12, .14, 1.12, 0, .62, 0], mat("#35d0ff"))]; },
  beanie: (m) => [[1.38, .62, 1.38, 0, .62, 0], [1.46, .28, 1.46, 0, .36, 0], [.4, .4, .4, 0, 1.05, 0]].map((a) => hb(a, m)),
  cat: (m) => [[1.36, .3, 1.36, 0, .6, 0], [.42, .5, .24, .42, .92, 0, .3], [.42, .5, .24, -.42, .92, 0, -.3]].map((a) => hb(a, m)),
  tophat: () => { const k = mat("#1c1c24"); return [hb([1.9, .14, 1.9, 0, .64, 0], k), hb([1.2, 1.2, 1.2, 0, 1.25, 0], k), hb([1.24, .24, 1.24, 0, .85, 0], mat("#d3213d"))]; },
};
const hb = ([w, h, d, x, y, z, rz = 0], m) => at(box(w, h, d, m, .12), x, y, z, 0, 0, rz);
export const cast = [];
/** A blocky player. Set .x .y .z .ry .pose each frame; call .drop(velocity) once to hand it to physics. */
export class Player {
  constructor({ skin = "#f2c08c", shirt = "#3a7bd5", pants = "#22304a", hair = "bacon", hairColor = "#5b3a22", face: f = "smile", cape, s = 1 } = {}) {
    Object.assign(this, { x: 0, y: 0, z: 0, ry: 0, s, pose: {}, body: null, talk: null, hidden: false, flat: 1 });
    this.g = {}; const m = { torso: mat(shirt), head: mat(skin), armL: mat(skin), armR: mat(skin), legL: mat(pants), legR: mat(pants) };
    for (const n in PARTS) { const g = this.g[n] = new THREE.Group(); g.matrixAutoUpdate = false; const b = box(...PARTS[n], m[n], n === "head" ? .3 : .09); g.add(b); scene.add(g); }
    for (const n of ["armL", "armR"]) this.g[n].add(at(box(1, 1.05, 1, mat(shirt), .09), 0, .5, 0));
    for (const n of ["legL", "legR"]) this.g[n].add(at(box(1, .35, 1.06, mat("#e9e4dc"), .09), 0, -.85, .02));
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), new THREE.MeshBasicMaterial({ map: face(f), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); this.face.position.z = .622; this.g.head.add(this.face);
    for (const h of HAIR[hair](mat(hairColor, { roughness: .8 }))) this.g.head.add(h);
    if (cape) this.cape = this.makeCape(cape);
    cast.push(this);
  }
  setFace(n) { this.face.material.map = face(n); }
  /** Blown up in a cartoon: everything turns charcoal. */
  soot() { for (const n in PARTS) this.g[n].traverse((o) => { if (o.material?.color && o !== this.face) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color("#17141a"), .88); } }); this.face.material.color.set("#ffffff"); this.setFace("shock"); }
  makeCape(color) {
    const g = new THREE.PlaneGeometry(2.3, 4, 8, 14), m = new THREE.Mesh(g, mat(color, { side: THREE.DoubleSide, roughness: .85 })); m.castShadow = true; this.g.torso.add(m);
    this.g.torso.add(at(box(2.2, .3, 1.2, mat("#d9a531", { metalness: .7, roughness: .3 })), 0, 1, 0)); this.wind = .35; return m;
  }
  fk() { // forward kinematics: root -> hips -> torso -> head and limbs
    const p = this.pose, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), V(1, 1, 1));
    const root = M(this.x, this.y + (p.up || 0) * this.s, this.z, 0, this.ry).scale(V(this.s * (this.flat < 1 ? 1.35 : 1), this.s * this.flat, this.s * (this.flat < 1 ? 1.35 : 1)));
    const hips = root.clone().multiply(M(0, 2, 0, p.lean || 0, p.twist || 0, p.tilt || 0));
    const out = { torso: hips.clone().multiply(M(0, 1, 0)) };
    out.head = hips.clone().multiply(M(0, 2.05, 0, p.nod || 0, p.look || 0, p.cock || 0)).multiply(M(0, .58, 0));
    for (const [n, sx] of [["armL", 1], ["armR", -1]]) { const a = p[n] || [0, 0]; out[n] = hips.clone().multiply(M(sx * 1.5, 1.75, 0, a[0], 0, sx * a[1])).multiply(M(0, -.75, 0)); }
    for (const [n, sx] of [["legL", 1], ["legR", -1]]) { const a = p[n] || [0, 0]; out[n] = root.clone().multiply(M(sx * .5, 2, 0, a[0], 0, sx * a[1])).multiply(M(0, -1, 0)); }
    return out;
  }
  /** Go limp. push = [vx,vy,vz], spin = [x,y,z]; hit = part that takes the blow. */
  drop(push = [0, 0, 0], spin = [0, 0, 0], hit = "head") {
    if (this.body) return; const F = this.fk(), B = this.body = {}, s = this.s;
    for (const n in PARTS) {
      const [w, h, d] = PARTS[n], p = V(), q = new THREE.Quaternion(), sc = V(); F[n].decompose(p, q, sc);
      const b = B[n] = new C.Body({ mass: n === "torso" ? 6 : 2, shape: new C.Box(new C.Vec3(w / 2 * s * .94, h / 2 * s * .94, d / 2 * s * .94)), linearDamping: .06, angularDamping: .22, collisionFilterGroup: 2, collisionFilterMask: 1 });
      b.position.copy(p); b.quaternion.copy(q); const m = n === hit ? 1.5 : 1; b.velocity.set(push[0] * m, push[1] * m, push[2] * m); b.angularVelocity.set(...spin); world.addBody(b);
    }
    this.joints = []; const j = (a, pa, b, pb, ang) => { const c = new C.ConeTwistConstraint(B[a], B[b], { pivotA: new C.Vec3(...pa.map((v) => v * s)), pivotB: new C.Vec3(...pb.map((v) => v * s)), axisA: new C.Vec3(0, 1, 0), axisB: new C.Vec3(0, 1, 0), angle: ang, twistAngle: .7, collideConnected: false }); this.joints.push(c); world.addConstraint(c); };
    j("torso", [0, 1.05, 0], "head", [0, -.58, 0], .7);
    j("torso", [1.5, .75, 0], "armL", [0, .75, 0], 2.4); j("torso", [-1.5, .75, 0], "armR", [0, .75, 0], 2.4);
    j("torso", [.5, -1, 0], "legL", [0, 1, 0], 1.3); j("torso", [-.5, -1, 0], "legR", [0, 1, 0], 1.3);
  }
  top() { return V(0, 1.35, 0).applyMatrix4(this.g.head.matrix); }
  hand(side) { return V(0, -1.05, 0).applyMatrix4(this.g[side].matrix); }
  sync(t) {
    if (this.body) for (const n in PARTS) { const { x, y, z, w } = this.body[n].quaternion; this.g[n].matrix.compose(this.body[n].position, new THREE.Quaternion(x, y, z, w), V(this.s, this.s, this.s)); }
    else { const F = this.fk(); for (const n in PARTS) this.g[n].matrix.copy(F[n]); }
    for (const n in PARTS) { this.g[n].visible = !this.hidden; this.g[n].matrixWorldNeedsUpdate = true; }
    if (this.cape) { const a = this.cape.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const c = i % 9, r = Math.floor(i / 9) / 14, w = this.body ? .05 : this.wind;
      a.setXYZ(i, (c / 8 - .5) * (2 + r * 1.5), 1 - r * 4.3 * Math.cos(w * 1.1), -.56 - r * 4.3 * Math.sin(w * 1.1) - Math.sin(t * 7 - r * 5 + c * .7) * r * .28 * (.5 + w)); } a.needsUpdate = true; this.cape.geometry.computeVertexNormals(); }
  }
}
/** Take somebody out of the physics once their scene is over. */
export const retire = (p) => { p.hidden = true; if (p.body && !p.gone) { p.gone = true; for (const n in PARTS) world.removeBody(p.body[n]); for (const j of p.joints || []) world.removeConstraint(j); } };
export const walk = (t, amp = .7, hz = 1.6) => { const s = Math.sin(t * hz * Math.PI * 2) * amp; return { legL: [s, 0], legR: [-s, 0], armL: [-s * .8, .05], armR: [s * .8, .05], up: Math.abs(s) * -.1 }; };
export const cheer = (t, i) => { const j = Math.max(0, Math.sin(t * 9 + i * 1.7)); return { armL: [-2.9 + Math.sin(t * 13 + i) * .25, .2], armR: [-2.9 + Math.sin(t * 12 + i * 2) * .25, .2], up: j * .9 }; };
export const idle = (t, i = 0) => ({ armL: [Math.sin(t * 2 + i) * .05, .06], armR: [-Math.sin(t * 2 + i) * .05, .06], nod: Math.sin(t * 1.4 + i) * .04 });
const LOOKS = [
  { shirt: "#d33b3b", hair: "spiky", hairColor: "#1b1b1f", skin: "#f0c39a" }, { shirt: "#f2f2f2", hair: "cap", hairColor: "#e63946", skin: "#8d5a3b", pants: "#30343f" },
  { shirt: "#7d3fc4", hair: "long", hairColor: "#e8c14b", skin: "#f7d7b5", pants: "#ececf2" }, { shirt: "#1f1f25", hair: "spiky", hairColor: "#ececec", skin: "#f1cda5", pants: "#1a1a1e" },
  { shirt: "#28a86b", hair: "bun", hairColor: "#3a2418", skin: "#6f452c", pants: "#d9c8a4" }, { shirt: "#ff8fb8", hair: "long", hairColor: "#7a3f22", skin: "#f5cda9", pants: "#ffffff" },
  { shirt: "#2f6fe0", hair: "none", skin: "#f5d030", pants: "#4aa94a" }, { shirt: "#e79a24", hair: "cap", hairColor: "#22262e", skin: "#f0c39a", pants: "#2b3a5a" },
  { shirt: "#52708a", hair: "bacon", hairColor: "#6b4427", skin: "#f2c08c", pants: "#25354d" },
];
export const crowd = (n, o = {}) => Array.from({ length: n }, (_, i) => new Player({ ...LOOKS[i % LOOKS.length], ...o }));

/** The lava boss from the trailer: black armour, glowing yellow slabs, burning crown. Same skeleton, 2.6x size. */
export function boss() {
  const b = new Player({ skin: "#2a2124", shirt: "#332628", pants: "#2a2022", hair: "none", s: 2.6 }); b.face.visible = false; b.eyes = glow("#ffd21a", 2.4); b.vents = glow("#ffb300", 1.7);
  const dark = mat("#33262b", { metalness: .1, roughness: .5 }), trim = mat("#b34a1a", { metalness: .1, roughness: .45 }), add = (p, ...m) => b.g[p].add(...m);
  add("head", at(box(1.5, .95, 1.5, dark), 0, .35, 0), at(box(1.5, .3, 1.55, trim), 0, -.55, 0), at(box(.38, .15, .1, b.eyes, .02), .32, -.13, .72, 0, 0, .28), at(box(.38, .15, .1, b.eyes, .02), -.32, -.13, .72, 0, 0, -.28));
  b.crown = [-.62, -.31, 0, .31, .62].map((x, i) => { const c = new THREE.Mesh(new THREE.ConeGeometry(.17, i % 2 ? .75 : 1.05, 4), b.eyes); at(c, x, 1.15, .1, 0, .7, -x * .5); add("head", c); return c; });
  add("torso", at(box(2.3, 1.15, 1.35, dark), 0, .5, 0), at(box(2.1, .3, 1.3, trim), 0, -.85, 0), ...[-.5, -.17, .17, .5].map((x) => at(box(.17, .8, .1, b.vents, .03), x, .35, .7)));
  for (const n of ["armL", "armR"]) add(n, at(box(1.5, .9, 1.5, dark), 0, .85, 0), at(box(1.3, .75, 1.3, trim), 0, -.75, 0), ...[-.3, .1].map((y) => at(box(.7, .16, .1, b.vents, .03), 0, y, .52, 0, 0, .3)), at(box(.9, .2, .1, b.vents, .03), 0, .85, .77, 0, 0, .3));
  for (const n of ["legL", "legR"]) add(n, at(box(1.15, .7, 1.25, dark), 0, -.65, .05), at(box(.6, .14, .1, b.vents, .03), 0, .1, .52));
  b.power = 1; onFrame(() => { b.eyes.emissiveIntensity = 2.6 * b.power; b.vents.emissiveIntensity = .12 + 1.7 * b.power; for (const c of b.crown) c.scale.y = .25 + .75 * b.power; });
  return b;
}
/** The elemental pillow from the trailer. */
export function pillow(color = "#2f7fe0") {
  const g = new THREE.SphereGeometry(1, 28, 20), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const f = (v) => Math.sign(v) * Math.abs(v) ** .42; const x = f(a.getX(i)), y = f(a.getY(i)); a.setXYZ(i, x * 1.15, y * .85, a.getZ(i) * .42); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color, { roughness: .9 })); m.castShadow = true;
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .22 : .5, q = i * Math.PI / 5; st[i ? "lineTo" : "moveTo"](Math.sin(q) * r, Math.cos(q) * r); }
  for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: .06, bevelEnabled: false }), mat("#fff3c4")); at(d, 0, 0, s > 0 ? .39 : -.39, 0, s > 0 ? 0 : Math.PI); m.add(d); }
  scene.add(m); return m;
}
/** Glowing cord between moving points. */
export function strand(color, width = .09) {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color })); scene.add(m);
  m.set = (pts) => { m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, width, 5); }; return m;
}
export function light(color, x, y, z, i = 0, d = 60) { const l = new THREE.PointLight(color, i, d, 1.4); l.position.set(x, y, z); scene.add(l); return l; }
export const add = (...o) => scene.add(...o);
export { THREE, V, box, mat, glow, at };

/* --------------------------------------------------------------- output */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); let bloom;
const out = document.createElement("canvas"), g = out.getContext("2d"); out.width = W; out.height = H;
function line(text, y, size, o = {}) {
  g.font = `${size}px ${o.font || "TT"}, "Noto Color Emoji"`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  const words = text.split(" "), rows = [""]; for (const w of words) { const t = (rows.at(-1) + " " + w).trim(); if (g.measureText(t).width > W * .8) rows.push(w); else rows[rows.length - 1] = t; }
  rows.forEach((r, i) => { const yy = y * H + (i - (rows.length - 1) / 2) * size * 1.18; g.lineWidth = size * .22; g.strokeStyle = "#000"; g.strokeText(r, W / 2, yy); g.fillStyle = o.color || "#fff"; g.fillText(r, W / 2, yy); });
}
function drawBubble(p, text, pop, size = 58, top = 250) {
  const q = p.clone().project(camera); if (q.z > 1) return; const fit = () => { g.font = `${size}px TT, "Noto Color Emoji"`; return g.measureText(text).width; }; while (fit() > W * .8) size -= 2; g.font = `${size}px TT, "Noto Color Emoji"`; g.textAlign = "center"; g.textBaseline = "middle";
  const w = g.measureText(text).width + 62, h = size * 1.9, x = clamp((q.x + 1) / 2 * W, w / 2 + 24, W - w / 2 - 24), y = clamp((1 - q.y) / 2 * H - h / 2 - 26, top + h / 2, H - 480), tx = clamp((q.x + 1) / 2 * W, x - w / 2 + 40, x + w / 2 - 40);
  g.save(); g.translate(tx, y + h / 2 + 20); const s = pop < 1 ? 1 - (1 - pop) ** 3 * 1 + Math.sin(pop * Math.PI) * .12 : 1; g.scale(s, s); g.translate(-tx, -(y + h / 2 + 20));
  g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 30); g.moveTo(tx - 16, y + h / 2 - 1); g.lineTo(tx + 16, y + h / 2 - 1); g.lineTo(tx, y + h / 2 + 20); g.fill(); g.fillStyle = "#17171b"; g.fillText(text, x, y + 2); g.restore();
}
/*
 A skit exports: length, setup(), and frame(t) returning
 { cam:[x,y,z], look:[x,y,z], fov, text:[text,y,size,opts], bars:0..1, flash:0..1, black, shake, speed }
 plus says: [[from, to, player, text]] and hits: [[time, fn]] for one-off physics events.
 worldTime(t) lets a skit slow physics down.
*/
(async () => { // not awaited at the top level: skits import this file, so it has to finish loading first
const name = new URLSearchParams(location.search).get("skit");
const skit = await import(`/studio/skits/${name}.js`);
await Promise.all([document.fonts.load("40px TT"), document.fonts.load("40px TTB")]);
const st = skit.setup(); let cur = -1, prev = 0, fired = 0; const hits = (st.hits || []).sort((a, b) => a[0] - b[0]);
function advance(i) { // physics and one-off events run in order; drawing is separate
  while (cur < i) { cur++; const t = cur / FPS; st.act(t); while (fired < hits.length && hits[fired][0] <= t) hits[fired++][1]();
    const wt = st.worldTime ? st.worldTime(t) : t, dt = wt - prev; prev = wt; if (dt > 0) { const n = Math.max(1, Math.ceil(dt * 240)); for (let j = 0; j < n; j++) world.step(dt / n); }
    st.after?.(t); }
}
window.studio = {
  frames: Math.round(st.length * FPS), sounds: st.sounds || [], music: st.music || [],
  draw(i, scale = 1) {
    advance(i); const t = i / FPS; for (const p of cast) p.sync(t); eyeOn.set(...st.shot(t).look); st.late?.(t); for (const f of updaters) f(st.worldTime ? st.worldTime(t) : t);
    const c = st.shot(t); camera.fov = c.fov || 45; camera.position.set(...c.cam); camera.up.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); camera.lookAt(...c.look);
    if (c.shake) { camera.position.x += (rnd(i) - .5) * c.shake; camera.position.y += (rnd(i + 99) - .5) * c.shake; }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (!bloom || bloom.k !== scale) { renderer.setSize(W * scale, H * scale); composer.setSize(W * scale, H * scale); composer.passes.length = 0; composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(W * scale / 2, H * scale / 2), .42, .5, .86); bloom.k = scale; composer.addPass(bloom); composer.addPass(new OutputPass()); }
    composer.render(); g.drawImage(renderer.domElement, 0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, H * .32, W / 2, H / 2, H * .68); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(10,0,4,.5)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    for (const [a, b, who, text, size] of st.says || []) if (t >= a && t < b) drawBubble(who.top ? who.top() : who(), text, clamp((t - a) / .16), size, st.sayTop?.(t));
    if (c.bars) { g.fillStyle = "#000"; const h = H * .13 * c.bars; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); }
    if (c.black) { g.fillStyle = `rgba(0,0,0,${c.black})`; g.fillRect(0, 0, W, H); }
    if (c.text) line(...c.text); st.hud?.(g, t);
    if (c.flash) { g.fillStyle = `rgba(255,255,255,${c.flash})`; g.fillRect(0, 0, W, H); }
    return out.toDataURL("image/jpeg", .94).slice(23);
  },
};
})().catch((e) => { window.failed = String(e.stack || e); throw e; });
