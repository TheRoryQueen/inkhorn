# PROMPTS.md — Paste these into Claude Code, in order

Setup: make an empty folder, `git init`, drop CLAUDE.md and DESIGN_SPEC.md in the root, run `claude`. One prompt per session where possible; run `/clear` between sessions. Start prompts 1 and 2 in **plan mode** (Shift+Tab) and approve the plan before it writes code.

---

## Prompt 1 — Scaffold + backend pipeline (plan mode first)

> Read CLAUDE.md fully. Scaffold the monorepo exactly as specified: /pipeline (Python 3.11, ruff, pytest) and /web (Next.js App Router, TypeScript strict, Tailwind, vitest). Then build the pipeline: (1) a streaming downloader/parser for the kaikki.org English Wiktionary JSONL extraction that never holds the full file in memory and supports --sample N; (2) the etymology-chain classifier per CLAUDE.md's origin/era rules, table-driven and unit-tested — spawn a subagent to write the test tables (at least 60 cases covering inherited-OE, Norse, Anglo-Norman vs. Old French, direct Latin, Greek-via-Latin, doublets, and missing-etymology entries) while you implement the classifier; (3) the SQLite writer using the schema in CLAUDE.md; (4) a validate.py that prints origin distribution stats and 100 random classified words for human review. First present me your plan including the exact kaikki fields you will rely on. Do not start the full-dump run; end by running the pipeline on --sample 10000 and showing me validate.py output.

**Your job after it finishes:** eyeball the 100 sampled words against Wiktionary. You are the QA layer. Then tell it to run the full dump.

---

## Prompt 2 — Lexicon export + analysis engine (plan mode first)

> Read CLAUDE.md. Build (1) /pipeline/export.py: select the top 50,000 lemmas by the frequency list at [path], emit the packed-code lexicon JSON exactly as specified in CLAUDE.md, gzip it, and print the final payload size — fail the build if it exceeds 400 KB gzipped; (2) /web/lib/analyze.ts as pure DOM-free functions: the single-pass tokenizer that preserves whitespace/punctuation spans, and the constant-attempt resolution chain (exact match → suffix-strip rules → Latinate-suffix heuristic → unknown) from CLAUDE.md. Use two subagents in parallel: one writing vitest suites for the tokenizer (unicode punctuation, hyphenation, curly apostrophes, numbers) and one for the resolver (irregulars that SHOULD fail in v1, suffix restoration like "running"→"run", "cities"→"city"). Show me benchmark output: analyze a 2,000-word text and report milliseconds; it must be well under 100 ms.

---

## Prompt 3 — The insertion space (the frontend she cares about)

> Read DESIGN_SPEC.md in full, twice. Build the single page and the four-state insertion component exactly as specified: textarea leaf → Illuminate → in-place rendered leaf with the staggered color-wash reveal (respecting prefers-reduced-motion), composition bar with hover-highlight, the CSS-variable era slider from CLAUDE.md (verify zero re-render on slide using the React profiler and tell me the result), Show-labels toggle, Edit-text return path with focus restoration, and the word-gloss popover with full keyboard support. Use the provisional tokens in DESIGN_SPEC.md; put every color and type decision in one tokens file so the MARGINALIA system can replace them in a single edit. Wire the three specimen texts from /web/content/specimens/. Then take screenshots at 375px, 768px, and 1440px, critique your own build against DESIGN_SPEC.md section by section, list every deviation, and fix them before showing me.

---

## Prompt 4 — Hardening pass

> Run an accessibility and performance audit against the ship-blocking floor in DESIGN_SPEC.md and the Definition of Done in CLAUDE.md: keyboard-only walkthrough of all four states, axe/Lighthouse a11y ≥ 95, contrast check on every tint, 50,000-token stress test with chunked rendering, reduced-motion verification. Spawn subagents to fix independent findings in parallel. Produce AUDIT.md summarizing what passed, what you fixed, and what remains.

---

## Standing habits

- If Claude Code proposes changing an architecture decision from CLAUDE.md, the answer is "propose it in writing, don't build it."
- Commit after every green test run. Never let it batch a day of work into one commit.
- When output looks wrong, paste the symptom, not a guess at the cause.
