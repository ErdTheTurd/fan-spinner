import { OUTFITS } from "./paper.js";
import { mountPreview } from "./character.js";
import { loadSave, writeSave } from "./storage.js";

const CATEGORIES = [
  { key: "top", list: OUTFITS.tops },
  { key: "bottom", list: OUTFITS.bottoms },
  { key: "hat", list: OUTFITS.hats },
  { key: "accessory", list: OUTFITS.accessories },
];

export function initDressup(onPlay, onBack) {
  let outfit = { ...loadSave().outfit };
  let tab = "top";
  const preview = document.getElementById("dressup-preview");
  const tabs = document.getElementById("dressup-tabs");
  const hint = document.getElementById("dressup-unlock-hint");

  function isUnlocked(item, data) {
    return item.unlock === 0 || data.bestScore >= item.unlock || data.unlocks.includes(item.id);
  }

  function persist() {
    const data = loadSave();
    data.outfit = outfit;
    writeSave(data);
  }

  function render() {
    const data = loadSave();
    hint.textContent = `Best score: ${data.bestScore} — earn more to snip new outfits.`;
    mountPreview(preview, data.character, outfit);

    const tabRow = document.createElement("div");
    tabRow.className = "tab-row";
    for (const cat of CATEGORIES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-paper tab-btn";
      b.setAttribute("aria-selected", String(cat.key === tab));
      b.textContent = cat.key;
      b.onclick = () => {
        tab = cat.key;
        render();
      };
      tabRow.appendChild(b);
    }

    const items = document.createElement("div");
    items.className = "option-row outfit-grid";
    const cat = CATEGORIES.find((c) => c.key === tab);
    for (const item of cat.list) {
      const unlocked = isUnlocked(item, data);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "outfit-chip";
      btn.setAttribute("aria-pressed", String(outfit[cat.key] === item.id));
      btn.disabled = !unlocked;

      const label = document.createElement("span");
      label.className = "outfit-label";
      label.textContent = item.label;

      if (!unlocked) {
        btn.classList.add("is-locked");
        const badge = document.createElement("span");
        badge.className = "lock-badge";
        badge.textContent = `Need ${item.unlock}`;
        btn.append(label, badge);
      } else {
        btn.append(label);
      }

      btn.onclick = () => {
        if (!isUnlocked(item, loadSave())) return;
        outfit[cat.key] = item.id;
        persist();
        render();
      };
      items.appendChild(btn);
    }

    tabs.replaceChildren(tabRow, items);
  }

  document.getElementById("btn-dressup-play").onclick = () => {
    persist();
    onPlay();
  };
  document.getElementById("btn-dressup-back").onclick = onBack;
  render();
}