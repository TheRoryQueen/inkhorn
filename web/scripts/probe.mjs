/* DOM probe: verify tints/data-o on rendered words + React re-render count on slide. */
import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
await page.goto("http://localhost:3111", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Chaucer" }).click();
await page.getByRole("button", { name: "Illuminate" }).click();
await page.waitForTimeout(1100);

const words = await page.evaluate(() => {
  return [...document.querySelectorAll("button.w")].slice(0, 14).map((b) => ({
    t: b.textContent,
    o: b.dataset.o,
    bg: getComputedStyle(b).backgroundColor,
    anim: getComputedStyle(b).animationName,
    delay: b.style.getPropertyValue("--d"),
  }));
});
console.table(words);

// zero re-render check: count React commits while sliding
const commits = await page.evaluate(async () => {
  let mutations = 0;
  const leaf = document.querySelector(".leaf-text");
  const mo = new MutationObserver((m) => (mutations += m.length));
  mo.observe(leaf, { childList: true, subtree: true, attributes: true, characterData: true });
  const slider = document.querySelector("#era-range");
  const setVal = (v) => {
    const proto = Object.getPrototypeOf(slider);
    Object.getOwnPropertyDescriptor(proto, "value").set.call(slider, String(v));
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  };
  for (let v = 21; v >= 9; v--) setVal(v);
  await new Promise((r) => setTimeout(r, 300));
  mo.disconnect();
  return {
    leafMutations: mutations,
    maxEra: document.querySelector(".leaf-region").style.getPropertyValue("--max-era"),
  };
});
console.log("slide 21→9:", JSON.stringify(commits));
await browser.close();
