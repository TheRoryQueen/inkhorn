# Etymological X-Ray

Paste any English text and see every word color-coded by its language of origin —
Old English, Norse, French, Latin, Greek, other borrowings — with a composition
bar and an era slider that fades out words that entered English after a chosen
century.

Fully static v1: the frontend ships a compact packed lexicon and does all
analysis client-side. No runtime backend, no external calls, no analytics.

## Repository layout

```
/pipeline        Python 3.11+ offline ETL: kaikki.org Wiktionary dump → classify → SQLite → export
/web             Next.js (App Router, TypeScript strict, Tailwind). Static app.
/web/public/data lexicon.json.gz — exported client lexicon (build artifact, git-ignored)
```

## The pipeline

Five stages, each resumable, each with `--sample N` for fast iteration. The
Wiktionary dump is never held in memory — it is stream-parsed line by line.

1. **download** — `python -m xray_pipeline.download --out data/kaikki-en.jsonl.gz`
   Resumable (HTTP Range) download of the kaikki.org English extraction (~500 MB gz).
2. **ingest** — `python -m xray_pipeline.ingest --input data/kaikki-en.jsonl.gz --db data/xray.db`
   Streams entries; keeps English lemmas (proper nouns and phrases skipped);
   records inflected forms ("has" → "have") in a `forms` table; classifies via
   the etymology-template chain, English-internal morphology (suffix/prefix/
   surface-analysis templates resolve to their base word after the main pass),
   or a low-confidence regex fallback over the prose etymology.
3. **validate** — `python -m xray_pipeline.validate --db data/xray.db`
   Origin/era/confidence distributions plus 100 random words for human review.
4. **export** — `python -m xray_pipeline.export --db data/xray.db --freq data/en_50k.txt --out ../web/public/data/lexicon.json.gz`
   Takes the top-50k word forms by frequency, collapses per-POS rows
   (majority origin; function-word POS breaks ties), resolves missing forms via
   the `forms` table and derivational suffixes, and emits the packed lexicon:
   `{"language": "f13", "king": "e09", ...}` — origin char + century + optional
   low-confidence flag. Fails the build if the gzip exceeds 400 KB (currently ~160 KB).

### Classification rules (summary)

The donor chain is read from the ordered `etymology_templates` (`inh`/`bor`/`der`…,
cognates ignored). A chain that never leaves en → enm → ang is **Old English**.
Otherwise, within the first four deduped hops, the shallowest of {Greek, exotic}
wins — so *philosophy* (Greek via French and Latin) is **Greek**, while *algebra*
(Arabic before anything else) is **other borrowing** — and otherwise the first
donor decides: Old Norse → **Norse**; Anglo-Norman/Old French/French → **French**
(Latin *behind* French does not flip it: *beef* stays French); Latin → **Latin**.
Eras are heuristic by design (the UI says "c. 13th century"): period-bound donors
cap their own era (Anglo-Norman 12th, Old French 13th, Middle French 15th),
chains that pass through Old English are 9th, Middle English Norse loans 10th,
learned Latin/Greek 14th–16th. Rules live in `pipeline/xray_pipeline/classify.py`
with an 88-case table-driven test suite.

**Schema note**: CLAUDE.md fixes the export encoding but contains no SQLite
schema; the working schema (words / pending_derived / forms / meta) was designed
here — see `pipeline/xray_pipeline/db.py`.

**Frequency list**: `hermitdave/FrequencyWords` en_50k (OpenSubtitles-derived).
Conversational bias accepted for v1.

## The web app

```
cd web
npm install
npm run dev     # http://localhost:3000
npm test        # vitest: tokenizer + resolver suites
npm run build   # static production build
```

Analysis is pure functions in `web/lib/analyze.ts` (single-pass tokenizer,
constant-attempt resolution chain: exact match → suffix stripping with
doubling/e-restoration → Latinate heuristic → unknown). A 2,000-word text
analyzes in ~1.6 ms. Texts over 5,000 tokens render in idle-callback chunks;
50,000 words is the hard cap.

Design tokens live in `web/app/tokens.css` (single file — colors, type, motion);
faces are bound in `web/app/layout.tsx`. The era slider writes one CSS custom
property per tick; word opacity is computed in CSS (zero re-render, verified).
See DESIGN_SPEC.md for the design contract and AUDIT.md for the hardening pass.

## Data attribution

Etymology data derived from [Wiktionary](https://en.wiktionary.org/) via
[kaikki.org](https://kaikki.org/) machine-readable extractions, used under
[CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Frequency list from
[hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC-BY).
All attributions are approximate; low-confidence readings are flagged in the UI.
