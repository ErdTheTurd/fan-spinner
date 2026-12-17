import { chromium } from "playwright";
import { mkdirSync, copyFileSync } from "fs";
const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });
const base = "http://127.0.0.1:8765";
const SCALE = 2; // integer native scale for crisp captures
const save = {
  seenIntro: true, completedCreator: true,
  character: { name: "Pip", body: "round", skin: "warm", hairStyle: "bob", hairColor: "brown", eyes: "wide", mouth: "smile" },
  outfit: { top: "windbreaker", bottom: "jeans", hat: "backwards-cap", gloves: "bare", accessory: "sneakers" },
  bestScore: 500,
  unlocks: ["tee-rust","shorts-teal","none","bare","windbreaker","jersey","overalls-top","jeans","skirt-plaid","backwards-cap","scrunchie","sneakers","work"],
};
const ALL_FINGERS = {
  KeyA: true, KeyS: true, KeyD: true, KeyF: true,
  KeyJ: true, KeyK: true, KeyL: true, Semicolon: true,
};
const PARTIAL_FINGERS = {
  KeyA: true, KeyS: false, KeyD: true, KeyF: false,
  KeyJ: true, KeyK: false, KeyL: false, Semicolon: false,
};
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 384 * SCALE + 80, height: 216 * SCALE + 120 },
  deviceScaleFactor: 1,
});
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
console.log("hooks", await page.evaluate(async () => {
  const t = await (await fetch("/js/game.js?cb="+Date.now())).text();
  return {
    freeze: t.includes("__fanFreeze"),
    pitch: t.includes("drawPitchedBlade"),
    ceil: t.includes("drawPopcornCeiling"),
  };
}));
await page.click("#btn-menu-play");
await page.waitForSelector("#screen-game:not([hidden])");
await page.waitForTimeout(400);

async function pose(a, o, gripPos, fingerMap) {
  await page.evaluate(([ang, om, gp, fm]) => {
    window.__fanFreeze = true;
    window.__fanAngle = ang;
    window.__fanOmega = om;
    window.__fanGripPos = gp;
    window.__fanFingers = fm;
  }, [a, o, gripPos, fingerMap]);
  await page.waitForTimeout(300);
  return page.evaluate(() => ({
    a: window.__fanAngle,
    o: window.__fanOmega,
    g: window.__fanGripPos,
    f: window.__fanFingers,
    size: (() => {
      const c = document.getElementById("game-canvas");
      return { w: c.width, h: c.height, sw: c.style.width, sh: c.style.height };
    })(),
  }));
}

async function shot(name) {
  const canvas = page.locator("#game-canvas");
  await canvas.screenshot({ path: `${OUT}/${name}.png` });
}

console.log("slow", await pose(0, 0.4, 0.35, ALL_FINGERS));
await shot("crisp-slow");

console.log("mid", await pose(0.55, 1.6, 0.4, ALL_FINGERS));
await shot("crisp-mid");

console.log("high", await pose(0.9, 4.5, 0.45, ALL_FINGERS));
await shot("crisp-high");

console.log("slip", await pose(0.6, 3.2, 0.78, PARTIAL_FINGERS));
await shot("crisp-slip");

copyFileSync(`${OUT}/crisp-slow.png`, `${OUT}/fpv-slow-blades.png`);
copyFileSync(`${OUT}/crisp-mid.png`, `${OUT}/fpv-mid-blades.png`);
copyFileSync(`${OUT}/crisp-high.png`, `${OUT}/fpv-high-blades.png`);
copyFileSync(`${OUT}/crisp-slip.png`, `${OUT}/fpv-mid-slip.png`);
await browser.close();
console.log("done");
