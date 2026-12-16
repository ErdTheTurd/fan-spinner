import { chromium } from "playwright";
import { mkdirSync } from "fs";

const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });
const base = "http://127.0.0.1:8765";

const save = {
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

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 860 } });
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));

await page.goto(base);
await page.evaluate(() => localStorage.clear());
await page.goto(base + "/?t=" + Date.now());
await page.waitForSelector("#app:not([hidden])", { timeout: 30000 });
await page.waitForSelector("#screen-intro:not([hidden])");
await page.waitForFunction(() => {
  const c = document.getElementById("intro-canvas");
  if (!c) return false;
  const ctx = c.getContext("2d");
  const d = ctx.getImageData(40, 40, 1, 1).data;
  return d[0] + d[1] + d[2] > 30;
}, { timeout: 30000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/01-intro-cutscene.png` });

await page.click("#btn-skip-intro");
await page.waitForSelector("#screen-creator:not([hidden])");
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/02-character-creator.png` });

await page.click("#btn-creator-done");
await page.waitForSelector("#screen-dressup:not([hidden])");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/03-dress-up.png` });

await page.evaluate((data) => {
  localStorage.setItem("fan-spinner-v3", JSON.stringify({ ...data, seenIntro: true, completedCreator: true }));
}, save);
await page.goto(base + "/?play=" + Date.now());
await page.waitForSelector("#screen-menu:not([hidden])");
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");

const canvas = page.locator("#game-canvas");

async function pulse(msHold, msRest) {
  await canvas.dispatchEvent("pointerdown");
  await page.keyboard.down("Space");
  await page.waitForTimeout(msHold);
  await page.keyboard.up("Space");
  await canvas.dispatchEvent("pointerup");
  await page.waitForTimeout(msRest);
  await page.locator("#btn-shift-in").dispatchEvent("pointerdown");
}

// Survive into fast spin
for (let i = 0; i < 30; i++) await pulse(260, 100);
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
await page.waitForTimeout(500);
console.log("game visible", await page.locator("#screen-game:not([hidden])").count());
await page.screenshot({ path: `${OUT}/04-fpv-high-speed.png` });

// Strain: hold until grip low
for (let i = 0; i < 25; i++) {
  await page.waitForTimeout(200);
  const still = await page.locator("#screen-game:not([hidden])").count();
  if (!still) break;
}
await page.screenshot({ path: `${OUT}/05-fpv-strain.png` });

await page.keyboard.up("Space");
await canvas.dispatchEvent("pointerup");
await page.waitForSelector("#screen-gameover:not([hidden])", { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/06-game-over.png` });

await browser.close();
console.log("captured");
