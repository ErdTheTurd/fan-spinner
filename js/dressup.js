import { OUTFITS } from "./palette.js";
import { warmCharacterCache, mountPreview } from "./character.js";
import { loadSave, writeSave } from "./storage.js";

const CATS = [
  { key: "top", list: OUTFITS.tops },
  { key: "bottom", list: OUTFITS.bottoms },
  { key: "hat", list: OUTFITS.hats },
  { key: "gloves", list: OUTFITS.gloves },
  { key: "accessory", list: OUTFITS.accessories },
];

export async function initDressup(onPlay, onBack) {
  await warmCharacterCache();
  let outfit = { ...loadSave().outfit };
  let tab = "top";
  const preview = document.getElementById("dressup-preview");
  const tabs = document.getElementById("dressup-tabs");
  const itemsEl = document.getElementById("dressup-items");
  const hint = document.getElementById("dressup-unlock-hint");
  let t0 = performance.now();
  let raf = 0;

  function unlocked(item, data) {
    return item.unlock === 0 || data.bestScore >= item.unlock || data.unlocks.includes(item.id);
  }

  function persist() {
    const data = loadSave();
    data.outfit = outfit;
    writeSave(data);
  }

  function paint() {
    const data = loadSave();
    hint.textContent = `BEST ${data.bestScore}`;
    mountPreview(preview, data.character, outfit, performance.now() - t0);

    tabs.replaceChildren();
    const ti = Math.max(0, CATS.findIndex((c) => c.key === tab));
    const row = document.createElement("div");
    row.className = "arrow-row";
    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "arrow-btn";
    prev.textContent = "<";
    prev.onclick = () => { tab = CATS[(ti - 1 + CATS.length) % CATS.length].key; paint(); };
    const val = document.createElement("div");
    val.className = "arrow-val";
    val.textContent = tab.toUpperCase();
    const next = document.createElement("button");
    next.type = "button";
    next.className = "arrow-btn";
    next.textContent = ">";
    next.onclick = () => { tab = CATS[(ti + 1) % CATS.length].key; paint(); };
    row.append(prev, val, next);
    tabs.appendChild(row);

    itemsEl.replaceChildren();
    const cat = CATS.find((c) => c.key === tab);
    for (const item of cat.list) {
      const ok = unlocked(item, data);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dress-item" + (outfit[cat.key] === item.id ? " on" : "") + (ok ? "" : " locked");
      btn.disabled = !ok;
      btn.textContent = item.label;
      if (!ok) {
        const badge = document.createElement("span");
        badge.className = "need";
        badge.textContent = `NEED ${item.unlock}`;
        btn.appendChild(badge);
      }
      btn.onclick = () => {
        if (!unlocked(item, loadSave())) return;
        outfit[cat.key] = item.id;
        persist();
        paint();
      };
      itemsEl.appendChild(btn);
    }
  }

  function tick() {
    const data = loadSave();
    mountPreview(preview, data.character, outfit, performance.now() - t0);
    raf = requestAnimationFrame(tick);
  }

  document.getElementById("btn-dressup-play").onclick = () => {
    cancelAnimationFrame(raf);
    persist();
    onPlay();
  };
  document.getElementById("btn-dressup-back").onclick = () => {
    cancelAnimationFrame(raf);
    onBack();
  };
  paint();
  raf = requestAnimationFrame(tick);
}
