/**
 * Bright sunlit late-90s / early-2000s living room palette (~32 colors).
 * Warm daylight yellows, cream walls, wood browns, soft teal/mauve accents,
 * cool blue shadows for depth — high readability, no murk.
 */
export const PAL = {
  ".": null,
  "0": null,
  // cool shadows (blue-ish)
  "1": "#2a3048",
  "2": "#3d4660",
  "3": "#5a6480",
  "4": "#7a8498",
  // cream / wall / sunlight
  "5": "#c8b090",
  "6": "#e0d0b0",
  "7": "#f0e4c8",
  "8": "#fff6dc",
  "9": "#ffe08a", // sun beam
  // wood ramp
  a: "#4a3020",
  b: "#6a4428",
  c: "#8a5c34",
  d: "#a87448",
  e: "#c49060",
  f: "#dcac78",
  // skin ramp (cool→warm)
  g: "#8a5848",
  h: "#a87058",
  i: "#c48868",
  j: "#dc9c78",
  k: "#f0b490",
  l: "#ffc8a8",
  // brass / metal
  m: "#6a5820",
  n: "#8a7428",
  o: "#b09840",
  p: "#d4bc60",
  q: "#f0dc90",
  // 90s accents
  r: "#c04070", // mauve/hot pink
  s: "#e87898",
  t: "#308878", // teal
  u: "#48a898",
  v: "#70c8b8",
  w: "#e05040", // tomato / warning
  x: "#f09050", // orange
  y: "#5080c0", // sky / glass
  z: "#80b0e0",
  // sleeve placeholders (remapped)
  S: "#c04070",
  L: "#e87898",
  D: "#803050",
};

export const C = {
  void: PAL["1"],
  ink: PAL["2"],
  panel: PAL["6"],
  panelHi: PAL["8"],
  text: PAL.a,
  textDim: PAL.c,
  chalk: PAL.t,
  danger: PAL.w,
  warn: PAL.x,
  gold: PAL["9"],
  wood: PAL.c,
  woodLt: PAL.e,
  cream: PAL["7"],
  sun: PAL["9"],
  teal: PAL.u,
  mauve: PAL.s,
};

export const SKIN_TONES = [
  { id: "peach", map: { g: "i", h: "j", i: "k", j: "l", k: "l", l: "8" } },
  { id: "warm", map: {} },
  { id: "tan", map: { g: "g", h: "g", i: "h", j: "i", k: "j", l: "k" } },
  { id: "brown", map: { g: "a", h: "g", i: "g", j: "h", k: "i", l: "j" } },
  { id: "deep", map: { g: "1", h: "a", i: "a", j: "g", k: "h", l: "i" } },
  { id: "olive", map: { g: "b", h: "g", i: "c", j: "h", k: "d", l: "i" } },
];

export const HAIR_COLORS = [
  { id: "brown", ch: "b" },
  { id: "black", ch: "1" },
  { id: "auburn", ch: "w" },
  { id: "blond", ch: "f" },
  { id: "teal", ch: "t" },
];

export const BODY_SHAPES = ["round", "tall", "wide"];
export const HAIR_STYLES = ["none", "spikes", "bob", "curls", "pony"];
export const EYE_STYLES = ["dot", "wide", "sleepy"];
export const MOUTH_STYLES = ["smile", "o", "flat"];

export const OUTFITS = {
  tops: [
    { id: "tee-rust", label: "PLAIN TEE", unlock: 0, sleeveKey: "tee" },
    { id: "windbreaker", label: "WINDBREAKER", unlock: 120, sleeveKey: "wind" },
    { id: "jersey", label: "SPORTS JERSEY", unlock: 280, sleeveKey: "jersey" },
    { id: "overalls-top", label: "OVERALLS", unlock: 400, sleeveKey: "tee" },
  ],
  bottoms: [
    { id: "shorts-teal", label: "TEAL SHORTS", unlock: 0 },
    { id: "jeans", label: "JEANS", unlock: 150 },
    { id: "skirt-plaid", label: "PLAID SKIRT", unlock: 320 },
  ],
  hats: [
    { id: "none", label: "NONE", unlock: 0 },
    { id: "backwards-cap", label: "BACKWARDS CAP", unlock: 180 },
    { id: "scrunchie", label: "SCRUNCHIE", unlock: 350 },
  ],
  gloves: [
    { id: "bare", label: "BARE", unlock: 0 },
    { id: "work", label: "BIKE GLOVES", unlock: 250 },
    { id: "racing", label: "GOALIE", unlock: 500 },
  ],
  accessories: [
    { id: "none", label: "NONE", unlock: 0 },
    { id: "sneakers", label: "LIGHT-UP KICKS", unlock: 220 },
    { id: "walkman", label: "WALKMAN", unlock: 450 },
  ],
};

export const SLEEVE_MAPS = {
  tee: { S: "r", L: "s", D: "a" },
  wind: { S: "t", L: "v", D: "1" },
  jersey: { S: "w", L: "x", D: "a" },
};

export const GLOVE_MAPS = {
  bare: null,
  work: { g: "1", h: "2", i: "3", j: "4", k: "8", l: "8" },
  racing: { g: "w", h: "x", i: "9", j: "8", k: "8", l: "8" },
};
