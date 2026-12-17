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
const context = await browser.newContext({
  viewport: { width: 960, height: 900 },
});
await context.route("**/*", async (route) => {
  await route.continue({
    headers: {
      ...route.request().headers(),
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
    },
  });
});
const page = await context.newPage();
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));

await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.goto(base + "/?t=" + Date.now(), { waitUntil: "networkidle" });
await page.waitForSelector("#app:not([hidden])", { timeout: 30000 });
await page.waitForSelector("#screen-intro:not([hidden])");
await page.waitForTimeout(700);
await page.screenshot({ path: `${OUT}/hm-intro-1.png` });
await page.click("#btn-intro-next");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/hm-intro-2.png` });
await page.click("#btn-intro-next");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/hm-intro-3.png` });
await page.click("#btn-intro-next");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/hm-intro-4.png` });

await page.click("#btn-intro-next");
await page.waitForSelector("#screen-creator:not([hidden])", { timeout: 10000 }).catch(() => {});
if ((await page.locator("#screen-creator:not([hidden])").count()) === 0) {
  await page.evaluate((data) => {
    localStorage.setItem(
      "fan-spinner-v6",
      JSON.stringify({ ...data, seenIntro: true, completedCreator: false })
    );
  }, save);
  await page.goto(base + "/?c=" + Date.now(), { waitUntil: "networkidle" });
  await page.waitForSelector("#screen-intro:not([hidden])");
  await page.click("#btn-skip-intro");
  await page.waitForSelector("#screen-creator:not([hidden])");
}
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/hm-creator.png` });

await page.evaluate((data) => {
  localStorage.setItem(
    "fan-spinner-v6",
    JSON.stringify({ ...data, seenIntro: true, completedCreator: true })
  );
}, save);
await page.goto(base + "/?d=" + Date.now(), { waitUntil: "networkidle" });
await page.waitForSelector("#screen-menu:not([hidden])", { timeout: 30000 });
await page.click("#btn-menu-dress");
await page.waitForSelector("#screen-dressup:not([hidden])");
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/hm-dressup.png` });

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

for (let i = 0; i < 12; i++) await pulse(220, 70);
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/hm-fpv-mid.png` });

for (let i = 0; i < 24; i++) {
  await page.keyboard.up("Space");
  await canvas.dispatchEvent("pointerup");
  await page.waitForTimeout(50);
  await canvas.dispatchEvent("pointerdown");
  await page.keyboard.down("Space");
  await page.waitForTimeout(230);
  await page.locator("#btn-shift-in").dispatchEvent("pointerdown");
}
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/hm-fpv-high.png` });

await browser.close();
console.log("captured");
