import { chromium } from "playwright";
import { mkdirSync, copyFileSync } from "fs";
const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });
const base = "http://127.0.0.1:8765";
const save = {
  seenIntro: true, completedCreator: true,
  character: { name: "Pip", body: "round", skin: "warm", hairStyle: "bob", hairColor: "brown", eyes: "wide", mouth: "smile" },
  outfit: { top: "windbreaker", bottom: "jeans", hat: "backwards-cap", gloves: "bare", accessory: "sneakers" },
  bestScore: 500,
  unlocks: ["tee-rust","shorts-teal","none","bare","windbreaker","jersey","overalls-top","jeans","skirt-plaid","backwards-cap","scrunchie","sneakers","work"],
};
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 960, height: 700 } });
await context.route("**/*", async (route) => {
  const url = route.request().url();
  if (/\.(js|css|txt)(\?|$)/.test(url)) {
    const u = new URL(url); u.searchParams.set("cb", String(Date.now()));
    await route.continue({ url: u.toString() });
  } else await route.continue();
});
const page = await context.newPage();
page.on("pageerror", (e) => console.error("PAGEERROR", e.message));
await page.goto(base);
await page.evaluate((d) => { localStorage.clear(); localStorage.setItem("fan-spinner-v6", JSON.stringify(d)); }, save);
await page.goto(base + "/?e=" + Date.now(), { waitUntil: "networkidle" });
await page.waitForSelector("#screen-menu:not([hidden])");
console.log("freeze", await page.evaluate(async () => (await (await fetch("/js/game.js?cb="+Date.now())).text()).includes("__fanFreeze")));
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");
await page.waitForTimeout(500);
const canvas = page.locator("#game-canvas");
await canvas.dispatchEvent("pointerdown");
await page.keyboard.down("Space");
await page.waitForTimeout(300);

async function pose(a, o) {
  await page.evaluate(([ang, om]) => {
    window.__fanFreeze = true;
    window.__fanAngle = ang;
    window.__fanOmega = om;
  }, [a, o]);
  await page.waitForTimeout(200);
  return page.evaluate(() => ({ a: window.__fanAngle, o: window.__fanOmega, f: window.__fanFreeze }));
}

console.log("slow", await pose(0, 0.4));
await page.screenshot({ path: `${OUT}/edge-slow.png` });

console.log("mid", await pose(0.4, 1.6));
await page.screenshot({ path: `${OUT}/edge-mid.png` });

console.log("high", await pose(0.85, 4.5));
await page.screenshot({ path: `${OUT}/edge-high.png` });

copyFileSync(`${OUT}/edge-slow.png`, `${OUT}/fpv-slow-blades.png`);
copyFileSync(`${OUT}/edge-mid.png`, `${OUT}/fpv-mid-blades.png`);
copyFileSync(`${OUT}/edge-high.png`, `${OUT}/fpv-high-blades.png`);
await browser.close();
