const KEY = "fan-spinner-v4";

const defaults = {
  seenIntro: false,
  completedCreator: false,
  character: {
    name: "Pip",
    body: "round",
    skin: "warm",
    hairStyle: "bob",
    hairColor: "brown",
    eyes: "wide",
    mouth: "smile",
  },
  outfit: {
    top: "tee-rust",
    bottom: "shorts-teal",
    hat: "none",
    gloves: "bare",
    accessory: "none",
  },
  bestScore: 0,
  unlocks: ["tee-rust", "shorts-teal", "none", "bare"],
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(defaults);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaults),
      ...parsed,
      character: { ...defaults.character, ...(parsed.character || {}) },
      outfit: { ...defaults.outfit, ...(parsed.outfit || {}) },
      unlocks: parsed.unlocks || defaults.unlocks,
    };
  } catch {
    return structuredClone(defaults);
  }
}

export function writeSave(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function recordRun(score, unlockIds) {
  const data = loadSave();
  if (score > data.bestScore) data.bestScore = score;
  const set = new Set(data.unlocks);
  for (const id of unlockIds) set.add(id);
  data.unlocks = [...set];
  writeSave(data);
  return data;
}

export { defaults };
