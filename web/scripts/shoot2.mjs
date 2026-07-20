/* Round-2 screenshots: rebrand, gloss bar, dark mode, mobile. */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:3111";
const OUT = decodeURIComponent(new URL("../../.claude/screens/", import.meta.url).pathname);
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function run(name, { width, height, dark }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    colorScheme: dark ? "dark" : "light",
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.screenshot({ path: `${OUT}r2-${name}-empty.png`, fullPage: false });
  await page.getByRole("button", { name: "Chaucer" }).click();
  await page.getByRole("button", { name: "Illuminate" }).click();
  await page.waitForTimeout(1100);
  await page.locator("button.w", { hasText: "pilgrimage" }).first().click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}r2-${name}-gloss.png`, fullPage: false });
  await ctx.close();
}

await run("light-1440", { width: 1440, height: 960, dark: false });
await run("dark-1440", { width: 1440, height: 960, dark: true });
await run("light-375", { width: 375, height: 780, dark: false });
await run("dark-375", { width: 375, height: 780, dark: true });
await browser.close();
console.log("done");
