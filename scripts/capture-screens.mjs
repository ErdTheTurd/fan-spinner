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
    top: "windbreaker",
    bottom: "jeans",
    hat: "backwards-cap",
    gloves: "bare",
    accessory: "sneakers",
  },
  bestScore: 500,
  unlocks: [
    "tee-rust", "shorts-teal", "none", "bare",
    "windbreaker", "jersey", "overalls-top", "jeans", "skirt-plaid",
    "backwards-cap", "scrunchie", "sneakers", "work",
  ],
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));

await page.goto(base);
await page.evaluate(() => localStorage.clear());
await page.goto(base + "/?t=" + Date.now());
await page.waitForSelector("#app:not([hidden])", { timeout: 30000 });
await page.waitForSelector("#screen-intro:not([hidden])");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/clean-01-intro.png` });

await page.click("#btn-skip-intro");
await page.waitForSelector("#screen-creator:not([hidden])");
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/clean-02-creator.png` });

await page.evaluate((data) => {
  localStorage.setItem("fan-spinner-v5", JSON.stringify({
    ...data, seenIntro: true, completedCreator: true,
  }));
}, save);
await page.goto(base + "/?d=" + Date.now());
await page.waitForSelector("#screen-menu:not([hidden])", { timeout: 30000 });
await page.click("#btn-menu-dress");
await page.waitForSelector("#screen-dressup:not([hidden])");
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/clean-03-dressup.png` });

await page.click("#btn-dressup-play");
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

for (let i = 0; i < 10; i++) await pulse(220, 80);
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/clean-04-fpv-mid.png` });

for (let i = 0; i < 22; i++) {
  await page.keyboard.up("Space");
  await canvas.dispatchEvent("pointerup");
  await page.waitForTimeout(60);
  await canvas.dispatchEvent("pointerdown");
  await page.keyboard.down("Space");
  await page.waitForTimeout(240);
  await page.locator("#btn-shift-in").dispatchEvent("pointerdown");
}
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/clean-05-fpv-high.png` });

await browser.close();
console.log("captured");
