/**
 * First-person fan view, modelled in real 3D and ray-cast straight into the
 * 384x216 low-res buffer. Every surface resolves to a palette colour (no AA,
 * no alpha) and silhouettes get a 1px ink outline, so it reads as pixel art.
 *
 * Fan frame: Y up, hub at origin, blade tops at y = 0. Five blades, each
 * pitched 14 degrees around its own long axis. The camera rides the player's
 * blade (blade 0, pointing +Z) and looks in toward the hub, so the fan holds
 * still on screen and the room turns around it.
 */
import { PAL } from "./palette.js";

const W = 384;
const H = 216;

function hexU32(h) {
  const n = parseInt(h.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | ((n >> 16) & 255)) >>> 0;
}
const P = {};
for (const k of Object.keys(PAL)) if (PAL[k]) P[k] = hexU32(PAL[k]);

function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

// ---- camera -------------------------------------------------------------
export const EYE_H = 0.4; // feet above the blade top
const PITCH = (24 * Math.PI) / 180; // looking slightly down toward the hub
const FOCAL = H / 2 / Math.tan((36 * Math.PI) / 180);
const CS = Math.cos(PITCH);
const SN = Math.sin(PITCH);
// basis: right = +X, forward = (0,-sn,-cs), up = (0,cs,-sn)
export function eyeRadius(gripPos) {
  return 1.75 + gripPos * 1.6;
}

// ---- room (world frame, fan axis at x = z = 0) ----------------------------
const FLOOR = -7.6;
const CEIL = 1.45;
const RX = 8.5;
const RZ = 7.5;

// ---- fan geometry ---------------------------------------------------------
export const BLADES = 5;
const BLADE_S0 = 0.5;
const BLADE_S1 = 2.2;
const BLADE_W = 0.42;
const BLADE_T = 0.05;
export const BLADE_PITCH = (14 * Math.PI) / 180;

function obb(c, a1, a2, a3, e, id, shade) {
  return { kind: 0, c, a: [a1, a2, a3], e, id, shade };
}
function cyl(y0, y1, r, id, shade) {
  return { kind: 1, y0, y1, r, id, shade };
}
function cap(pa, pb, r, id, shade) {
  return { kind: 2, pa, pb, r, id, shade };
}

// ---- hands ------------------------------------------------------------------
// Built in blade-0 coordinates: s along the blade from the hub, t across
// (+t is the raised, leading edge), n off the top face. Fingers 0..3 run
// index -> pinky; index sits farthest from your eye.
const LIGHT = (() => {
  const v = [-0.45, 0.8, 0.4];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();
function bladeToFan(s, t, n) {
  const ca = Math.cos(BLADE_PITCH), sa = Math.sin(BLADE_PITCH);
  return [t * ca - n * sa, t * sa + n * ca, s];
}
function skinShader(look, nailOn, ramp) {
  const sk = ramp || look.skin;
  return (nrm, h) => {
    const l = nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2];
    if (nailOn && h > 0.72 && nrm[1] > 0.55) return l > 0.75 ? look.nailHi : look.nail;
    if (l > 0.78) return sk[2];
    if (l > 0.22) return sk[1];
    return sk[0];
  };
}
function sleeveShader(look) {
  return (nrm, h) => {
    const l = nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2];
    if (h < 0.06) return look.sleeve[0]; // cuff seam
    if (h < 0.1) return look.sleeve[2]; // cuff edge catching light
    // two creases where the sleeve bunches
    if ((Math.abs(h - 0.3) < 0.012 || Math.abs(h - 0.52) < 0.014) && l > 0.2 && l < 0.8) return look.sleeve[0];
    if (l > 0.7) return look.sleeve[2];
    if (l > 0.15) return look.sleeve[1];
    return look.sleeve[0];
  };
}
// gloved wrist: glove cuff at the hand end, bare arm after it
function sleeveShaderCuff(look) {
  const glove = skinShader(look, false);
  const arm = skinShader(look, false, look.arm);
  return (nrm, h) => (h < 0.45 ? glove(nrm, h) : arm(nrm, h));
}
export const HAND_ID0 = 60;
function buildHands(rEye, mask, look) {
  const prims = [];
  for (const side of [-1, 1]) {
    const base = HAND_ID0 + (side < 0 ? 0 : 10);
    const edge = side * (BLADE_W / 2);
    const P3 = (d, t, n) => bladeToFan(rEye - d, t, n);
    const tIn = (x) => edge - side * x; // x = distance inward from the edge
    const tOut = (x) => edge + side * x;
    const wrist = P3(0.7, tIn(0.13), 0.075);
    const skin = skinShader(look, false);
    const arm = skinShader(look, false, look.arm);
    const fingerSh = skinShader(look, true);
    const knuck = [];
    for (let k = 0; k < 4; k++) {
      const d = 1.06 - k * 0.07;
      const r = k === 3 ? 0.024 : 0.029;
      const K = P3(d, tIn(0.085), 0.062);
      knuck.push(K);
      const held = !!(mask & (1 << ((side < 0 ? 0 : 4) + k)));
      if (held) {
        const M = P3(d - 0.005, tOut(0.01), 0.032);
        const T = P3(d - 0.01, tOut(0.028), -0.05);
        prims.push(cap(K, M, r, base + 3 + k, skin));
        prims.push(cap(M, T, r * 0.92, base + 3 + k, fingerSh));
      } else {
        // let go: finger lifts off and straightens out past the edge
        const M = P3(d - 0.01, tOut(0.05), 0.12);
        const T = P3(d - 0.02, tOut(0.11), 0.15);
        prims.push(cap(K, M, r, base + 3 + k, skin));
        prims.push(cap(M, T, r * 0.92, base + 3 + k, fingerSh));
      }
    }
    // back of the hand: a fan of fat capsules from each knuckle to the wrist
    for (const K of knuck) prims.push(cap(K, wrist, 0.048, base, skin));
    // thumb tucked on top, pointing in along the blade
    const tb = P3(0.75, tIn(0.16), 0.06);
    const tt = P3(0.9, tIn(0.18), 0.045);
    prims.push(cap(tb, tt, 0.026, base + 1, fingerSh));
    // forearm back toward your shoulder (below and behind the eye)
    const elbow = P3(-0.1, tOut(0.62), -0.2);
    const fore = P3(0.58, tIn(0.08), 0.07);
    prims.push(cap(wrist, fore, 0.042, base + 2, look.gloved ? sleeveShaderCuff(look) : arm));
    prims.push(cap(fore, elbow, 0.05, base + 2, look.longSleeve ? sleeveShader(look) : arm));
  }
  return prims;
}


// ---- other players (online) -------------------------------------------------
// Each rider lies along their own blade like you do: hands on the blade edges,
// head out near the tip, body hanging past it. Built in blade-i coordinates
// (s along, t across, n off the top face) and rotated into the fan frame.
export const RIDER_ID0 = 100; // 100 + 14 * (blade - 1) + part
// Riders sit a little further in than your own eye so the neighbours on the
// side blades stay inside the frame instead of hanging off the screen edge.
const RIDER_IN = 0.6;
function bladeToFanI(i, s, t, n) {
  const p = bladeToFan(s, t, n);
  const phi = (i * 2 * Math.PI) / BLADES;
  const c = Math.cos(phi), sn = Math.sin(phi);
  return [p[0] * c + p[2] * sn, p[1], -p[0] * sn + p[2] * c];
}
function rampShader(r) {
  return (nrm) => {
    const l = nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2];
    if (l > 0.74) return r[2];
    if (l > 0.18) return r[1];
    return r[0];
  };
}
// split capsule: one ramp near pa (u < cut), another past it
function splitShader(a, b, cut) {
  const sa = rampShader(a), sb = rampShader(b);
  return (nrm, u) => (u < cut ? sa(nrm) : sb(nrm));
}
function headShader(look, i) {
  const phi = (i * 2 * Math.PI) / BLADES;
  const d = [Math.sin(phi), 0, Math.cos(phi)];
  const td = [Math.cos(phi), 0, -Math.sin(phi)];
  const skin = rampShader(look.skin);
  return (nrm) => {
    const ns = nrm[0] * d[0] + nrm[2] * d[2];
    const nt = nrm[0] * td[0] + nrm[2] * td[2];
    // face looks in toward the hub: two ink eyes and a mouth line
    if (ns < -0.7) {
      const at = Math.abs(nt);
      if (at > 0.2 && at < 0.42 && nrm[1] > 0.08 && nrm[1] < 0.34) return P["1"];
      if (at < 0.18 && nrm[1] < -0.12 && nrm[1] > -0.26) return look.skin[0];
    }
    return skin(nrm);
  };
}

/** Compact u32 look for a rider, from palette hex ramps (dark, mid, light). */
export function makeRiderLook(o) {
  const u3 = (r) => (r ? r.map(hexU32) : null);
  return {
    key: JSON.stringify(o),
    skin: u3(o.skin),
    hair: u3(o.hair),
    hairStyle: o.hairStyle || "none",
    top: u3(o.top),
    longSleeve: !!o.longSleeve,
    bottom: u3(o.bottom),
    shortLegs: !!o.shortLegs,
    shoes: u3(o.shoes),
    gloves: u3(o.gloves),
    hat: u3(o.hat),
    hatKind: o.hatKind || "none",
    body: o.body || "round",
  };
}

/** Where a rider's head sits in the fan frame (for name tags). */
export function riderHeadPoint(i, gripPos, fall) {
  const f = fall || 0;
  const s0 = eyeRadius(gripPos) - RIDER_IN + f * 2.6;
  return bladeToFanI(i, s0 + 0.02, 0, 0.5 - 3.4 * f * f);
}

function buildRider(i, r) {
  const L = r.look;
  const prims = [];
  const f = r.fall || 0;
  const base = RIDER_ID0 + 14 * (i - 1);
  const s0 = eyeRadius(r.gripPos) - RIDER_IN + f * 2.6;
  const drop = -3.4 * f * f;
  const P3 = (s, t, n) => bladeToFanI(i, s0 + s, t, n + drop);
  const torsoR = L.body === "wide" ? 0.17 : L.body === "tall" ? 0.125 : 0.15;
  const legLen = L.body === "tall" ? 0.78 : 0.66;
  const skin = rampShader(L.skin);
  const kick = r.kick || 0;

  // head + hair
  const H = P3(0.02, 0, 0.24);
  const H2 = P3(0.021, 0, 0.241);
  prims.push(cap(H, H2, 0.12, base, headShader(L, i)));
  if (L.hair && L.hairStyle !== "none") {
    const hs = rampShader(L.hair);
    const big = L.hairStyle === "curls" ? 0.14 : 0.128;
    prims.push(cap(P3(0.06, 0, 0.27), P3(0.1, 0, 0.26), big, base + 1, hs));
    if (L.hairStyle === "pony") prims.push(cap(P3(0.14, 0, 0.27), P3(0.34, 0, 0.16 + kick * 0.04), 0.04, base + 2, hs));
    if (L.hairStyle === "spikes") {
      for (const tt of [-0.06, 0, 0.06]) prims.push(cap(P3(0.04, tt, 0.36), P3(0.1, tt * 1.4, 0.43), 0.03, base + 2, hs));
    }
    if (L.hairStyle === "bob") prims.push(cap(P3(0.04, -0.1, 0.2), P3(0.04, 0.1, 0.2), 0.07, base + 2, hs));
  }
  if (L.hat && L.hatKind === "backwards-cap") {
    const hc = rampShader(L.hat);
    prims.push(cap(P3(0.04, 0, 0.3), P3(0.08, 0, 0.3), 0.115, base + 3, hc));
    prims.push(cap(P3(0.12, 0, 0.3), P3(0.24, 0, 0.29), 0.05, base + 3, hc));
  } else if (L.hat && L.hatKind === "scrunchie") {
    prims.push(cap(P3(0.14, -0.04, 0.28), P3(0.14, 0.04, 0.28), 0.04, base + 3, rampShader(L.hat)));
  }

  // torso, hanging off past the tip
  const sh = P3(0.2, 0, 0.13);
  const hip = P3(0.72, 0, -0.04);
  prims.push(cap(sh, hip, torsoR, base + 4, rampShader(L.top)));

  // legs flung outward, kicking a little when slipping
  for (const side of [-1, 1]) {
    const k = side * kick;
    const a = P3(0.8, side * 0.08, -0.06);
    const b = P3(0.8 + legLen, side * 0.12, -0.3 + k * 0.08);
    const legSh = L.shortLegs ? splitShader(L.bottom, L.skin, 0.42) : rampShader(L.bottom);
    prims.push(cap(a, b, 0.066, base + 5 + (side > 0 ? 1 : 0), legSh));
    prims.push(cap(b, P3(0.86 + legLen, side * 0.13, -0.24 + k * 0.08), 0.062, base + 7, rampShader(L.shoes)));
  }

  // arms reach in to the blade edges; a hand with no fingers on lifts off
  for (const side of [-1, 1]) {
    const nHeld = side < 0 ? r.leftHeld : r.rightHeld;
    const lift = f > 0 ? 0.35 : nHeld === 0 ? 0.16 : nHeld < 2 ? 0.06 : 0;
    const out = f > 0 ? 0.2 : nHeld === 0 ? 0.08 : 0;
    const gripS = -0.8 + (f > 0 ? 0.45 : 0);
    const shoulder = P3(0.2, side * (torsoR + 0.03), 0.15);
    const elbow = P3(-0.32, side * (BLADE_W / 2 + 0.06 + out), 0.16 + lift * 0.6);
    const hand = P3(gripS, side * (BLADE_W / 2 - 0.02 + out), 0.05 + lift);
    const sleeveCut = L.longSleeve ? 0.92 : 0.28;
    prims.push(cap(shoulder, elbow, 0.064, base + 8 + (side > 0 ? 1 : 0), splitShader(L.top, L.skin, sleeveCut)));
    prims.push(cap(elbow, hand, 0.056, base + 8 + (side > 0 ? 1 : 0), L.longSleeve ? splitShader(L.top, L.skin, 0.75) : skin));
    const fist = P3(gripS - 0.07, side * (BLADE_W / 2 + 0.01 + out), 0.02 + lift);
    prims.push(cap(hand, fist, 0.064, base + 10 + (side > 0 ? 1 : 0), L.gloves ? rampShader(L.gloves) : skin));
  }
  return prims;
}

function buildRiders(riders) {
  const out = [];
  for (const r of riders || []) {
    if (!r || !r.look || r.blade < 1 || r.blade >= BLADES) continue;
    if (r.fall != null && r.fall > 1.6) continue;
    for (const p of buildRider(r.blade, r)) out.push(p);
  }
  return out;
}
function ridersKey(riders) {
  if (!riders || !riders.length) return "";
  return riders
    .map((r) => [r.blade, r.gripPos.toFixed(2), r.leftHeld, r.rightHeld, r.fall == null ? "-" : r.fall.toFixed(2), r.kick || 0, r.look.key].join(","))
    .join(";");
}

const ID = {
  ceil: 1, wallN: 2, wallS: 3, wallE: 4, wallW: 5, floor: 6,
  box0: 10, // room boxes 10..39
  blade0: 40, // 40..44
  iron0: 46, // 46..50
  motor: 52, collar: 53, rod: 54, canopy: 55, switchc: 56, bowl: 57,
};

// ---- shaders: (lx, ly, lz, face) -> u32 ------------------------------------
// blade local: x = along blade from hub (s), y = across (t), z = thickness (n)
function bladeShade(i) {
  const seed = i * 97 + 13;
  return (s, t, n, face) => {
    if (face === 2) {
      // top face: dark walnut, grain runs along the blade
      // grain lines: thin, slightly wavy, a few broken off
      const g = (t + BLADE_W / 2) / 0.052 + 0.35 * Math.sin(s * 2.3 + i * 1.7) + 0.2 * Math.sin(s * 7.1 + i);
      const row = Math.floor(g);
      const fr = g - row;
      const hr = hash(row, seed) % 4;
      const brk = hash(row, Math.floor(s * 3) + seed) % 5;
      if (t > BLADE_W / 2 - 0.03) return P["4"]; // lifted (leading) lip catches light
      if (t < -BLADE_W / 2 + 0.022) return P["2"];
      if (s > BLADE_S1 - 0.05) return P["2"];
      if (s < BLADE_S0 + 0.03) return P["2"];
      if (fr < 0.16 && hr !== 3 && brk !== 0) return P["2"];
      if (fr > 0.5 && fr < 0.6 && hr === 1) return P["4"];
      // knot near mid-blade
      const ks = s - (1.35 + (i & 1) * 0.2);
      const kt = t + 0.06;
      if (ks * ks * 4 + kt * kt * 40 < 0.012) return P["2"];
      return P["3"];
    }
    if (face === -2) return P["1"]; // underside
    if (face === 1) return P["4"]; // edge (leading)
    if (face === -1) return P["2"]; // edge (trailing)
    return P["2"]; // tip / root end grain
  };
}

function ironShade(s, t, n, face) {
  if (face === 2) {
    // brass blade iron with two screws
    const sc1 = (s - 0.78) ** 2 + t * t;
    const sc2 = (s - 0.62) ** 2 + t * t;
    if (sc1 < 0.00018 || sc2 < 0.00018) return P["1"];
    if (t > 0.022) return P["J"];
    if (t < -0.028) return P["H"];
    return P["I"];
  }
  if (face === 1) return P["I"];
  if (face === -1) return P["H"];
  return P["H"];
}

function brassCyl(light, mid, dark, ringEvery) {
  return (nx, y, face) => {
    if (face === 2) return P[mid];
    if (face === -2) return P[dark];
    if (ringEvery && Math.abs(((y * 100) | 0) % ringEvery) === 0) return P[dark];
    if (nx > 0.62) return P[light];
    if (nx > 0.42) return P["9"];
    if (nx > -0.45) return P[mid];
    return P[dark];
  };
}

function motorShade(nx, y, face) {
  if (face === 2) return nx > 0.3 ? P["J"] : P["I"];
  if (face === -2) return P["H"];
  if (y < -0.04 && y > -0.07) return P["H"]; // band where the irons bolt on
  if (y > 0.015 && y < 0.03) return P["H"]; // trim line
  if (nx > 0.66) return P["J"];
  if (nx > 0.5) return P["9"];
  if (nx > -0.5) return P["I"];
  return P["H"];
}

function buildFan() {
  const prims = [];
  for (let i = 0; i < BLADES; i++) {
    const phi = (i * 2 * Math.PI) / BLADES;
    const d = [Math.sin(phi), 0, Math.cos(phi)];
    const t = [Math.cos(phi), 0, -Math.sin(phi)];
    const ca = Math.cos(BLADE_PITCH);
    const sa = Math.sin(BLADE_PITCH);
    // pitch: rotate around the blade's own long axis
    const tp = [t[0] * ca, sa, t[2] * ca];
    const np = [-t[0] * sa, ca, -t[2] * sa];
    const sm = (BLADE_S0 + BLADE_S1) / 2;
    const c = [d[0] * sm - np[0] * BLADE_T / 2, -np[1] * BLADE_T / 2, d[2] * sm - np[2] * BLADE_T / 2];
    prims.push(obb(c, d, tp, np, [(BLADE_S1 - BLADE_S0) / 2, BLADE_W / 2, BLADE_T / 2], ID.blade0 + i, bladeShade(i)));
    // brass iron screwed to the top of the blade, running into the motor
    const is0 = 0.22;
    const is1 = 0.86;
    const im = (is0 + is1) / 2;
    const ic = [d[0] * im + np[0] * 0.014, np[1] * 0.014, d[2] * im + np[2] * 0.014];
    prims.push(obb(ic, d, tp, np, [(is1 - is0) / 2, 0.05, 0.014], ID.iron0 + i, ironShade));
  }
  prims.push(cyl(-0.3, 0.05, 0.35, ID.motor, motorShade));
  prims.push(cyl(0.05, 0.1, 0.22, ID.collar, brassCyl("J", "I", "H", 0)));
  prims.push(cyl(0.1, 0.22, 0.09, ID.collar, brassCyl("J", "I", "H", 0)));
  prims.push(cyl(0.22, 1.28, 0.045, ID.rod, brassCyl("J", "I", "H", 0)));
  prims.push(cyl(1.28, CEIL, 0.26, ID.canopy, brassCyl("J", "I", "H", 0)));
  prims.push(cyl(-0.46, -0.3, 0.24, ID.switchc, brassCyl("J", "I", "H", 0)));
  prims.push(cyl(-0.62, -0.46, 0.2, ID.bowl, brassCyl("9", "8", "7", 0)));
  return prims;
}

// ---- room boxes (world AABBs) ----------------------------------------------
function box(x0, x1, y0, y1, z0, z1, shade) {
  return { b: [x0, y0, z0, x1, y1, z1], shade };
}
const F = FLOOR;
function solid(top, sx, sz, bottom) {
  return (face) => (face === 2 ? P[top] : face === -2 ? P[bottom || sx] : Math.abs(face) === 1 ? P[sx] : P[sz]);
}
function couchShade(face, u, v) {
  if (face === 2) return ((Math.floor(u * 3) + Math.floor(v * 3)) & 1) ? P["N"] : P["O"];
  return Math.abs(face) === 1 ? P["N"] : P["2"];
}
const ROOM_BOXES = [
  // couch against the south wall
  box(-3.6, 3.6, F, F + 1.5, 4.4, RZ, couchShade),
  box(-3.6, 3.6, F, F + 3.0, 6.6, RZ, couchShade),
  box(-3.6, -3.0, F, F + 2.2, 4.4, RZ, couchShade),
  box(3.0, 3.6, F, F + 2.2, 4.4, RZ, couchShade),
  // coffee table
  box(-1.7, 1.7, F + 1.25, F + 1.5, 0.9, 2.7, solid("5", "3", "3", "2")),
  box(-1.6, -1.4, F, F + 1.25, 1.0, 1.2, solid("2", "2", "2")),
  box(1.4, 1.6, F, F + 1.25, 1.0, 1.2, solid("2", "2", "2")),
  box(-1.6, -1.4, F, F + 1.25, 2.4, 2.6, solid("2", "2", "2")),
  box(1.4, 1.6, F, F + 1.25, 2.4, 2.6, solid("2", "2", "2")),
  // TV stand + CRT on the east wall
  box(6.6, RX, F, F + 2.2, -2.0, 2.0, (face, u, v) => {
    if (face === -1) return v < F + 0.25 || v > F + 2.0 || Math.abs(u) < 0.06 ? P["2"] : P["4"];
    return face === 2 ? P["5"] : P["3"];
  }),
  box(6.8, RX - 0.2, F + 2.2, F + 4.3, -1.3, 1.3, (face, u, v) => {
    if (face === -1) {
      if (Math.abs(u) < 1.0 && v > F + 2.45 && v < F + 4.05) {
        if (u > 0.45 && v > F + 3.55) return P["M"];
        return P["K"];
      }
      return P["2"];
    }
    return face === 2 ? P["3"] : P["1"];
  }),
  // bookshelf on the west wall
  box(-RX, -7.5, F, F + 6.2, -3.2, 0.2, (face, u, v) => {
    if (face === 1) {
      const sh = (v - F) / 1.2;
      if (sh - Math.floor(sh) < 0.1 || u < -3.05 || u > 0.05) return P["2"];
      const bk = hash(Math.floor((u + 4) / 0.22), Math.floor(sh)) % 7;
      return P[["N", "K", "R", "6", "P", "L", "1"][bk]];
    }
    return face === 2 ? P["4"] : P["3"];
  }),
  // end table + lamp by the couch
  box(4.0, 5.3, F, F + 2.0, 5.5, 6.9, solid("5", "3", "2")),
  box(4.55, 4.75, F + 2.0, F + 3.3, 6.1, 6.3, solid("H", "I", "H")),
  box(4.1, 5.2, F + 3.3, F + 4.5, 5.65, 6.75, solid("8", "6", "7", "9")),
];

// ---- wall / floor / ceiling textures ---------------------------------------
function ceilTex(x, z) {
  const xi = Math.floor(x / 0.09);
  const zi = Math.floor(z / 0.09);
  const h = hash(xi, zi) & 15;
  if (h === 0) return P["7"];
  if (h < 3) return P["9"];
  return P["8"];
}

function floorTex(x, z) {
  // rug
  if (x > -4.2 && x < 4.2 && z > -2.8 && z < 4.2) {
    const bx = Math.min(x + 4.2, 4.2 - x);
    const bz = Math.min(z + 2.8, 4.2 - z);
    const b = Math.min(bx, bz);
    if (b < 0.14) return P["2"];
    if (b < 0.45) return ((Math.floor(x * 4) + Math.floor(z * 4)) & 1) ? P["R"] : P["8"];
    if (b < 0.6) return P["K"];
    const dx = Math.abs(x);
    const dz = Math.abs(z - 0.7);
    const dm = dx / 3.2 + dz / 2.9;
    if (dm < 0.42 && dm > 0.33) return P["R"];
    if (dm < 0.2) return P["M"];
    return P["L"];
  }
  // sun patch from the north windows
  const sx = x + (z + RZ) * 0.35;
  if (z < -3.2 && ((sx > -5.6 && sx < -2.2) || (sx > 1.4 && sx < 4.8))) {
    return (hash(Math.floor(x / 0.16), Math.floor(z / 0.16)) & 7) === 0 ? P["A"] : P["7"];
  }
  const h = hash(Math.floor(x / 0.16), Math.floor(z / 0.16)) & 15;
  if (h === 0) return P["C"];
  if (h < 4) return P["B"];
  return P["A"];
}

// u = horizontal position along wall, y = world height
function wallTex(wall, u, y) {
  const fy = y - F;
  if (fy < 0.35) return fy > 0.3 ? P["6"] : P["4"]; // baseboard
  const top = CEIL - F;
  if (fy > top - 0.2) return fy < top - 0.15 ? P["7"] : P["9"]; // crown
  if (fy > top - 0.75) {
    // 90s wallpaper border
    const k = Math.floor((u + 40) / 0.28);
    const r = fy - (top - 0.75);
    if (r < 0.05 || r > 0.5) return P["K"];
    return ((k + Math.floor(r / 0.15)) & 1) ? P["R"] : P["M"];
  }
  if (wall === ID.wallN) {
    // two windows
    for (const wx of [-3.9, 3.1]) {
      const du = u - wx;
      if (Math.abs(du) < 1.85 && fy > 2.6 && fy < 6.9) {
        if (fy > 6.35) return Math.abs(du) < 1.8 ? ((Math.floor((du + 2) / 0.3) & 1) ? P["R"] : P["N"]) : P["2"]; // valance
        if (Math.abs(du) > 1.7 || fy < 2.75) return P["9"];
        if (Math.abs(du) < 0.06 || Math.abs(fy - 4.6) < 0.06) return P["9"];
        if (fy < 3.6) return (Math.floor((du + 2) / 0.5) & 1) ? P["L"] : P["K"]; // trees outside
        if (du > 0.3 && du < 0.9 && fy > 5.2 && fy < 5.6) return P["9"]; // cloud
        return fy > 5.3 ? P["Q"] : P["P"];
      }
    }
  }
  if (wall === ID.wallW) {
    // door
    if (u > 3.0 && u < 6.0 && fy < 6.9) {
      if (u < 3.15 || u > 5.85 || fy > 6.75) return P["7"];
      if (Math.abs(u - 5.4) < 0.1 && Math.abs(fy - 3.2) < 0.1) return P["J"];
      const pu = (u - 3.15) % 1.35;
      const pv = fy % 2.2;
      if (pu < 0.12 || pv < 0.12) return P["4"];
      return P["5"];
    }
  }
  if (wall === ID.wallS) {
    // picture over the couch
    if (Math.abs(u) < 1.6 && fy > 4.1 && fy < 6.1) {
      if (Math.abs(u) > 1.45 || fy < 4.25 || fy > 5.95) return P["3"];
      if (fy < 4.9) return P["L"];
      if (Math.hypot(u - 0.6, fy - 5.4) < 0.3) return P["J"];
      return P["Q"];
    }
  }
  if (wall === ID.wallE) {
    if (u > 3.6 && u < 5.0 && fy > 4.6 && fy < 6.2) {
      if (u < 3.72 || u > 4.88 || fy < 4.72 || fy > 6.08) return P["2"];
      return fy < 5.3 ? P["O"] : P["8"];
    }
  }
  // wallpaper: faint vertical pinstripes
  const st = (u + 40) % 0.6;
  if (st < 0.05) return P["7"];
  return P["8"];
}

const WALL_ID = (n) => n;

/** Turn palette hex colours into the u32 look the hand shaders use. */
export function makeLook({ skin, arm, sleeve, longSleeve, nail }) {
  const u = (h) => hexU32(h);
  const armRamp = arm || skin;
  return {
    key: [...skin, ...armRamp, ...sleeve, longSleeve ? 1 : 0, nail || ""].join(","),
    skin: skin.map(u),
    arm: armRamp.map(u),
    gloved: !!arm && arm.join() !== skin.join(),
    sleeve: sleeve.map(u),
    longSleeve: !!longSleeve,
    nail: u(nail || PAL["7"]),
    nailHi: u(PAL["9"]),
  };
}

// ---- renderer ---------------------------------------------------------------
export function createFpv() {
  const img = new ImageData(W, H);
  const px = new Uint32Array(img.data.buffer);
  const ids = new Uint8Array(W * H);
  const depth = new Float32Array(W * H);
  const fan = buildFan();

  // cached fan layer (fan frame is static relative to the camera)
  const fanCol = new Uint32Array(W * H);
  const fanId = new Uint8Array(W * H);
  const fanDepth = new Float32Array(W * H);
  let fanKey = "";

  function rayDir(sx, sy) {
    const a = (sx + 0.5 - W / 2) / FOCAL;
    const b = (sy + 0.5 - H / 2) / FOCAL;
    // f + a*r - b*u
    const dx = a, dy = -SN - b * CS, dz = -CS + b * SN;
    const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
    return [dx * l, dy * l, dz * l];
  }

  function project(p, cam) {
    const vx = p[0] - cam[0];
    const vy = p[1] - cam[1];
    const vz = p[2] - cam[2];
    const z = -SN * vy - CS * vz;
    if (z < 0.02) return null;
    const x = vx;
    const y = CS * vy - SN * vz;
    return [W / 2 + (x / z) * FOCAL, H / 2 - (y / z) * FOCAL];
  }

  function screenRect(corners, cam) {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (const c of corners) {
      const s = project(c, cam);
      if (!s) return [0, 0, W - 1, H - 1];
      x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]);
      y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]);
    }
    return [Math.max(0, Math.floor(x0) - 1), Math.max(0, Math.floor(y0) - 1), Math.min(W - 1, Math.ceil(x1) + 1), Math.min(H - 1, Math.ceil(y1) + 1)];
  }

  function primCorners(p) {
    const out = [];
    if (p.kind === 0) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        out.push([0, 1, 2].map((k) => p.c[k] + p.a[0][k] * p.e[0] * sx + p.a[1][k] * p.e[1] * sy + p.a[2][k] * p.e[2] * sz));
      }
    } else if (p.kind === 1) {
      for (const y of [p.y0, p.y1]) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push([x * p.r, y, z * p.r]);
    } else {
      for (const q of [p.pa, p.pb]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        out.push([q[0] + sx * p.r, q[1] + sy * p.r, q[2] + sz * p.r]);
      }
    }
    return out;
  }

  // returns [t, color] or null
  function hitPrim(p, o, d) {
    if (p.kind === 0) {
      const rx = o[0] - p.c[0], ry = o[1] - p.c[1], rz = o[2] - p.c[2];
      let tn = -1e9, tf = 1e9, axis = 0, sign = 0;
      for (let k = 0; k < 3; k++) {
        const a = p.a[k];
        const ok = rx * a[0] + ry * a[1] + rz * a[2];
        const dk = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
        const e = p.e[k];
        if (Math.abs(dk) < 1e-9) {
          if (ok < -e || ok > e) return null;
          continue;
        }
        let t0 = (-e - ok) / dk;
        let t1 = (e - ok) / dk;
        let s = -1;
        if (t0 > t1) { const tt = t0; t0 = t1; t1 = tt; s = 1; }
        if (t0 > tn) { tn = t0; axis = k; sign = s; }
        if (t1 < tf) tf = t1;
        if (tn > tf) return null;
      }
      if (tn < 0.01) return null;
      const hx = rx + d[0] * tn, hy = ry + d[1] * tn, hz = rz + d[2] * tn;
      const l0 = hx * p.a[0][0] + hy * p.a[0][1] + hz * p.a[0][2];
      const l1 = hx * p.a[1][0] + hy * p.a[1][1] + hz * p.a[1][2];
      const l2 = hx * p.a[2][0] + hy * p.a[2][1] + hz * p.a[2][2];
      // face code: +-1 = axis1 (across), +-2 = axis2 (thickness), +-3 = axis0 (length)
      const face = axis === 1 ? sign : axis === 2 ? 2 * sign : 3 * sign;
      // local s measured from hub: center offset along axis0
      const cs = p.c[0] * p.a[0][0] + p.c[2] * p.a[0][2];
      return [tn, p.shade(l0 + cs, l1, l2, face)];
    }
    if (p.kind === 2) {
      const pa = p.pa, pb = p.pb;
      const bx = pb[0] - pa[0], by = pb[1] - pa[1], bz = pb[2] - pa[2];
      const ox = o[0] - pa[0], oy = o[1] - pa[1], oz = o[2] - pa[2];
      const baba = bx * bx + by * by + bz * bz;
      const bard = bx * d[0] + by * d[1] + bz * d[2];
      const baoa = bx * ox + by * oy + bz * oz;
      const rdoa = d[0] * ox + d[1] * oy + d[2] * oz;
      const oaoa = ox * ox + oy * oy + oz * oz;
      const a = baba - bard * bard;
      let b = baba * rdoa - baoa * bard;
      let c = baba * oaoa - baoa * baoa - p.r * p.r * baba;
      let h = b * b - a * c;
      if (h < 0) return null;
      let t = (-b - Math.sqrt(h)) / a;
      const yy = baoa + t * bard;
      if (!(yy > 0 && yy < baba)) {
        const ocx = yy <= 0 ? ox : o[0] - pb[0];
        const ocy = yy <= 0 ? oy : o[1] - pb[1];
        const ocz = yy <= 0 ? oz : o[2] - pb[2];
        b = d[0] * ocx + d[1] * ocy + d[2] * ocz;
        c = ocx * ocx + ocy * ocy + ocz * ocz - p.r * p.r;
        h = b * b - c;
        if (h <= 0) return null;
        t = -b - Math.sqrt(h);
      }
      if (t < 0.01) return null;
      const hx = o[0] + d[0] * t - pa[0], hy = o[1] + d[1] * t - pa[1], hz = o[2] + d[2] * t - pa[2];
      const u = Math.max(0, Math.min(1, (hx * bx + hy * by + hz * bz) / baba));
      const nx = (hx - bx * u) / p.r, ny = (hy - by * u) / p.r, nz = (hz - bz * u) / p.r;
      return [t, p.shade([nx, ny, nz], u)];
    }
    // vertical cylinder at origin
    const A = d[0] * d[0] + d[2] * d[2];
    let best = 1e9, face = 0, hx = 0, hy = 0;
    if (A > 1e-9) {
      const B = 2 * (o[0] * d[0] + o[2] * d[2]);
      const Cc = o[0] * o[0] + o[2] * o[2] - p.r * p.r;
      const disc = B * B - 4 * A * Cc;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        const t = (-B - sq) / (2 * A);
        if (t > 0.01) {
          const y = o[1] + d[1] * t;
          if (y >= p.y0 && y <= p.y1) { best = t; face = 0; hx = (o[0] + d[0] * t) / p.r; hy = y; }
        }
      }
    }
    if (Math.abs(d[1]) > 1e-9) {
      for (const [yy, f] of [[p.y1, 2], [p.y0, -2]]) {
        const t = (yy - o[1]) / d[1];
        if (t > 0.01 && t < best) {
          const x = o[0] + d[0] * t, z = o[2] + d[2] * t;
          if (x * x + z * z <= p.r * p.r) { best = t; face = f; hx = x / p.r; hy = yy; }
        }
      }
    }
    if (best >= 1e9) return null;
    return [best, p.shade(hx, hy, face)];
  }

  function renderFanLayer(cam, extra) {
    fanId.fill(0);
    for (const p of fan.concat(extra)) {
      const [x0, y0, x1, y1] = screenRect(primCorners(p), cam);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = rayDir(x, y);
          const h = hitPrim(p, cam, d);
          if (!h) continue;
          const i = y * W + x;
          if (fanId[i] && fanDepth[i] <= h[0]) continue;
          fanId[i] = p.id;
          fanDepth[i] = h[0];
          fanCol[i] = h[1];
        }
      }
    }
  }

  function boxHit(bx, o, d, tmax) {
    const b = bx.b;
    let tn = 0.01, tf = tmax, face = 0;
    for (let k = 0; k < 3; k++) {
      const dk = d[k];
      if (Math.abs(dk) < 1e-9) {
        if (o[k] < b[k] || o[k] > b[k + 3]) return null;
        continue;
      }
      let t0 = (b[k] - o[k]) / dk;
      let t1 = (b[k + 3] - o[k]) / dk;
      let f = -(k + 1);
      if (t0 > t1) { const tt = t0; t0 = t1; t1 = tt; f = k + 1; }
      if (t0 > tn) { tn = t0; face = f; }
      if (t1 < tf) tf = t1;
      if (tn > tf) return null;
    }
    if (face === 0) return null;
    return [tn, face];
  }

  /**
   * state: { angle, gripPos, omega, fall (seconds or null), sx, sy }
   */
  function render(ctx, state) {
    const { angle, gripPos, omega = 0, fall = null, sx = 0, sy = 0, fingerMask = 255, look = null, time = 0, riders = null } = state;
    const falling = fall !== null;
    const rEye = eyeRadius(gripPos);
    const cam = [0, EYE_H, rEye];
    const rk = ridersKey(riders);
    const key = rEye.toFixed(3) + "|" + fingerMask + "|" + (look ? look.key : "none") + "|" + rk;
    if (falling) {
      renderFanLayer([0, EYE_H - 3.2 * fall * fall, rEye], buildRiders(riders));
      fanKey = "";
    } else if (key !== fanKey) {
      const extra = look ? buildHands(rEye, fingerMask, look) : [];
      renderFanLayer(cam, rk ? extra.concat(buildRiders(riders)) : extra);
      fanKey = key;
    }
    // room camera (world frame)
    let ca = Math.cos(angle), sa = Math.sin(angle);
    const oy = falling ? EYE_H - 3.2 * fall * fall : EYE_H;
    const ow = [rEye * sa, oy, rEye * ca];
    // per-box screen rows (project world corners into fan frame)
    const camF = [0, oy, rEye];
    const rects = ROOM_BOXES.map((bx) => {
      const b = bx.b;
      const cs = [];
      for (const X of [b[0], b[3]]) for (const Y of [b[1], b[4]]) for (const Z of [b[2], b[5]]) {
        // world -> fan: rotate by -angle about Y
        cs.push([X * ca - Z * sa, Y, X * sa + Z * ca]);
      }
      return screenRect(cs, camF);
    });
    // high speed: dithered two-angle sampling = hard-pixel motion smear
    const smear = falling ? 0.5 : 0;
    const ca2 = Math.cos(angle - smear), sa2 = Math.sin(angle - smear);
    const ow2 = [rEye * sa2, oy, rEye * ca2];

    for (let y = 0; y < H; y++) {
      const ry = y - sy;
      for (let x = 0; x < W; x++) {
        const rx = x - sx;
        const i = y * W + x;
        if (rx >= 0 && rx < W && ry >= 0 && ry < H) {
          const fi = ry * W + rx;
          if (fanId[fi]) {
            px[i] = fanCol[fi];
            ids[i] = fanId[fi];
            depth[i] = fanDepth[fi];
            continue;
          }
        }
        const df = rayDir(rx, ry);
        const alt = smear > 0 && ((x + y) & 1) === 1 && ((x >> 1) + y) % 3 !== 0;
        const c = alt ? ca2 : ca, s = alt ? sa2 : sa;
        const o = alt ? ow2 : ow;
        // fan -> world: rotate by +angle about Y
        const d = [df[0] * c + df[2] * s, df[1], -df[0] * s + df[2] * c];
        let t = 1e9, id = 0, col = 0;
        const tx = d[0] > 0 ? (RX - o[0]) / d[0] : (-RX - o[0]) / d[0];
        const tz = d[2] > 0 ? (RZ - o[2]) / d[2] : (-RZ - o[2]) / d[2];
        const ty = d[1] > 0 ? (CEIL - o[1]) / d[1] : (FLOOR - o[1]) / d[1];
        if (ty < tx && ty < tz) {
          t = ty;
          const hx = o[0] + d[0] * t, hz = o[2] + d[2] * t;
          if (d[1] > 0) { id = ID.ceil; col = ceilTex(hx, hz); }
          else { id = ID.floor; col = floorTex(hx, hz); }
        } else if (tx < tz) {
          t = tx;
          const hy = o[1] + d[1] * t, hz = o[2] + d[2] * t;
          if (d[0] > 0) { id = ID.wallE; col = wallTex(ID.wallE, -hz, hy); }
          else { id = ID.wallW; col = wallTex(ID.wallW, hz, hy); }
        } else {
          t = tz;
          const hy = o[1] + d[1] * t, hx = o[0] + d[0] * t;
          if (d[2] > 0) { id = ID.wallS; col = wallTex(ID.wallS, hx, hy); }
          else { id = ID.wallN; col = wallTex(ID.wallN, hx, hy); }
        }
        if (d[1] < 0) {
          for (let b = 0; b < ROOM_BOXES.length; b++) {
            const r = rects[b];
            if (!falling && (rx < r[0] || rx > r[2] || ry < r[1] || ry > r[3])) continue;
            const h = boxHit(ROOM_BOXES[b], o, d, t);
            if (!h) continue;
            t = h[0];
            id = ID.box0 + b;
            const bb = ROOM_BOXES[b].b;
            const hx = o[0] + d[0] * t, hy = o[1] + d[1] * t, hz = o[2] + d[2] * t;
            const face = h[1];
            // u/v per face: x faces -> (z, y); z faces -> (x, y); top -> (x, z)
            const u = Math.abs(face) === 1 ? hz : hx;
            const v = Math.abs(face) === 2 ? hz : hy;
            col = ROOM_BOXES[b].shade(face, u, v, bb);
          }
        }
        px[i] = col;
        ids[i] = id;
        depth[i] = t;
      }
    }

    // ink outlines on silhouettes (nearer object keeps the line)
    const ink = P["1"];
    const soft = P["2"];
    const crease = P["7"];
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const id = ids[i];
        if (id < ID.box0 && id !== 0) {
          // room shell: soft crease where two shell surfaces meet
          const r = ids[i + 1], b = ids[i + W];
          if ((r !== id && r < ID.box0 && r !== 0) || (b !== id && b < ID.box0 && b !== 0)) {
            if (id !== ID.floor && ids[i + 1] !== ID.floor && ids[i + W] !== ID.floor) px[i] = crease;
          }
          continue;
        }
        const dz = depth[i];
        const n4 = [i - 1, i + 1, i - W, i + W];
        for (const j of n4) {
          if (ids[j] !== id && depth[j] > dz * 1.0005) {
            px[i] = id >= ID.blade0 ? ink : soft;
            break;
          }
        }
      }
    }
    // speed lines: hard 1px streaks over the room only (never the fan or hands)
    if (!falling && omega > 2.4) {
      const n = Math.min(16, Math.floor((omega - 2.4) * 5) + 2);
      const hi = P["9"];
      for (let k = 0; k < n; k++) {
        const hk = hash(k, 77);
        const y = 14 + (hk % (H - 40));
        const len = 10 + ((hk >>> 8) % 26);
        const speed = 160 + ((hk >>> 16) % 120) + omega * 40;
        const x0 = Math.floor(((time * speed + (hk % 997)) % (W + 60)) - 40);
        for (let x = Math.max(0, x0); x < Math.min(W, x0 + len); x++) {
          const i = y * W + x;
          if (ids[i] < ID.blade0) px[i] = hi;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Screen point where a blade-0 surface point (s along blade, t across) lands. */
  function projectBladePoint(s, t, gripPos) {
    const cam = [0, EYE_H, eyeRadius(gripPos)];
    const ca = Math.cos(BLADE_PITCH), sa = Math.sin(BLADE_PITCH);
    return project([t * ca, t * sa, s], cam);
  }

  /** Screen point for a fan-frame point, from your eye at gripPos (null if behind). */
  function projectFanPoint(p, gripPos) {
    return project(p, [0, EYE_H, eyeRadius(gripPos)]);
  }

  return { render, projectBladePoint, projectFanPoint };
}
