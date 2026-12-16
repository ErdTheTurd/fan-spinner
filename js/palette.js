/**
 * Handmade sunlit living-room palette (~22 colors).
 * Selective warm outlines (not pure black), wood/brass ramps, teal + rust accents.
 */
export const PAL = {
  ".": null,
  "0": null,
  // outlines / deep shade (warm, not pure black)
  "1": "#3d2a1c",
  "2": "#5c3d28",
  // wood ramp
  "3": "#7a4e30",
  "4": "#9a6438",
  "5": "#b87c48",
  "6": "#d49a60",
  // cream / sun / wall
  "7": "#e8d4b0",
  "8": "#f5e6c8",
  "9": "#fff6dc",
  // carpet
  A: "#c8a878",
  B: "#b09060",
  C: "#987848",
  // skin
  D: "#8a5840",
  E: "#b07858",
  F: "#d49870",
  G: "#f0b890",
  // brass
  H: "#8a7028",
  I: "#b89840",
  J: "#e0c868",
  // accents
  K: "#2e7a6e", // teal dark
  L: "#48a090", // teal
  M: "#70c0b0", // teal light
  N: "#c04838", // rust
  O: "#e07058", // coral
  P: "#6890b8", // window blue
  Q: "#98b8d8", // sky
  R: "#d8a0b0", // soft mauve 90s
  S: "#c04838", // sleeve remap default (rust)
  T: "#e07058",
  U: "#5c3d28",
  // lowercase aliases for remaps / older sprites
  a: "#b07858",
  b: "#d49870",
  c: "#f0b890",
  d: "#8a5840",
  e: "#d49870",
  f: "#f0b890",
  g: "#8a5840",
  h: "#b07858",
  i: "#d49870",
  j: "#f0b890",
  k: "#f0b890",
  l: "#fff6dc",
  m: "#8a7028",
  n: "#b89840",
  o: "#e0c868",
  p: "#fff6dc",
  q: "#fff6dc",
  r: "#c04838",
  s: "#e07058",
  t: "#48a090",
  u: "#70c0b0",
  v: "#98b8d8",
  w: "#c04838",
  x: "#e07058",
  y: "#6890b8",
  z: "#98b8d8",
};

export const C = {
  void: PAL["1"],
  ink: PAL["1"],
  panel: PAL["8"],
  panelHi: PAL["9"],
  text: PAL["1"],
  textDim: PAL["2"],
  chalk: PAL.L,
  danger: PAL.N,
  warn: PAL.O,
  gold: PAL.J,
  wood: PAL["4"],
  woodLt: PAL["6"],
  cream: PAL["8"],
  sun: PAL["9"],
  teal: PAL.L,
  mauve: PAL.R,
};

export const SKIN_TONES = [
  { id: "peach", map: { D: "F", E: "G", F: "9", G: "9", "9": "F", a: "c", b: "9", c: "9", d: "E", g: "E", h: "F", i: "G", j: "9", k: "9", l: "9" } },
  { id: "warm", map: {} },
  { id: "tan", map: { D: "D", E: "D", F: "E", G: "F", "9": "E", a: "D", b: "E", c: "F", d: "D", g: "D", h: "D", i: "E", j: "F", k: "F", l: "G" } },
  { id: "brown", map: { D: "2", E: "D", F: "E", G: "F", "9": "D", a: "2", b: "D", c: "E", d: "2", g: "2", h: "D", i: "D", j: "E", k: "E", l: "F" } },
  { id: "deep", map: { D: "1", E: "2", F: "D", G: "E", "9": "2", a: "1", b: "2", c: "D", d: "1", g: "1", h: "2", i: "2", j: "D", k: "D", l: "E" } },
];

export const HAIR_COLORS = [
  { id: "brown", ch: "2" },
  { id: "black", ch: "1" },
  { id: "auburn", ch: "N" },
  { id: "blond", ch: "6" },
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
  tee: { S: "N", T: "O", U: "2", L: "O", D: "2" },
  wind: { S: "L", T: "M", U: "K", L: "M", D: "K" },
  jersey: { S: "N", T: "6", U: "2", L: "6", D: "2" },
};

export const GLOVE_MAPS = {
  bare: null,
  work: { D: "1", E: "2", F: "8", G: "9", "9": "1", a: "1", b: "2", c: "8", d: "1", g: "1", h: "2", i: "2", j: "8", k: "8", l: "9" },
};
