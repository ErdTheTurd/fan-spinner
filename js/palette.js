/**
 * Clean sunlit living-room palette (~14 colors).
 * Cream walls, warm wood, one teal accent, one warm accent.
 */
export const PAL = {
  ".": null,
  "0": null,
  // ink / structure
  "1": "#3a3228",
  "2": "#6b5340",
  // wood
  "3": "#9a7048",
  "4": "#c49868",
  // cream / sun
  "5": "#f2e6d0",
  "6": "#fff8e8",
  // carpet
  "7": "#c4a882",
  "8": "#a88868",
  // skin
  "9": "#a87858",
  a: "#d4a078",
  b: "#f0c098",
  // accents
  c: "#3d9a8c", // teal
  d: "#2a6e64", // teal dark
  e: "#d06048", // warm rust
  f: "#7aa0c0", // window blue
  // aliases used by older remaps / sleeves
  g: "#a87858",
  h: "#d4a078",
  i: "#f0c098",
  j: "#f0c098",
  k: "#f0c098",
  l: "#fff8e8",
  m: "#9a7048",
  n: "#c49868",
  o: "#c49868",
  p: "#fff8e8",
  q: "#fff8e8",
  r: "#d06048",
  s: "#e88870",
  t: "#3d9a8c",
  u: "#3d9a8c",
  v: "#6eb8ac",
  w: "#d06048",
  x: "#e88870",
  y: "#7aa0c0",
  z: "#9ab8d0",
  S: "#d06048",
  L: "#e88870",
  D: "#6b5340",
};

export const C = {
  void: PAL["1"],
  ink: PAL["1"],
  panel: PAL["5"],
  panelHi: PAL["6"],
  text: PAL["1"],
  textDim: PAL["2"],
  chalk: PAL.c,
  danger: PAL.e,
  warn: PAL.e,
  gold: PAL["4"],
  wood: PAL["3"],
  woodLt: PAL["4"],
  cream: PAL["5"],
  sun: PAL["6"],
  teal: PAL.c,
  mauve: PAL.e,
};

export const SKIN_TONES = [
  { id: "peach", map: { "9": "a", a: "b", b: "6", g: "a", h: "b", i: "6", j: "6", k: "6", l: "6" } },
  { id: "warm", map: {} },
  { id: "tan", map: { "9": "9", a: "9", b: "a", g: "9", h: "9", i: "a", j: "a", k: "b", l: "b" } },
  { id: "brown", map: { "9": "2", a: "9", b: "a", g: "2", h: "9", i: "9", j: "a", k: "a", l: "b" } },
  { id: "deep", map: { "9": "1", a: "2", b: "9", g: "1", h: "2", i: "2", j: "9", k: "9", l: "a" } },
];

export const HAIR_COLORS = [
  { id: "brown", ch: "2" },
  { id: "black", ch: "1" },
  { id: "auburn", ch: "e" },
  { id: "blond", ch: "4" },
];

export const BODY_SHAPES = ["round", "tall", "wide"];
export const HAIR_STYLES = ["none", "spikes", "bob", "curls", "pony"];
export const EYE_STYLES = ["dot", "wide", "sleepy"];
export const MOUTH_STYLES = ["smile", "o", "flat"];

export const OUTFITS = {
  tops: [
    { id: "tee-rust", label: "TEE", unlock: 0, sleeveKey: "tee" },
    { id: "windbreaker", label: "WINDBREAKER", unlock: 120, sleeveKey: "wind" },
    { id: "jersey", label: "JERSEY", unlock: 280, sleeveKey: "jersey" },
    { id: "overalls-top", label: "OVERALLS", unlock: 400, sleeveKey: "tee" },
  ],
  bottoms: [
    { id: "shorts-teal", label: "SHORTS", unlock: 0 },
    { id: "jeans", label: "JEANS", unlock: 150 },
    { id: "skirt-plaid", label: "SKIRT", unlock: 320 },
  ],
  hats: [
    { id: "none", label: "NONE", unlock: 0 },
    { id: "backwards-cap", label: "CAP", unlock: 180 },
    { id: "scrunchie", label: "SCRUNCHIE", unlock: 350 },
  ],
  gloves: [
    { id: "bare", label: "BARE", unlock: 0 },
    { id: "work", label: "GLOVES", unlock: 250 },
  ],
  accessories: [
    { id: "none", label: "NONE", unlock: 0 },
    { id: "sneakers", label: "KICKS", unlock: 220 },
  ],
};

export const SLEEVE_MAPS = {
  tee: { S: "e", L: "e", D: "2" },
  wind: { S: "c", L: "c", D: "d" },
  jersey: { S: "e", L: "4", D: "2" },
};

export const GLOVE_MAPS = {
  bare: null,
  work: { "9": "1", a: "2", b: "6", g: "1", h: "2", i: "2", j: "6", k: "6", l: "6" },
};
