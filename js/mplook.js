/**
 * Turns a saved character + outfit into the colour ramps the 3D rider uses,
 * so other players on the fan wear what they picked in the creator.
 * Every colour comes from the game palette (dark, mid, light).
 */
import { PAL, SKIN_TONES } from "./palette.js";

const ramp = (...keys) => keys.map((k) => PAL[k]);

const HAIR = {
  brown: ramp("2", "3", "4"),
  black: ramp("1", "1", "2"),
  auburn: ramp("2", "N", "O"),
  blond: ramp("5", "6", "9"),
};

const TOPS = {
  "tee-rust": { r: ramp("2", "N", "O"), long: false },
  windbreaker: { r: ramp("K", "L", "M"), long: true },
  jersey: { r: ramp("2", "N", "6"), long: true },
  "overalls-top": { r: ramp("K", "P", "Q"), long: false },
};

const BOTTOMS = {
  "shorts-teal": { r: ramp("K", "L", "M"), short: true },
  jeans: { r: ramp("K", "P", "Q"), short: false },
  "skirt-plaid": { r: ramp("2", "N", "O"), short: true },
};

export function skinRamp(id) {
  const map = (SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[1]).map;
  return ["E", "F", "G"].map((c) => PAL[map[c] || c]);
}

export function riderLookFrom(character = {}, outfit = {}) {
  const top = TOPS[outfit.top] || TOPS["tee-rust"];
  const bottom = BOTTOMS[outfit.bottom] || BOTTOMS["shorts-teal"];
  const hatKind = outfit.hat === "backwards-cap" || outfit.hat === "scrunchie" ? outfit.hat : "none";
  return {
    skin: skinRamp(character.skin),
    hair: HAIR[character.hairColor] || HAIR.brown,
    hairStyle: character.hairStyle || "none",
    top: top.r,
    longSleeve: top.long,
    bottom: bottom.r,
    shortLegs: bottom.short,
    shoes: outfit.accessory === "sneakers" ? ramp("2", "N", "J") : ramp("1", "2", "3"),
    gloves: outfit.gloves === "work" ? ramp("2", "8", "9") : null,
    hat: hatKind === "backwards-cap" ? ramp("2", "N", "O") : hatKind === "scrunchie" ? ramp("N", "R", "9") : null,
    hatKind,
    body: character.body || "round",
  };
}

/** Top-down head colours for the lobby fan map. */
export function headColors(character = {}) {
  const s = skinRamp(character.skin);
  const h = HAIR[character.hairColor] || HAIR.brown;
  return { skin: s[1], skinHi: s[2], skinLo: s[0], hair: character.hairStyle === "none" ? null : h[1], hairLo: h[0] };
}
