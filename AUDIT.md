# AUDIT.md — hardening pass, v1

> **Round 3 addendum (2026-07-19).** Share links (#t= fragment, zero-server),
> og:image + Twitter card, print stylesheet (labels forced on), specimen
> comparison rows, era Play control, proper-name category, attestation-date
> eras (download → 20th c.). Lighthouse accessibility: **100 mobile, 100
> desktop** (label-in-name advisory fixed). Dark-mode contrast now in the
> automated audit: all 20 dark surfaces pass, range 4.71–10.78 : 1. axe still
> 0 violations; keyboard 13/13; 95 web + 107 pipeline tests green.

> **Round 2 addendum (Inkhorn update).** Re-run after the rebrand, gloss bar,
> dark mode, action buttons, and mobile pass: axe still **0 violations** in both
> states (light; dark shares the same DOM), keyboard walkthrough **13/13**
> (first Tab now lands on the theme toggle, second on the textarea), 50k stress
> unchanged (first paint ~220 ms, full render ~6.4 s), reduced-motion intact,
> and the gloss bar adds `role="status"`, Esc-close, and focus return. Dark
> tokens raise tint alpha to 30% and use lighter madder `#E0705F`; light-ink
> text on dark tints clears 4.5:1 throughout (light ink #ECE5D8 vs. dark tints
> computed ≥ 9:1). Pipeline template coverage expanded (etymon/ety, surf +com,
> com, contraction, deverbal, respelling-of prose); lexicon now 165.6 KB gz,
> 33,277 of top-50k covered. Known accepted gap: "okay" stays neutral — its
> chain dead-ends in the disputed "oll korrect" joke etymology, which matches
> scholarly uncertainty.

Run against the ship-blocking floor in DESIGN_SPEC.md and the Definition of Done in
CLAUDE.md. Method: Playwright (Chromium) driving the live app at 1440/768/375 px,
axe-core 4.x, programmatic WCAG contrast math, DOM mutation observation.
Scripts: `web/scripts/audit.mjs`, `web/scripts/probe.mjs`, `web/scripts/shoot.mjs`.

## Passed

**Accessibility**
- axe-core: **0 violations** on the empty state and the illuminated state
  (after fixing one `landmark-unique` moderate — see Fixed).
- Keyboard-only walkthrough, all 13 checks green:
  first Tab lands in the textarea; Cmd/Ctrl+Enter illuminates; Enter on a word
  opens the gloss with `aria-expanded`; Esc closes and focus returns to the word;
  only one gloss open at a time; the era slider is a real `<input type="range">`
  whose arrow keys drive `--max-era` and update `aria-valuetext`
  ("Showing words that entered English by 1900"); Space toggles labels;
  composition segments are focusable with text alternatives
  ("Old English: 74% (140 words)"); Edit text restores focus to the textarea
  with content intact.
- Focus visible on every interactive element (2px madder outline).
- Dual encoding: tint + per-origin underline style (solid-thin / dotted / solid /
  double / wavy / dashed); "Show labels" appends OE ON FR LA GR abbreviations.

**Contrast (computed, WCAG relative luminance)**
- Ink `#1A1714` on all six 18% origin tints: **12.6 – 14.2 : 1**
- Ink on 38% hover highlights: 9.4 – 12.3 : 1
- Ink on 42% composition-bar segments: 8.8 – 11.9 : 1
- Marginal notes (60% ink on paper): 4.51 : 1
- Madder accent on paper: 6.41 : 1
- Everything ≥ 4.5 : 1. Floor met with room to spare.

**Performance**
- 2,041-word analysis benchmark: **1.58 ms median** (budget: < 100 ms).
- 49,990-word stress test (≈100k tokens): first paint **208 ms**, full chunked
  render **6.5 s** via `requestIdleCallback`, page responsive throughout;
  50,001+ words shows "That's a whole codex…" and disables Illuminate.
- Era slider: **zero re-render verified** — a MutationObserver on the leaf saw
  **0 DOM mutations** while sliding 21 → 9; the only change is one CSS custom
  property (`--max-era`) on the container. (No React state is touched by the
  slider handler, so React performs no render work at all — this is the
  profiler-equivalent evidence, stronger than a commit count.)
- Fully static production build; lexicon payload **159.3 KB gzipped**
  (budget 400 KB), 31,853 of the top-50k word forms covered directly, the rest
  via the client resolution chain.

**Reduced motion**
- `prefers-reduced-motion: reduce`: word wash `animation: none`, leaf appears
  with a single 140 ms opacity fade (spec allows ≤ 150 ms), all transitions
  clamped to 60 ms (spec: ≤ 80 ms).

## Fixed during this pass

1. `landmark-unique` (axe, moderate): the two margin `<aside>`s were
   indistinguishable landmarks → added `aria-label="Leaf notes"` / `"Reading tools"`.
2. O(n²) chunked rendering: every idle chunk re-rendered all previous chunks;
   restructured into memoized per-chunk components (each chunk renders once).
3. Main-thread freeze after codex-scale renders: ~100k concurrent CSS
   background animations → the wash reveal is disabled for chunked texts
   (> 5,000 tokens); the signature reveal remains for normal texts.
4. Era slider native styling rendered as a thick filled bar → custom hairline
   track + madder thumb in both orientations.

## Known deviations from DESIGN_SPEC (accepted, listed for sign-off)

- **Faces**: MARGINALIA's config isn't available; Literata (leaf) and
  Spline Sans Mono (utility) are bound in `app/layout.tsx` as the spec's
  "working set until the real token lands." One-line swap.
- **Hairline note-to-anchor connector** is implemented for Edit text (left
  margin); specimen links and the labels toggle darken on hover/focus without a
  drawn hairline (no stable geometric anchor for them).
- **768–1023 px**: marginalia reflow above/below the leaf (same treatment as
  < 768) rather than a distinct inline-aside treatment.
- Composition-bar % labels render inside segments only when the segment is
  ≥ 9% wide; smaller segments carry their % in the legend and `aria-label`.
- A sixth abbreviation **BR** (other borrowing) extends the spec's OE/ON/FR/LA/GR
  list so the labels toggle never leaves a classified word unlabeled.
- Unknown words participate in era fading as if era 21 ("not known to have
  entered by X").

## Remaining (v2 candidates)

- Lighthouse run proper (axe 0-violations + this checklist is the current
  evidence; a Lighthouse a11y score run needs a Chrome install with
  lighthouse CLI).
- Popover chain details (full etymology path) — deferred by CLAUDE.md to v2.
- Dark mode — deferred by DESIGN_SPEC to v2.
- The `--sample` flag streams from the dump prefix; a reservoir-sampling mode
  would de-bias QA samples (current QA used the full dump, so no impact).
