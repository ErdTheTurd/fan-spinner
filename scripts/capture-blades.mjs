import { chromium } from "playwright";
import { mkdirSync, copyFileSync } from "fs";

const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });
const base = "http://127.0.0.1:8765";

const save = {
  seenIntro: true,
  completedCreator: true,
  character: {
    name: "Pip", body: "round", skin: "warm",
    hairStyle: "bob", hairColor: "brown", eyes: "wide", mouth: "smile",
  },
  outfit: {
    top: "windbreaker", bottom: "jeans", hat: "backwards-cap",
    gloves: "bare", accessory: "sneakers",
  },
  bestScore: 500,
  unlocks: [
    "tee-rust", "shorts-teal", "none", "bare",
    "windbreaker", "jersey", "overalls-top", "jeans", "skirt-plaid",
    "backwards-cap", "scrunchie", "sneakers", "work",
  ],
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 960, height: 700 } });
await context.route("**/*", async (route) => {
  const url = route.request().url();
  if (/\.(js|css|txt)(\?|$)/.test(url)) {
    const u = new URL(url);
    u.searchParams.set("cb", String(Date.now()));
    await route.continue({ url: u.toString() });
  } else await route.continue();
});
const page = await context.newPage();
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));

await page.goto(base);
await page.evaluate((data) => {
  localStorage.clear();
  localStorage.setItem("fan-spinner-v6", JSON.stringify(data));
}, save);
await page.goto(base + "/?b=" + Date.now(), { waitUntil: "networkidle" });
await page.waitForSelector("#screen-menu:not([hidden])");
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");
await page.waitForTimeout(400);

const canvas = page.locator("#game-canvas");

async function regions() {
  return page.evaluate(() => {
    const c = document.getElementById("game-canvas");
    const ctx = c.getContext("2d");
    const w = c.width, h = c.height;
    const img = ctx.getImageData(0, 0, w, h).data;
    const sx = w / 384, sy = h / 216;
    function count(x0, y0, x1, y1) {
      let n = 0;
      for (let y = (y0 * sy) | 0; y < (y1 * sy) | 0; y += 3) {
        for (let x = (x0 * sx) | 0; x < (x1 * sx) | 0; x += 3) {
          const i = (y * w + x) * 4;
          const r = img[i], g = img[i + 1], b = img[i + 2];
          if (r < 140 && g < 110 && b < 90 && r > 40 && r > g && (r - b) > 12) n++;
        }
      }
      return n;
    }
    return {
      left: count(0, 10, 130, 130),
      right: count(254, 10, 384, 130),
      top: count(130, 0, 254, 55),
      score: 0,
    };
  }).then((r) => {
    r.score = Math.min(r.left, r.right, r.top);
    return r;
  });
}

async function waitGood(label, minScore = 200, tries = 60) {
  let best = null;
  let bestPath = null;
  for (let i = 0; i < tries; i++) {
    const r = await regions();
    if (!best || r.score > best.score) {
      best = r;
      await page.screenshot({ path: `${OUT}/_best_${label}.png` });
      bestPath = `${OUT}/_best_${label}.png`;
    }
    if (r.left > minScore && r.right > minScore && r.top > minScore) {
      console.log(label, "ok", r);
      return r;
    }
    await page.waitForTimeout(120);
  }
  console.log(label, "best", best);
  return best;
}

// Slow
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
await page.waitForTimeout(500);
await waitGood("slow", 400);
await page.screenshot({ path: `${OUT}/blade-slow.png` });

// Mid pulses
for (let i = 0; i < 12; i++) {
  await page.keyboard.up("Space");
  await canvas.dispatchEvent("pointerup");
  await page.waitForTimeout(50);
  await canvas.dispatchEvent("pointerdown");
  await page.keyboard.down("Space");
  await page.waitForTimeout(160);
  await page.locator("#btn-shift-in").dispatchEvent("pointerdown");
}
await waitGood("mid", 250);
await page.screenshot({ path: `${OUT}/blade-mid.png` });

// High
for (let i = 0; i < 20; i++) {
  await page.keyboard.up("Space");
  await canvas.dispatchEvent("pointerup");
  await page.waitForTimeout(40);
  await canvas.dispatchEvent("pointerdown");
  await page.keyboard.down("Space");
  await page.waitForTimeout(200);
  await page.locator("#btn-shift-in").dispatchEvent("pointerdown");
}
await waitGood("high", 200, 40);
await page.screenshot({ path: `${OUT}/blade-high.png` });

copyFileSync(`${OUT}/blade-slow.png`, `${OUT}/fpv-slow-blades.png`);
copyFileSync(`${OUT}/blade-mid.png`, `${OUT}/fpv-mid-blades.png`);
copyFileSync(`${OUT}/blade-high.png`, `${OUT}/fpv-high-blades.png`);

await browser.close();
