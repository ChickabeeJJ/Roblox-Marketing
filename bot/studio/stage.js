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

function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const flameTex = canvasTex(64, 128, (g) => {
  const r = g.createRadialGradient(32, 88, 2, 32, 84, 40); r.addColorStop(0, "#fff6c0"); r.addColorStop(.35, "#ffb52e"); r.addColorStop(.7, "rgba(255,84,10,.55)"); r.addColorStop(1, "rgba(255,40,0,0)");
  g.fillStyle = r; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(44, 44, 62, 64, 58, 94); g.bezierCurveTo(54, 124, 10, 124, 6, 94); g.bezierCurveTo(2, 64, 20, 44, 32, 4); g.fill();
});
export function fire(x, y, z, s = 1, seed = x * 7 + z) {
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    scene.add(m);
    onFrame((t) => { const p = (t * (1.1 + rnd(seed + i) * .5) + rnd(seed + i * 9)) % 1, w = s * (1.25 - p * .9);
      m.position.set(x + Math.sin(t * 5 + i * 2 + seed) * .16 * s, y + p * 1.7 * s, z + (i % 3 - 1) * .1); m.scale.set(w, w * 1.7, 1); m.material.opacity = (1 - p) * .85; });
  }
}
export function arena() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;void main(){float h=clamp(p.y*1.5+.08,0.,1.);vec3 a=vec3(1.,.36,.08),b=vec3(.62,.05,.07),c=vec3(.11,.01,.05);
      vec3 col=h<.35?mix(a,b,h/.35):mix(b,c,(h-.35)/.65);gl_FragColor=vec4(col*.62,1.);}` }));
  scene.add(sky); scene.fog = new THREE.Fog("#a52a14", 55, 190);
  scene.add(new THREE.HemisphereLight("#ffc7a0", "#5a1a12", 1.55));
  const sun = new THREE.DirectionalLight("#fff0dc", 2.6); sun.position.set(14, 30, 20); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = .04; scene.add(sun);
  const rim = new THREE.DirectionalLight("#ff6a1a", 2.2); rim.position.set(-12, 10, -22); scene.add(rim);
  // cracked stone floor with lava showing in the gaps
  const lava = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: "#ff5a10" })); lava.rotation.x = -Math.PI / 2; lava.position.y = -.55; scene.add(lava);
  const stones = ["#4b3a3a", "#43332f", "#55413c", "#3b2d2f"].map((c) => mat(c, { roughness: .95 }));
  for (let i = -8; i <= 8; i++) for (let j = -9; j <= 7; j++) {
    const s = i * 31 + j * 17, far = Math.hypot(i, j) > 6.5; if (far && rnd(s) < .35) continue;
    scene.add(at(box(4.86 - rnd(s) * .1, .9, 4.86 - rnd(s + 1) * .1, stones[Math.floor(rnd(s + 2) * 4)], .16), i * 5, -.45 - rnd(s + 3) * .06, j * 5));
  }
  solid(0, -1, 0, 400, 2, 400);
  for (let i = 0; i < 26; i++) { // dark spikes and crystals on the horizon
    const a = i / 26 * Math.PI * 2, r = 46 + rnd(i) * 34, h = 7 + rnd(i + 50) * 20;
    const m = new THREE.Mesh(new THREE.ConeGeometry(2.5 + rnd(i + 9) * 4, h, 5), i % 5 ? mat("#241318", { flatShading: true }) : glow("#ff7a18", 1.1)); at(m, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r, 0, i, (rnd(i + 3) - .5) * .35); scene.add(m);
  }
  const iron = mat("#1d1719");
  for (const [x, z] of [[-11, -9], [11, -9], [-14, 4], [14, 4]]) { scene.add(at(box(.7, 5, .7, iron), x, 2.5, z), at(box(1.7, .7, 1.7, mat("#c8791f")), x, 5.2, z)); fire(x, 6.1, z, 2); }
  const n = 170, geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: "#ffb040", size: .16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
  onFrame((t) => { const p = geo.attributes.position; for (let i = 0; i < n; i++) { const u = (rnd(i) + t * (.03 + rnd(i + 7) * .05)) % 1; p.setXYZ(i, (rnd(i + 1) - .5) * 46 + Math.sin(t + i), u * 24, (rnd(i + 2) - .5) * 46); } p.needsUpdate = true; });
}

/* ----------------------------------------------------------------- cast */
const faces = {
  smile: (g) => { eyes(g); g.lineWidth = 7; g.beginPath(); g.arc(128, 132, 44, .25 * Math.PI, .75 * Math.PI); g.stroke(); },
  smug: (g) => { g.fillRect(74, 92, 30, 10); g.fillRect(150, 92, 30, 10); g.beginPath(); g.ellipse(89, 108, 12, 13, 0, 0, 7); g.ellipse(166, 108, 12, 13, 0, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(96, 170); g.quadraticCurveTo(140, 184, 170, 156); g.stroke(); },
  shock: (g) => { for (const x of [86, 170]) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x, 104, 24, 28, 0, 0, 7); g.fill(); g.lineWidth = 5; g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.arc(x, 104, 9, 0, 7); g.fill(); } g.beginPath(); g.ellipse(128, 176, 20, 27, 0, 0, 7); g.fill(); },
  strain: (g) => { g.lineWidth = 10; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 66, 88); g.lineTo(128 + s * 28, 110); g.lineTo(128 + s * 66, 122); g.stroke(); } g.fillStyle = "#fff"; g.fillRect(92, 156, 72, 26); g.lineWidth = 6; g.strokeRect(92, 156, 72, 26); for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(92 + i * 18, 156); g.lineTo(92 + i * 18, 182); g.stroke(); } },
  flat: (g) => { eyes(g); g.lineWidth = 8; g.beginPath(); g.moveTo(98, 168); g.lineTo(158, 168); g.stroke(); },
  dead: (g) => { g.lineWidth = 10; for (const x of [86, 170]) { g.beginPath(); g.moveTo(x - 16, 88); g.lineTo(x + 16, 120); g.moveTo(x + 16, 88); g.lineTo(x - 16, 120); g.stroke(); } g.beginPath(); g.arc(128, 184, 24, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); },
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
};
const hb = ([w, h, d, x, y, z, rz = 0], m) => at(box(w, h, d, m, .12), x, y, z, 0, 0, rz);
export const cast = [];
/** A blocky player. Set .x .y .z .ry .pose each frame; call .drop(velocity) once to hand it to physics. */
export class Player {
  constructor({ skin = "#f2c08c", shirt = "#3a7bd5", pants = "#22304a", hair = "bacon", hairColor = "#5b3a22", face: f = "smile", cape, s = 1 } = {}) {
    Object.assign(this, { x: 0, y: 0, z: 0, ry: 0, s, pose: {}, body: null, talk: null, hidden: false });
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
  makeCape(color) {
    const g = new THREE.PlaneGeometry(2.3, 4, 8, 14), m = new THREE.Mesh(g, mat(color, { side: THREE.DoubleSide, roughness: .85 })); m.castShadow = true; this.g.torso.add(m);
    this.g.torso.add(at(box(2.2, .3, 1.2, mat("#d9a531", { metalness: .7, roughness: .3 })), 0, 1, 0)); this.wind = .35; return m;
  }
  fk() { // forward kinematics: root -> hips -> torso -> head and limbs
    const p = this.pose, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), V(1, 1, 1));
    const root = M(this.x, this.y + (p.up || 0) * this.s, this.z, 0, this.ry).scale(V(this.s, this.s, this.s));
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
    const j = (a, pa, b, pb, ang) => world.addConstraint(new C.ConeTwistConstraint(B[a], B[b], { pivotA: new C.Vec3(...pa.map((v) => v * s)), pivotB: new C.Vec3(...pb.map((v) => v * s)), axisA: new C.Vec3(0, 1, 0), axisB: new C.Vec3(0, 1, 0), angle: ang, twistAngle: .7, collideConnected: false }));
    j("torso", [0, 1.05, 0], "head", [0, -.58, 0], .7);
    j("torso", [1.5, .75, 0], "armL", [0, .75, 0], 2.4); j("torso", [-1.5, .75, 0], "armR", [0, .75, 0], 2.4);
    j("torso", [.5, -1, 0], "legL", [0, 1, 0], 1.3); j("torso", [-.5, -1, 0], "legR", [0, 1, 0], 1.3);
  }
  top() { return V(0, 1.35, 0).applyMatrix4(this.g.head.matrix); }
  hand(side) { return V(0, -1.05, 0).applyMatrix4(this.g[side].matrix); }
  sync(t) {
    if (this.body) for (const n in PARTS) this.g[n].matrix.compose(this.body[n].position, this.body[n].quaternion, V(this.s, this.s, this.s));
    else { const F = this.fk(); for (const n in PARTS) this.g[n].matrix.copy(F[n]); }
    for (const n in PARTS) { this.g[n].visible = !this.hidden; this.g[n].matrixWorldNeedsUpdate = true; }
    if (this.cape) { const a = this.cape.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const c = i % 9, r = Math.floor(i / 9) / 14, w = this.body ? .05 : this.wind;
      a.setXYZ(i, (c / 8 - .5) * (2 + r * 1.5), 1 - r * 4.3 * Math.cos(w * 1.1), -.56 - r * 4.3 * Math.sin(w * 1.1) - Math.sin(t * 7 - r * 5 + c * .7) * r * .28 * (.5 + w)); } a.needsUpdate = true; this.cape.geometry.computeVertexNormals(); }
  }
}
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
  const dark = mat("#4a3634", { metalness: .35, roughness: .5 }), trim = mat("#a8481c", { metalness: .4, roughness: .45 }), add = (p, ...m) => b.g[p].add(...m);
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
const composer = new EffectComposer(renderer); let bloom;
const out = document.createElement("canvas"), g = out.getContext("2d"); out.width = W; out.height = H;
function line(text, y, size, o = {}) {
  g.font = `${size}px ${o.font || "TT"}, "Noto Color Emoji"`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  const words = text.split(" "), rows = [""]; for (const w of words) { const t = (rows.at(-1) + " " + w).trim(); if (g.measureText(t).width > W * .8) rows.push(w); else rows[rows.length - 1] = t; }
  rows.forEach((r, i) => { const yy = y * H + (i - (rows.length - 1) / 2) * size * 1.18; g.lineWidth = size * .22; g.strokeStyle = "#000"; g.strokeText(r, W / 2, yy); g.fillStyle = o.color || "#fff"; g.fillText(r, W / 2, yy); });
}
function drawBubble(p, text, pop, size = 46) {
  const q = p.clone().project(camera); if (q.z > 1) return; g.font = `${size}px TT, "Noto Color Emoji"`; g.textAlign = "center"; g.textBaseline = "middle";
  const w = g.measureText(text).width + 62, h = size * 1.9, x = clamp((q.x + 1) / 2 * W, w / 2 + 24, W - w / 2 - 24), y = clamp((1 - q.y) / 2 * H - h / 2 - 26, 250, H - 480), tx = clamp((q.x + 1) / 2 * W, x - w / 2 + 40, x + w / 2 - 40);
  g.save(); g.translate(tx, y + h / 2 + 20); const s = pop < 1 ? 1 - (1 - pop) ** 3 * 1 + Math.sin(pop * Math.PI) * .12 : 1; g.scale(s, s); g.translate(-tx, -(y + h / 2 + 20));
  g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 30); g.moveTo(tx - 16, y + h / 2 - 1); g.lineTo(tx + 16, y + h / 2 - 1); g.lineTo(tx, y + h / 2 + 20); g.fill(); g.fillStyle = "#17171b"; g.fillText(text, x, y + 2); g.restore();
}
/*
 A skit exports: length, setup(), and frame(t) returning
 { cam:[x,y,z], look:[x,y,z], fov, text:[text,y,size,opts], bars:0..1, flash:0..1, black, shake, speed }
 plus says: [[from, to, player, text]] and hits: [[time, fn]] for one-off physics events.
 worldTime(t) lets a skit slow physics down.
*/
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
  frames: Math.round(st.length * FPS), sounds: st.sounds || [],
  draw(i, scale = 1) {
    advance(i); const t = i / FPS; for (const p of cast) p.sync(t); st.late?.(t); for (const f of updaters) f(st.worldTime ? st.worldTime(t) : t);
    const c = st.shot(t); camera.fov = c.fov || 45; camera.position.set(...c.cam); camera.up.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); camera.lookAt(...c.look);
    if (c.shake) { camera.position.x += (rnd(i) - .5) * c.shake; camera.position.y += (rnd(i + 99) - .5) * c.shake; }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (!bloom || bloom.k !== scale) { renderer.setSize(W * scale, H * scale); composer.setSize(W * scale, H * scale); composer.passes.length = 0; composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(W * scale / 2, H * scale / 2), .42, .5, .86); bloom.k = scale; composer.addPass(bloom); composer.addPass(new OutputPass()); }
    composer.render(); g.drawImage(renderer.domElement, 0, 0, W, H);
    const v = g.createRadialGradient(W / 2, H / 2, H * .32, W / 2, H / 2, H * .68); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(10,0,4,.5)"); g.fillStyle = v; g.fillRect(0, 0, W, H);
    for (const [a, b, who, text, size] of st.says || []) if (t >= a && t < b) drawBubble(who.top ? who.top() : who(), text, clamp((t - a) / .16), size);
    if (c.bars) { g.fillStyle = "#000"; const h = H * .13 * c.bars; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); }
    if (c.black) { g.fillStyle = `rgba(0,0,0,${c.black})`; g.fillRect(0, 0, W, H); }
    if (c.text) line(...c.text);
    if (c.flash) { g.fillStyle = `rgba(255,255,255,${c.flash})`; g.fillRect(0, 0, W, H); }
    return out.toDataURL("image/jpeg", .94).slice(23);
  },
};
