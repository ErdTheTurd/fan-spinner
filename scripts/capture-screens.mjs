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
    skin: "B",
    hairStyle: "bob",
    hairColor: "G",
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
const page = await browser.newPage({ viewport: { width: 900, height: 820 } });
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));

await page.goto(base);
await page.evaluate(() => localStorage.clear());
await page.goto(base);
await page.waitForSelector("#screen-intro:not([hidden])");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/01-intro-story.png` });

await page.click("#btn-skip-intro");
await page.waitForSelector("#screen-creator:not([hidden])");
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/02-character-creator.png` });

await page.click("#btn-creator-done");
await page.waitForSelector("#screen-dressup:not([hidden])");
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/03-dress-up.png` });

await page.evaluate((data) => {
  localStorage.setItem(
    "fan-spinner-v2",
    JSON.stringify({ ...data, seenIntro: true, completedCreator: true })
  );
}, save);
await page.goto(base);
await page.waitForSelector("#screen-menu:not([hidden])");
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");

const canvas = page.locator("#game-canvas");
// Survive into fast spin: pulse grip + inward
for (let i = 0; i < 28; i++) {
  await canvas.dispatchEvent("pointerdown");
  await page.keyboard.down("Space");
  await page.waitForTimeout(280);
  await page.keyboard.up("Space");
  await canvas.dispatchEvent("pointerup");
  await page.locator("#btn-shift-in").dispatchEvent("pointerdown");
  await page.waitForTimeout(80);
  await page.waitForTimeout(120);
}
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
await page.waitForTimeout(400);
const still = await page.locator("#screen-game:not([hidden])").count();
console.log("still in game:", still);
await page.screenshot({ path: `${OUT}/04-gameplay-mid-spin.png` });

await page.keyboard.up("Space");
await canvas.dispatchEvent("pointerup");
await page.waitForSelector("#screen-gameover:not([hidden])", { timeout: 25000 });
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/05-game-over.png` });

await browser.close();
console.log("done");
