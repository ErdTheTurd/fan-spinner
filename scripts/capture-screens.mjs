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
    skin: "#e8b796",
    hairStyle: "bob",
    hairColor: "#4a3728",
    eyes: "wide",
    mouth: "smile",
  },
  outfit: { top: "tee-rust", bottom: "shorts-teal", hat: "none", accessory: "none" },
  bestScore: 0,
  unlocks: ["tee-rust", "shorts-teal", "none"],
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 780 } });

await page.goto(base);
await page.evaluate((data) => localStorage.clear(), save);
await page.goto(base);
await page.waitForSelector("#screen-intro:not([hidden])");
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/01-intro-story.png`, fullPage: true });

await page.click("#btn-skip-intro");
await page.waitForSelector("#screen-creator:not([hidden])");
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/02-character-creator.png`, fullPage: true });

await page.click("#btn-creator-done");
await page.waitForSelector("#screen-dressup:not([hidden])");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/03-dress-up.png`, fullPage: true });

// Seed completed profile and jump to menu → play
await page.evaluate((data) => {
  localStorage.setItem(
    "fan-spinner-v1",
    JSON.stringify({ ...data, seenIntro: true, completedCreator: true })
  );
}, save);
await page.goto(base);
await page.waitForSelector("#screen-menu:not([hidden])");
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");
await page.waitForTimeout(200);

const canvas = page.locator("#game-canvas");
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");

// Hold through ~2.5s of spinning — still on game screen
await page.waitForTimeout(2600);
const stillGame = await page.locator("#screen-game:not([hidden])").count();
if (!stillGame) {
  console.error("Game ended too early before mid-spin shot");
}
await page.screenshot({ path: `${OUT}/04-gameplay-mid-spin.png`, fullPage: true });

// Let go and wait for game over
await page.keyboard.up("Space");
await canvas.dispatchEvent("pointerup");
await page.waitForSelector("#screen-gameover:not([hidden])", { timeout: 20000 });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/05-game-over.png`, fullPage: true });

await browser.close();
console.log("Screenshots saved to", OUT);