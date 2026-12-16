/** Deliberate ~32-color 16-bit palette (SNES / Mega Drive feel). Index chars map to these. */
export const PAL = {
  "0": null, // transparent
  "1": "#0d0d12", // near-black
  "2": "#1a1c2c", // deep ink
  "3": "#333c57", // navy mid
  "4": "#566c86", // steel
  "5": "#94b0c2", // pale steel
  "6": "#f4f4f4", // white
  "7": "#e4d2a8", // cream paper UI
  "8": "#c7a878", // wood
  "9": "#8b5e34", // dark wood
  A: "#f5c7a1", // skin peach
  B: "#e0a878", // skin warm
  C: "#c68642", // skin tan
  D: "#8d5524", // skin brown
  E: "#5c3d2e", // skin deep
  F: "#b8956a", // skin olive
  G: "#4a3728", // hair brown
  H: "#1a1a1a", // hair black
  I: "#b13e53", // hair/accent red
  J: "#ef7d57", // orange
  K: "#ffcd75", // yellow
  L: "#38b764", // green
  M: "#257179", // teal dark
  N: "#41a6f6", // sky blue
  O: "#3b5dc9", // deep blue
  P: "#29366f", // night blue
  Q: "#b13e53", // rust red (fan)
  R: "#732630", // rust dark
  S: "#a7f070", // bright green
  T: "#ff6b97", // pink accent
  U: "#73eff7", // cyan glow
  V: "#8b9bb4", // muted blue-gray
};

export const HEX = Object.fromEntries(
  Object.entries(PAL).filter(([, v]) => v).map(([k, v]) => [k, v])
);

/** Named semantic colors for UI / gameplay (subset of palette) */
export const C = {
  black: PAL["1"],
  ink: PAL["2"],
  panel: PAL["3"],
  panelHi: PAL["4"],
  text: PAL["6"],
  textDim: PAL["5"],
  cream: PAL["7"],
  wood: PAL["8"],
  woodDk: PAL["9"],
  fan: PAL["Q"],
  fanDk: PAL["R"],
  gripOk: PAL["L"],
  gripLow: PAL["I"],
  warn: PAL["K"],
  sky: PAL["N"],
  skyDk: PAL["O"],
  accent: PAL["U"],
};

export const SKIN = [
  { id: "peach", ch: "A" },
  { id: "warm", ch: "B" },
  { id: "tan", ch: "C" },
  { id: "brown", ch: "D" },
  { id: "deep", ch: "E" },
  { id: "olive", ch: "F" },
];

export const HAIR_COLORS = [
  { id: "brown", ch: "G" },
  { id: "black", ch: "H" },
  { id: "red", ch: "I" },
  { id: "blond", ch: "K" },
  { id: "blue", ch: "N" },
];

export const BODY_SHAPES = ["round", "tall", "wide"];
export const HAIR_STYLES = ["none", "spikes", "bob", "curls", "pony"];
export const EYE_STYLES = ["dot", "wide", "sleepy"];
export const MOUTH_STYLES = ["smile", "o", "flat"];

export const OUTFITS = {
  tops: [
    { id: "tee-rust", label: "RUST TEE", unlock: 0, sleeve: "Q", cuff: "R" },
    { id: "stripe-sky", label: "SKY STRIPE", unlock: 150, sleeve: "N", cuff: "O" },
    { id: "vest-teal", label: "TEAL VEST", unlock: 400, sleeve: "A", cuff: "M" },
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

export function skinHex(ch) {
  return PAL[ch] || PAL.A;
}

export function topMeta(id) {
  return OUTFITS.tops.find((t) => t.id === id) || OUTFITS.tops[0];
}