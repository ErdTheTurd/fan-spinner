/**
 * Cohesive 32-color mood palette:
 * warm sodium warehouse lamps vs cool steel shadows.
 * Indices are single chars used in sprite .txt grids.
 */
export const PAL = {
  ".": null,
  "0": null,
  // void / cool shadow ramp
  "1": "#0b0a10",
  "2": "#16131f",
  "3": "#242033",
  "4": "#35324a",
  "5": "#4a4660",
  // warm sodium / dust ramp
  "6": "#5c4e3a",
  "7": "#7a6544",
  "8": "#9a8055",
  "9": "#b89a66",
  a: "#d4b87a",
  b: "#e8d09a",
  c: "#f2e6c4",
  // skin ramp (cool→warm, top-left light)
  d: "#5a3a32",
  e: "#7a4e40",
  f: "#9a6550",
  g: "#b87a5c",
  h: "#d49470",
  i: "#e8b090",
  j: "#f2c8a8",
  // metal / blade ramp (cool shadows)
  k: "#2a3038",
  l: "#3e4a55",
  m: "#5a6a78",
  n: "#7a8c9a",
  o: "#a0b0bc",
  p: "#c8d4dc",
  // rust
  q: "#4a2018",
  r: "#6e3424",
  s: "#8e4a30",
  // accent / UI
  t: "#3a6e48", // chalk green
  u: "#6ab070",
  v: "#c04040", // danger
  w: "#e87840", // sodium warn
  x: "#f0c050", // needle gold
  y: "#5080a8", // cool glass
  z: "#203040", // deep steel
  // sleeve placeholders (remapped per outfit)
  S: "#8e4a30",
  L: "#b89a66",
  D: "#4a2018",
};

export const C = {
  void: PAL["1"],
  ink: PAL["2"],
  panel: PAL["3"],
  text: PAL.c,
  textDim: PAL["8"],
  chalk: PAL.u,
  danger: PAL.v,
  warn: PAL.w,
  gold: PAL.x,
  metal: PAL.m,
  metalHi: PAL.o,
  rust: PAL.r,
  wood: PAL["7"],
  woodDk: PAL["6"],
};

/** Skin tone ids → remap of base skin chars d–j */
export const SKIN_TONES = [
  { id: "peach", map: { d: "f", e: "g", f: "h", g: "i", h: "j", i: "j", j: "c" } },
  { id: "warm", map: {} }, // default palette skin
  { id: "tan", map: { d: "d", e: "d", f: "e", g: "f", h: "g", i: "h", j: "i" } },
  { id: "brown", map: { d: "1", e: "d", f: "d", g: "e", h: "f", i: "g", j: "h" } },
  { id: "deep", map: { d: "1", e: "1", f: "d", g: "d", h: "e", i: "f", j: "g" } },
  { id: "olive", map: { d: "6", e: "d", f: "e", g: "7", h: "f", i: "8", j: "g" } },
];

export const HAIR_COLORS = [
  { id: "brown", ch: "6" },
  { id: "black", ch: "2" },
  { id: "auburn", ch: "r" },
  { id: "blond", ch: "a" },
  { id: "steel", ch: "m" },
];

export const BODY_SHAPES = ["round", "tall", "wide"];
export const HAIR_STYLES = ["none", "spikes", "bob", "curls", "pony"];
export const EYE_STYLES = ["dot", "wide", "sleepy"];
export const MOUTH_STYLES = ["smile", "o", "flat"];

export const OUTFITS = {
  tops: [
    { id: "tee-rust", label: "RUST TEE", unlock: 0, sleeveKey: "rust" },
    { id: "stripe-sky", label: "SKY STRIPE", unlock: 150, sleeveKey: "sky" },
    { id: "vest-teal", label: "TEAL VEST", unlock: 400, sleeveKey: "teal" },
  ],
  bottoms: [
    { id: "shorts-teal", label: "TEAL SHORTS", unlock: 0 },
    { id: "overalls", label: "OVERALLS", unlock: 250 },
    { id: "skirt-dot", label: "DOT SKIRT", unlock: 500 },
  ],
  hats: [
    { id: "none", label: "NONE", unlock: 0 },
    { id: "cap", label: "SUN CAP", unlock: 200 },
    { id: "beanie", label: "BEANIE", unlock: 450 },
  ],
  gloves: [
    { id: "bare", label: "BARE", unlock: 0 },
    { id: "work", label: "WORK", unlock: 300 },
    { id: "racing", label: "RACING", unlock: 600 },
  ],
  accessories: [
    { id: "none", label: "NONE", unlock: 0 },
    { id: "scarf", label: "SCARF", unlock: 350 },
    { id: "badge", label: "BADGE", unlock: 550 },
  ],
};

/** Sleeve/glove remaps applied to hand sprites (chars Q-T style regions use s/r/t/y/u) */
export const SLEEVE_MAPS = {
  rust: { S: "r", L: "s", D: "q" },
  sky: { S: "y", L: "n", D: "z" },
  teal: { S: "t", L: "u", D: "3" },
};

export const GLOVE_MAPS = {
  bare: null, // keep skin
  work: { g: "7", h: "8", i: "9", j: "a", f: "6", e: "6" },
  racing: { g: "v", h: "w", i: "x", j: "c", f: "q", e: "q" },
};
