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
    hint.textContent = `BEST ${data.bestScore} — EARN SCORE TO UNLOCK`;
    mountPreview(preview, data.character, outfit, performance.now() - t0);

    const tabRow = document.createElement("div");
    tabRow.className = "pix-chips";
    for (const c of CATS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pix-chip" + (c.key === tab ? " on" : "");
      b.textContent = c.key.toUpperCase();
      b.onclick = () => { tab = c.key; paint(); };
      tabRow.appendChild(b);
    }
    const items = document.createElement("div");
    items.className = "pix-chips outfit-list";
    const cat = CATS.find((c) => c.key === tab);
    for (const item of cat.list) {
      const ok = unlocked(item, data);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pix-outfit" + (outfit[cat.key] === item.id ? " on" : "") + (ok ? "" : " locked");
      btn.disabled = !ok;
      const label = document.createElement("span");
      label.textContent = item.label;
      btn.appendChild(label);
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
      items.appendChild(btn);
    }
    tabs.replaceChildren(tabRow, items);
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
