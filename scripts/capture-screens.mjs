import { chromium } from "playwright";
import { mkdirSync } from "fs";

const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });
const base = "http://127.0.0.1:8765";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });

await page.goto(base);
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/01-intro-story.png`, fullPage: true });

await page.click("#btn-intro-next");
await page.waitForTimeout(400);
await page.click("#btn-intro-next");
await page.waitForTimeout(400);

await page.click("#btn-skip-intro");
await page.waitForSelector("#screen-creator:not([hidden])");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/02-character-creator.png`, fullPage: true });

await page.click("#btn-creator-done");
await page.waitForSelector("#screen-dressup:not([hidden])");
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/03-dress-up.png`, fullPage: true });

await page.evaluate(() => {
  localStorage.setItem(
    "fan-spinner-v1",
    JSON.stringify({
      seenIntro: true,
      completedCreator: true,
      character: {
        body: "round",
        skin: "#e8b796",
        hairStyle: "bob",
        hairColor: "#4a3728",
        eyes: "wide",
        mouth: "smile",
      },
      outfit: { top: "tee-rust", bottom: "shorts-teal", hat: "none", accessory: "none" },
      bestScore: 0,
      unlocks: ["tee-rust", "shorts-teal", "none"],
    })
  );
});
await page.goto(base);
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");
const canvas = page.locator("#game-canvas");
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
for (let i = 0; i < 200; i++) {
  await page.waitForTimeout(100);
}
await page.screenshot({ path: `${OUT}/04-gameplay-mid-spin.png`, fullPage: true });

await page.keyboard.up("Space");
await page.locator("#game-canvas").dispatchEvent("pointerup");
for (let i = 0; i < 80; i++) {
  await page.waitForTimeout(100);
}
await page.waitForSelector("#screen-gameover:not([hidden])", { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/05-game-over.png`, fullPage: true });

await browser.close();
console.log("Screenshots saved to", OUT);