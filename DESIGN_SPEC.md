# DESIGN_SPEC.md — The Insertion Space

Scope: the single page of the Etymological X-Ray, centered on the text input/output area. This spec is binding; deviations require sign-off.

## Concept

The page belongs to the MARGINALIA universe: a computational manuscript where margins annotate themselves. The insertion space is the manuscript's open leaf. The user's text is the hero — there is no dashboard chrome, no cards, no hero banner. One leaf, one act: text goes in plain, and is returned *illuminated*, in the medieval-manuscript sense. The signature moment of the whole product is the transformation itself: on submit, color washes through the text word by word in reading order, like pigment taking to the page — governed by the motion rules in the Tokens section. Under `prefers-reduced-motion`, the rendered state appears instantly.

## The one component, four states

The input and the output are the same region, transforming in place. No side-by-side panes (wastes half the viewport, dies on mobile), no live highlighting while typing (a contenteditable caret/paste/IME/screen-reader minefield with zero payoff — analysis is instant anyway).

**State 1 — Empty (invitation).** A generous textarea styled as a blank leaf, placeholder: "Paste any English text." Below it, three specimen links styled as marginal annotations: *Gettysburg Address · Chaucer · a press release*. Clicking one fills the textarea (does not auto-run) so the user always performs the illuminating act. Primary action, bottom right of the leaf: a button labeled **Illuminate**.

**State 2 — Filled.** Same leaf, user text present, live word count in the margin (11px utility face). Cmd/Ctrl+Enter triggers Illuminate. Over 50,000 tokens: inline margin note "That's a whole codex — 50,000 words is the limit for now," button disabled.

**State 3 — Illuminated (the payoff).** The textarea is replaced in place by a read-only rendered leaf: same text, same position, now typeset. Word spans get a soft background tint AND an origin-specific underline treatment (dual encoding, non-negotiable): e.g. Old English none/solid-thin, Norse dotted, French solid, Latin double, Greek wavy, other dashed. Above the leaf, a slim **composition bar** — one horizontal strip of proportional colored segments with percentage labels, functioning as both stat and legend (hovering a segment highlights those words on the leaf). In the right margin, vertical and quiet: the **era slider** (labeled "Words that entered English by…", ticks 900–present) and a **Show labels** toggle that appends small-caps origin abbreviations (OE, ON, FR, LA, GR) after each word for the color-blind, the printing, and the curious. Escape hatch top-left of the leaf, styled as a marginal note: **Edit text** — returns to State 2 with content intact, focus restored to the textarea.

**State 4 — Word detail.** Click or Enter on any word span (spans are buttons, `aria-expanded`) opens an anchored popover styled as a marginal gloss: the word, origin family in full ("from Old French"), approximate era ("entered English c. 13th century"), confidence note when the low-confidence flag is set ("attribution uncertain"). One popover open at a time; Esc closes; focus returns to the word.

Unknown/proper-noun tokens: neutral ink, no underline, popover says "No etymology on record."

## Tokens — inherited from the MARGINALIA system

This app is a sibling of the MARGINALIA portfolio and inherits its design language. Where MARGINALIA's `tailwind.config.ts` token file is available, import it directly and derive everything from it; the values below are the working set until then, named in MARGINALIA's own vocabulary.

- Surfaces: parchment paper (warm cream, `#F7F3EB` placeholder until the real token lands); ink `#1A1714`. Dark mode deferred to v2.
- Interface accent: madder red for links and the active slider thumb, used exactly as MARGINALIA uses it — underline offset 3px, underline thickens 1px→2px on hover, no color flash.
- Origin hues are a DATA layer, deliberately outside the brand palette: Okabe–Ito derived, colorblind-safe, applied as ~18% tints behind full-contrast ink — Old English `#0072B2`, Norse `#56B4E9`, French `#D55E00`, Latin `#E69F00`, Greek `#009E73`, Other `#CC79A7`. Rationale: six simultaneously distinguishable, colorblind-safe categorical hues is a perceptual requirement no two-color manuscript palette can meet; framing them as "pigments applied to the page" keeps them inside the metaphor. Ink stays `#1A1714` on every tint — never colored text.
- Type: pull the display and body faces from the MARGINALIA config (the leaf is set in the body serif at 19–21px/1.7 — it is for reading); tabular utility face for margins, counts, and OE/ON/FR/LA/GR abbreviations. All faces referenced only via the tokens file so a one-line swap restyles everything.
- Components follow MARGINALIA's existing rules: paper buttons (1px ink rule, hover raises 1px, active presses flat) — Illuminate is the page's one paper button; marginal notes rest at 60% ink and darken on hover/focus of their anchor with a hairline connecting the two — Edit text, specimen links, and the labels toggle are all marginal notes; the word-gloss popover is a footnote: dagger behavior, focus returns to its anchor on close.
- Motion is ink, not energy: the illumination reveal is a draw-on/settle (color washes through in reading order, 400–700 ms total, ease-out `cubic-bezier(0.22, 1, 0.36, 1)`), plays once, never on re-entry. No bounce anywhere in the reading flow. Reduced motion: instant state, ≤150 ms opacity fade.
- Layout: single centered column, max 68ch — a manuscript measure, not an app container. Live margins on both sides at ≥1024px, where the slider, toggle, and notes live; 768–1023px, marginalia become inline asides; below 768px they reflow above/below the leaf and the slider goes horizontal.
- One aesthetic risk, spent here: all interface furniture except Illuminate is typeset as marginalia — no boxes, no cards, no toolbar. Keep everything around it quiet so the risk reads as intent.

## Microcopy register

Sentence case, active voice, manuscript vocabulary used sparingly (Illuminate, leaf, gloss — and no others). The action keeps its name through the flow: pressing **Illuminate** yields the illuminated leaf. Errors direct, never apologize: "Couldn't read that — try plain text without formatting."

## Accessibility floor (ship-blocking)

Keyboard path covers every action. Focus visible always. Slider is a real `<input type="range">` with `aria-valuetext` ("Showing words that entered English by 1400"). Composition bar segments have text alternatives. Contrast ≥ 4.5:1 on all tints. Reduced motion: no stagger, no transitions above 80 ms.
