/* Hardening audit: axe, keyboard walkthrough, contrast, 50k stress, reduced motion. */
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const BASE = "http://localhost:3111";
const results = { axe: {}, keyboard: [], contrast: [], stress: {}, reducedMotion: {} };
const kb = (name, ok, detail = "") => results.keyboard.push({ name, ok, detail });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: "networkidle" });

/* ---------- axe: state 1 ---------- */
results.axe.empty = (await new AxeBuilder({ page }).analyze()).violations.map(
  (v) => `${v.id}(${v.impact}): ${v.nodes.length}`,
);

/* ---------- keyboard walkthrough ---------- */
// State 1→2: tab reaches textarea, type, specimen buttons reachable
await page.keyboard.press("Tab"); // theme toggle is first
await page.keyboard.press("Tab");
const first = await page.evaluate(() => document.activeElement?.tagName);
kb("Tab order reaches textarea after theme toggle", first === "TEXTAREA", first);
await page.getByRole("button", { name: "Chaucer" }).click();
await page.locator(".leaf-textarea").focus();
await page.keyboard.press("ControlOrMeta+Enter");
await page.waitForTimeout(900);
kb("Ctrl/Cmd+Enter illuminates", (await page.locator(".leaf-lit").count()) === 1);

/* axe: state 3 */
results.axe.illuminated = (await new AxeBuilder({ page }).analyze()).violations.map(
  (v) => `${v.id}(${v.impact}): ${v.nodes.length}`,
);

// State 3: word span keyboard activation
const firstWord = page.locator("button.w").first();
await firstWord.focus();
await page.keyboard.press("Enter");
await page.waitForTimeout(200);
kb("Enter opens gloss", (await page.locator(".word-gloss").count()) === 1);
kb(
  "aria-expanded set",
  (await firstWord.getAttribute("aria-expanded")) === "true",
);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);
kb("Esc closes gloss", (await page.locator(".word-gloss").count()) === 0);
kb(
  "focus returns to word",
  await page.evaluate(() => document.activeElement?.id === "w-0"),
  await page.evaluate(() => document.activeElement?.id),
);

// one popover at a time
await firstWord.click();
await page.locator("button.w").nth(3).click();
await page.waitForTimeout(150);
kb("one gloss at a time", (await page.locator(".word-gloss").count()) === 1);
await page.keyboard.press("Escape");

// slider: real range, arrows work, aria-valuetext
const slider = page.locator("#era-range");
await slider.focus();
await page.keyboard.press("ArrowDown");
await page.keyboard.press("ArrowDown");
const vt = await slider.getAttribute("aria-valuetext");
kb("slider aria-valuetext", /entered English by 1900/.test(vt ?? ""), vt ?? "");
const maxEra = await page.evaluate(() =>
  document.querySelector(".leaf-region")?.style.getPropertyValue("--max-era"),
);
kb("arrow keys drive --max-era", maxEra === "19", String(maxEra));
await slider.fill("21");

// labels toggle via keyboard
await page.getByLabel("Show labels").focus();
await page.keyboard.press("Space");
await page.waitForTimeout(150);
kb(
  "Space toggles labels",
  (await page.locator(".leaf-lit.with-labels").count()) === 1,
);
await page.keyboard.press("Space");

// composition segments focusable with text alternative
const seg = page.locator(".composition-seg").first();
await seg.focus();
const segLabel = await seg.getAttribute("aria-label");
kb("composition segment focusable + labeled", /Old English: \d+%/.test(segLabel ?? ""), segLabel ?? "");

// Edit text returns focus to textarea
await page.getByRole("button", { name: "Edit text" }).click();
await page.waitForTimeout(300);
kb(
  "Edit text restores textarea focus",
  await page.evaluate(() => document.activeElement?.classList.contains("leaf-textarea")),
);
kb(
  "content intact after edit return",
  await page.evaluate(() =>
    document.querySelector(".leaf-textarea").value.startsWith("When that April"),
  ),
);

/* ---------- contrast ---------- */
results.contrast = await page.evaluate(() => {
  const lum = (r, g, b) => {
    const f = (c) => {
      c /= 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [l1, l2] = [lum(...a), lum(...b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const mix = (fg, alpha, bg) => fg.map((c, i) => alpha * c + (1 - alpha) * bg[i]);
  const paper = [247, 243, 235];
  const ink = [26, 23, 20];
  const hues = {
    oe: [0, 114, 178],
    on: [86, 180, 233],
    fr: [213, 94, 0],
    la: [230, 159, 0],
    gr: [0, 158, 115],
    ot: [204, 121, 167],
  };
  const out = [];
  for (const [k, h] of Object.entries(hues)) {
    const tint = mix(h, 0.18, paper);
    out.push({ surface: `ink on 18% ${k} tint`, ratio: +ratio(ink, tint).toFixed(2) });
    const strong = mix(h, 0.38, paper);
    out.push({ surface: `ink on 38% ${k} highlight`, ratio: +ratio(ink, strong).toFixed(2) });
    const seg = mix(h, 0.42, paper);
    out.push({ surface: `ink on 42% ${k} strip`, ratio: +ratio(ink, seg).toFixed(2) });
  }
  const el = document.createElement("span");
  document.body.appendChild(el);
  const resolved = (cssVar) => {
    el.style.color = `var(${cssVar})`;
    const m = getComputedStyle(el).color.match(/[\d.]+/g).map(Number);
    // color-mix may return rgba over paper; composite if alpha present
    if (m.length === 4) return mix(m.slice(0, 3), m[3], paper);
    return m.slice(0, 3);
  };
  for (const v of ["--ink-60", "--madder"]) {
    out.push({ surface: `${v} on paper`, ratio: +ratio(resolved(v), paper).toFixed(2) });
  }
  el.remove();

  // ---- night leaf: dark tokens (values from app/tokens.css) ----
  const dPaper = [26, 22, 19]; // #1a1613
  const dInk = [236, 229, 216]; // #ece5d8
  const dMadder = [224, 112, 95]; // #e0705f
  for (const [k, h] of Object.entries(hues)) {
    out.push({
      surface: `dark: ink on 30% ${k} tint`,
      ratio: +ratio(dInk, mix(h, 0.3, dPaper)).toFixed(2),
    });
    out.push({
      surface: `dark: ink on 52% ${k} highlight`,
      ratio: +ratio(dInk, mix(h, 0.52, dPaper)).toFixed(2),
    });
    out.push({
      surface: `dark: ink on 42% ${k} strip`,
      ratio: +ratio(dInk, mix(h, 0.42, dPaper)).toFixed(2),
    });
  }
  out.push({ surface: "dark: madder on paper", ratio: +ratio(dMadder, dPaper).toFixed(2) });
  out.push({
    surface: "dark: ink-60 on paper",
    ratio: +ratio(mix(dInk, 0.66, dPaper), dPaper).toFixed(2),
  });
  return out;
});

/* ---------- 50k stress + cap ---------- */
{
  const words = new Array(50_000).fill("history language king castle philosophy").join(" ");
  // exactly 250k words? no: 50k entries * 5 words = 250k -> over cap. Build 49,990 words.
  const text = new Array(9_998).fill("history language king castle philosophy").join(" ");
  await page.locator(".leaf-textarea").fill(text);
  await page.waitForTimeout(300);
  const t0 = Date.now();
  await page.getByRole("button", { name: "Illuminate" }).click();
  await page.waitForSelector(".leaf-lit", { timeout: 30_000 });
  results.stress.firstPaintMs = Date.now() - t0;
  await page.waitForFunction(
    () => !document.querySelector(".leaf-region [aria-live]")?.textContent?.includes("Illuminating"),
    { timeout: 60_000 },
  );
  results.stress.fullRenderMs = Date.now() - t0;
  results.stress.wordButtons = await page.locator("button.w").count();
  // CSS locator: getByRole would enumerate 100k buttons
  await page.locator(".leaf-actions .paper-button").first().click();

  // over the cap
  const over = text + " " + new Array(20).fill("overflow words here now").join(" ");
  await page.locator(".leaf-textarea").fill(over);
  await page.waitForTimeout(400);
  results.stress.capNoteShown = (await page.locator(".margin-warn").count()) >= 1;
  results.stress.buttonDisabled = await page.locator(".paper-button").isDisabled();
  void words;
}

/* ---------- reduced motion ---------- */
{
  const rmCtx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(BASE, { waitUntil: "networkidle" });
  await rmPage.getByRole("button", { name: "Chaucer" }).click();
  await rmPage.getByRole("button", { name: "Illuminate" }).click();
  await rmPage.waitForSelector(".leaf-lit");
  results.reducedMotion = await rmPage.evaluate(() => {
    const w = document.querySelector("button.w");
    const cs = getComputedStyle(w);
    const leaf = getComputedStyle(document.querySelector(".leaf-lit"));
    return {
      wordAnimation: cs.animationName,
      wordTransition: cs.transitionDuration,
      leafAnimation: `${leaf.animationName} ${leaf.animationDuration}`,
    };
  });
  await rmPage.close();
}

console.log(JSON.stringify(results, null, 1));
await browser.close();
