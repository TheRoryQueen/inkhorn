# CLAUDE.md — Etymological X-Ray

You are building the Etymological X-Ray: a web app where pasted English text is rendered with every word color-coded by language of origin (Old English, Norse, French, Latin, Greek, other borrowings), with a composition bar and an era slider that fades out words that entered English after a chosen century.

This file is the source of truth. If a request conflicts with it, ask before proceeding.

## Architecture (decided — do not redesign)

Two packages in one repo:

```
/pipeline        Python 3.11+. Offline ETL: kaikki.org Wiktionary dump → classify → SQLite → export
/web             Next.js (App Router, TypeScript, Tailwind). Static app, no runtime server for v1
/web/public/data lexicon.json.gz — the exported client lexicon (build artifact, git-ignored)
```

v1 is fully static: the frontend bundles a compact lexicon of the ~50,000 most frequent English lemmas and does all analysis client-side. There is no runtime backend in v1. Do not add one.

### Lexicon encoding (decided)

Export format is a single JSON object mapping lowercase lemma → packed code string:

```
{ "language": "f13", "king": "e09", "algebra": "b16a", ... }
```

- char 1: origin — `e` old_english, `n` norse, `f` french, `l` latin, `g` greek, `b` other-borrowing
- chars 2–3: era of entry, century as two digits (e.g. `09`, `14`)
- optional char 4: low-confidence flag `a`

Rationale: O(1) Map lookup per token, memory ≈ data size (a trie in JS costs ~10x in pointer overhead for no asymptotic win at our key lengths), and the packed string cuts payload ~70% vs. objects. Target ≤ 400 KB gzipped. Full chain details (for the word popover) are NOT bundled; v1 popover shows origin + era only, with chain data deferred to v2.

### Client analysis (decided)

1. Tokenize in a single regex pass, preserving whitespace/punctuation as pass-through spans. O(n).
2. Per word token, constant-time resolution chain: exact lowercase match → suffix-strip attempts (s, es, ed, ing, ly, er, est, tion→t/te, plus doubling/e-restoration rules) → Latinate-suffix heuristic (-tion, -ity, -ous, -ate → `l`, low confidence) → unknown (neutral). Never more than a fixed number of attempts per token: overall O(n) time, O(1) extra space beyond the lexicon.
3. Texts over 5,000 tokens: render in chunks via requestIdleCallback. Hard cap 50,000 tokens with a friendly notice.

### Era slider (decided)

Zero re-render on slide. Each word span carries `style="--era: 14"`. The container carries `--max-era`, updated by the slider (one style write per input event). Opacity is computed in CSS: `opacity: clamp(0.08, calc(var(--max-era) - var(--era) + 1), 1)` with a CSS transition. If a target browser mishandles calc-in-clamp for opacity, fall back to 12 pre-generated container classes (`era-lt-10` … `era-lt-21`) with generated attribute-selector rules. Either way: O(1) JavaScript per slider tick.

## Hard rules

- Never load the full Wiktionary dump into memory. Stream-parse JSONL line by line.
- Every pipeline stage is resumable and has a `--sample N` flag for fast iteration.
- No runtime LLM calls. No external API calls from the client. No analytics in v1.
- No `contenteditable`. Input is a textarea; rendered output is a read-only view (see DESIGN_SPEC.md).
- No localStorage/sessionStorage anywhere.
- Accessibility floor: color is never the only encoding (tint + underline style dual-encode origin; a "Show labels" toggle adds inline abbreviations). Visible keyboard focus. `prefers-reduced-motion` disables the reveal animation. Contrast ≥ 4.5:1 for all text.
- Attribution: Wiktionary-derived data is CC BY-SA; footer and README must credit it.

## Conventions

- Python: type hints everywhere, pytest, ruff. Classification rules must have table-driven unit tests (input chain → expected origin/era).
- TypeScript: strict mode. No `any`. Analysis logic lives in pure functions in `/web/lib/analyze.ts` with unit tests (vitest) — it must be testable without the DOM.
- Commit after every working increment, imperative mood messages.
- When a task has independent parts (e.g. pipeline tests and frontend tests), use subagents to parallelize; keep the main thread for integration.
- Before styling any UI, read DESIGN_SPEC.md in full and follow it exactly.

## Definition of done, v1

Paste → press Illuminate → colored text renders < 1 s for a 2,000-word input; composition bar and era slider work; three demo texts load instantly; labels toggle works; keyboard-only operation possible; Lighthouse a11y ≥ 95; repo README explains the pipeline.
