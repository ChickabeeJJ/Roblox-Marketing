// "god of stories..." -> "god of larping". He plays out the finale, then a noob arrives with a pillow.
import { arena, Player, crowd, cast, walk, idle, cheer, k, ramp, rnd, add, box, mat, at, solid, strand, pillow, light, V, THREE, glow } from "../stage.js";
const HIT = 11.55, FLASH = 12.35, END = 16.4;
export function setup() {
  arena();
  const stone = mat("#5d4a47", { roughness: .9 }), steps = 7;
  for (let i = 0; i < steps; i++) { const h = (i + 1) * .8, z = 1.5 - i * 1.6; add(at(box(11 - i * .35, h, 1.75, stone, .1), 0, h / 2, z)); solid(0, h / 2, z, 11 - i * .35, h, 1.75); }
  add(at(box(9, 5.6, 7, stone, .15), 0, 2.8, -12.6)); solid(0, 2.8, -12.6, 9, 5.6, 7);
  const gold = mat("#d9a531", { metalness: .75, roughness: .3 });                       // the throne
  add(at(box(3.4, 1.3, 2.4, stone), 0, 6.2, -14), at(box(3.6, 6.4, .7, stone), 0, 8.6, -15.1), at(box(3.9, .35, .9, gold), 0, 11.8, -15.1), at(box(.6, 1.5, 2.4, gold), -1.7, 7.1, -14), at(box(.6, 1.5, 2.4, gold), 1.7, 7.1, -14));
  const him = new Player({ shirt: "#1f6b46", pants: "#15241d", skin: "#f3d2b3", hair: "long", hairColor: "#17120f", face: "flat", cape: "#1c7a4c" });
  const fans = crowd(9), noob = new Player({ skin: "#f5d030", shirt: "#2f6fe0", pants: "#4aa94a", hair: "none", face: "smile" }), weapon = pillow("#e2467f");
  fans.forEach((f, i) => { const a = -1.15 + i * .29; f.home = [Math.sin(a) * 12.5, 11 - Math.cos(a) * 1 + rnd(i) * 2.4]; [f.x, f.z] = f.home; f.ry = Math.atan2(-f.x, -8 - f.z); });
  const cols = ["#ff6a1a", "#3aa0ff", "#7dff6a", "#c08bff", "#ffe25a", "#5affe0", "#ff6ab8", "#ffffff"], cords = Array.from({ length: 16 }, (_, i) => strand(cols[i % 8], .06 + rnd(i) * .05));
  const aura = light("#7dffb0", 0, 12, -10), WT = (t) => t < HIT ? t : t < FLASH ? HIT + (t - HIT) * .22 : HIT + (FLASH - HIT) * .22 + (t - FLASH);
  const pos = (t) => k(t, [[0, [0, 4.4]], [3.2, [-0, -2.6]], [3.21, [0, -10.5]], [END, [0, -10.5]]], (x) => x);
  const floor = (z) => z > 2.4 ? 0 : z < -8.9 ? 5.6 : Math.min(7, Math.floor((2.4 - z) / 1.6) + 1) * .8;
  return {
    length: END, worldTime: WT,
    act(t) {
      const [x, z] = pos(t); if (!him.body) { him.x = x; him.z = z; him.y += (floor(z) - him.y) * (t < .1 || Math.abs(t - 3.21) < .04 ? 1 : .3); him.ry = t < 3.2 ? Math.PI : 0; }
      him.wind = k(t, [[0, .3], [3.2, .45], [5, 1], [HIT, 1.25]]);
      if (t < 3.2) him.pose = { ...walk(t, .5, 1.05), lean: .06 };
      else { const pull = ramp(t, 4.2, 6.4), tight = ramp(t, 8.7, 10.6), q = Math.sin(t * 31) * .02 * pull;
        him.pose = { armL: [-.35 - pull * .5 - tight * .5 + q, 1.45 + pull * .1 - tight * .55], armR: [-.35 - pull * .5 - tight * .5 - q, 1.45 + pull * .1 - tight * .55], lean: .16 * pull - tight * .2, nod: .12 * pull - tight * .32, legL: [-.12, .14], legR: [.14, .14] }; }
      him.setFace(t > FLASH ? "dead" : t > HIT - .05 ? "shock" : t > 4.4 && t < 8.6 ? "strain" : t > 8.6 ? "smug" : "flat");
      fans.forEach((f, i) => { f.setFace(t > 6.4 && t < HIT ? "shock" : t > FLASH ? "flat" : "smile"); f.pose = t > 6.4 && t < 8.6 ? { ...idle(t, i), armL: i % 3 ? [-2.5, -.35] : [0, .1], armR: i % 3 ? [-2.5, -.35] : [0, .1], nod: -.2 } : { ...idle(t, i), nod: t > FLASH ? .12 : -.18 }; });
      const r = k(t, [[10.55, [9.5, -11.4]], [HIT - .12, [2.55, -10.9]], [END, [2.55, -10.9]]], (q) => q);
      noob.x = r[0]; noob.z = r[1]; noob.y = 5.6; noob.ry = -Math.PI / 2 + ramp(t, 12.6, 13) * .9; noob.hidden = t < 10.4;
      const sw = ramp(t, HIT - .28, HIT + .08); noob.pose = t < HIT - .3 ? { ...walk(t, 1, 3.4), armR: [-2.9, .1], armL: [-2.9, .1], lean: .22 } : { armR: [-2.9 + sw * 1.75, .1], armL: [-2.9 + sw * 1.75, .1], lean: .25 * sw, twist: 0, legL: [-.4, 0], legR: [.4, 0] };
    },
    hits: [[HIT, () => him.drop([-9, 7, 21], [7, 2, 5], "head")]],
    late(t) {
      const m = noob.hand("armL").add(noob.hand("armR")).multiplyScalar(.5), d = V(0, -1, 0).transformDirection(noob.g.armR.matrix); weapon.position.copy(m).addScaledVector(d, .9); weapon.rotation.set(Math.PI / 2 + noob.pose.armR[0], noob.ry, 0, "YXZ"); weapon.visible = !noob.hidden;
      const L = him.hand("armL"), R = him.hand("armR"), snap = Math.max(0, t - HIT), grab = ramp(t, 3.4, 4.3);
      cords.forEach((c, i) => { const s = i % 2 ? 1 : -1, n = i >> 1, h = s > 0 ? L : R, w = Math.sin(t * 2.2 + i * 1.3), far = V(s * (34 + n * 3), 15 + n * 5.5, -24 + n * 2.5);
        const loose = V(s * (4 + n * 1.5), 13 + n + w, -13), end = snap > .1 ? V(s * (4 + snap * 50), 14 + n * 3, -14) : loose.lerp(h, grab);
        const mid = far.clone().lerp(end, .55).add(V(0, (1 - ramp(t, 4.2, 6.4)) * -5 + w * .7, w)), tail = end.clone().add(V(-s * .3, -1.6 - n * .25, .3 + w * .2));
        c.visible = snap < .8; c.set([far, mid, end, tail]); });
      aura.position.set(0, 11, -8.5); aura.intensity = t < HIT ? 260 * ramp(t, 4, 6.6) + 420 * ramp(t, 8.7, 11) : 0;
    },
    says: [[6.75, 8.6, fans[4], "bro is actually HIM"], [7.55, 8.6, fans[6], "im crying rn"], [9.2, 11.3, him, "it was always me."], [14.75, END, noob, "who was that"]],
    shot(t) {
      const text = t < HIT ? ["god of stories...", t < 3.2 ? .335 : .3, 66] : t > 13.55 ? ["god of larping 😭✌️", .3, 72] : null;
      if (t < 3.2) return { text, cam: k(t, [[0, [0, 4.4, 16.5]], [3.2, [0, 5.4, 10.5]]]), look: k(t, [[0, [0, 6, -4]], [3.2, [0, 8.2, -8]]]), fov: 56 };
      if (t < 6.5) return { text, cam: k(t, [[3.2, [0, 8.4, 1.6]], [6.5, [0, 8.8, -1.6]]]), look: [0, 9.3, -11], fov: 50, shake: .05 * ramp(t, 4.6, 6.4) };
      if (t < 8.6) return { text: null, cam: k(t, [[6.5, [1.2, 3.3, 1.5]], [8.6, [.6, 3.5, 3]]]), look: [0, 4.4, 11], fov: 50 };
      if (t < HIT) return { text, cam: k(t, [[8.6, [-3.5, 7, 2.6]], [HIT, [1.8, 6.6, -1.2]]]), look: k(t, [[8.6, [0, 9.8, -11]], [HIT, [.7, 9.4, -11]]]), fov: 52, shake: .07, bars: ramp(t, 10.9, HIT) };
      if (t < FLASH) return { cam: k(t, [[HIT, [2.4, 8.2, -4]], [FLASH, [3.4, 8.4, -4.6]]]), look: [.2, 9.4, -10.6], fov: 48, bars: 1, shake: .1, flash: ramp(t, FLASH - .12, FLASH) };
      const b = him.body ? him.body.torso.position : { x: 0, y: 1, z: 5 };
      return { text, cam: [6.5, 4.2, 15.5], look: k(t, [[FLASH, [0, 4.4, -3]], [13.4, [b.x * .5, 2.9, 3]], [END, [b.x * .5, 2.9, 3]]]), fov: 52, flash: 1 - ramp(t, FLASH, FLASH + .22) };
    },
    sounds: [["epic", 0, HIT], ["whoosh", HIT - .3], ["bonk", HIT], ["thud", FLASH + .3], ["thud", FLASH + .62], ["thud", FLASH + .95], ["pop", 6.75], ["pop", 7.55], ["pop", 9.2], ["pop", 14.75], ["steps", 10.6, HIT - .1]],
  };
}
