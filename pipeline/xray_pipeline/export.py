"""Export the packed-code client lexicon.

Selects the top-N lemmas by an external frequency list, looks them up in the
classified SQLite DB, and emits the packed JSON per CLAUDE.md:

    { "language": "f13", "king": "e09", "algebra": "b16a", ... }

char 1: origin (e/n/f/l/g/b) - char 2-3: era century - optional char 4: "a"
(low confidence). Gzips the result and FAILS if it exceeds the 400 KB budget.

Usage:
    python -m xray_pipeline.export --db data/xray.db --freq data/en_50k.txt \
        --out ../web/public/data/lexicon.json.gz --top 50000
"""

from __future__ import annotations

import argparse
import gzip
import json
import sqlite3
import sys
from collections import Counter
from pathlib import Path

from .classify import ORIGIN_CODES

BUDGET_BYTES = 400 * 1024

#: order used to break ties between conflicting POS classifications
POS_PRIORITY = ["noun", "verb", "adj", "adv", "pron", "prep", "conj", "det", "intj", "particle"]


def read_frequency_lemmas(freq_path: Path, top: int) -> list[str]:
    """Frequency list: one `word count` (or bare word) per line, ranked."""
    lemmas: list[str] = []
    seen: set[str] = set()
    with open(freq_path, encoding="utf-8") as f:
        for line in f:
            word = line.split()[0].lower() if line.strip() else ""
            if not word.isalpha() or word in seen:
                continue
            seen.add(word)
            lemmas.append(word)
            if len(lemmas) >= top:
                break
    return lemmas


def pick_code(rows: list[tuple[str, str, int, str]]) -> str | None:
    """Collapse (pos, origin, era, confidence) rows for one lemma to one code."""
    if not rows:
        return None
    origin_votes = Counter(origin for _, origin, _, _ in rows)
    top_origin, top_n = origin_votes.most_common(1)[0]
    if len(origin_votes) > 1:
        # tie or conflict between POS entries: prefer the highest-priority POS
        ranked = sorted(
            rows,
            key=lambda r: POS_PRIORITY.index(r[0]) if r[0] in POS_PRIORITY else 99,
        )
        top_origin = ranked[0][1]
    eras = [era for _, origin, era, _ in rows if origin == top_origin]
    era = min(eras)  # earliest attested entry for that origin
    confs = [c for _, origin, _, c in rows if origin == top_origin]
    low = (
        "low" in confs
        or (len(origin_votes) > 1 and top_n < len(rows))  # conflicting POS origins
    )
    era = max(9, min(21, era))
    return f"{ORIGIN_CODES[top_origin]}{era:02d}" + ("a" if low else "")


def build_lexicon(db_path: Path, freq_path: Path, top: int) -> dict[str, str]:
    conn = sqlite3.connect(db_path)
    lemmas = read_frequency_lemmas(freq_path, top)
    lexicon: dict[str, str] = {}
    cur = conn.cursor()
    for lemma in lemmas:
        rows = cur.execute(
            "SELECT pos, origin, era, confidence FROM words WHERE lemma = ?", (lemma,)
        ).fetchall()
        code = pick_code(rows)
        if code is not None:
            lexicon[lemma] = code
    conn.close()
    return lexicon


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--db", default="data/xray.db")
    ap.add_argument("--freq", default="data/en_50k.txt")
    ap.add_argument("--out", default="../web/public/data/lexicon.json.gz")
    ap.add_argument("--top", type=int, default=50_000)
    args = ap.parse_args()

    lexicon = build_lexicon(Path(args.db), Path(args.freq), args.top)
    payload = json.dumps(lexicon, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    packed = gzip.compress(payload, mtime=0, compresslevel=9)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(packed)

    kb = len(packed) / 1024
    print(f"Lemmas requested: {args.top:,}  covered: {len(lexicon):,}")
    print(f"Raw JSON: {len(payload) / 1024:,.0f} KB  gzipped: {kb:,.1f} KB  -> {out}")
    if len(packed) > BUDGET_BYTES:
        print(f"FAIL: exceeds 400 KB gzip budget by {kb - 400:,.1f} KB", file=sys.stderr)
        sys.exit(1)
    print("Within 400 KB budget.")


if __name__ == "__main__":
    main()
