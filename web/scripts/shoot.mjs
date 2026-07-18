/* Screenshot pass: three widths, all four states. */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:3111";
const OUT = new URL("../../.claude/screens/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const widths = [
  { w: 375, h: 720, name: "375" },
  { w: 768, h: 900, name: "768" },
  { w: 1440, h: 960, name: "1440" },
];

const browser = await chromium.launch();
for (const { w, h, name } of widths) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(BASE, { waitUntil: "networkidle" });

  // State 1 — empty
  await page.screenshot({ path: `${OUT}s1-empty-${name}.png`, fullPage: true });

  // State 2 — filled (Chaucer specimen)
  await page.getByRole("button", { name: "Chaucer" }).click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}s2-filled-${name}.png`, fullPage: true });

  // State 3 — illuminated
  await page.getByRole("button", { name: "Illuminate" }).click();
  await page.waitForTimeout(1200); // let the wash settle
  await page.screenshot({ path: `${OUT}s3-lit-${name}.png`, fullPage: true });

  // Labels on
  await page.getByLabel("Show labels").check();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}s3-labels-${name}.png`, fullPage: true });
  await page.getByLabel("Show labels").uncheck();

  // Era slider to 1200
  await page.locator("#era-range").fill("12");
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}s3-era1200-${name}.png`, fullPage: true });
  await page.locator("#era-range").fill("21");

  // State 4 — word gloss (click a French word: "pilgrimage")
  const word = page.locator("button.w", { hasText: "pilgrimage" }).first();
  await word.click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}s4-gloss-${name}.png`, fullPage: false });

  await page.close();
}
await browser.close();
console.log("done", OUT);
