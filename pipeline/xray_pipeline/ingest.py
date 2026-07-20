"""Stream-parse the kaikki.org English JSONL dump into SQLite.

Never holds the file in memory: reads line by line from a local file
(.jsonl or .jsonl.gz) or streams straight from the kaikki URL. Resumable:
progress (line count) is stored in the DB and skipped on rerun. --sample N
stops after N accepted entries.

Usage:
    python -m xray_pipeline.ingest --input data/kaikki-en.jsonl.gz --db data/xray.db
    python -m xray_pipeline.ingest --url --db data/xray.db --sample 10000
"""

from __future__ import annotations

import argparse
import gzip
import io
import json
import ssl
import sys
import time
import urllib.request
from collections.abc import Iterator
from pathlib import Path

from . import db as dbm
from .classify import (
    Classification,
    attestation_era,
    classify_entry,
    form_of_base,
    is_form_of_entry,
)


def _ssl_context() -> ssl.SSLContext:
    """macOS framework Python ships without system CA certs; prefer certifi."""
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


KAIKKI_URL = "https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz"

#: parts of speech we never store (proper nouns, symbols, affix cruft)
SKIP_POS = {"name", "symbol", "character", "punct", "num", "affix", "suffix", "prefix", "infix"}


def open_lines(source: str) -> Iterator[str]:
    """Yield decoded lines from a path or URL, streaming."""
    if source.startswith("http://") or source.startswith("https://"):
        req = urllib.request.Request(source, headers={"User-Agent": "etym-xray-pipeline/0.1"})
        resp = urllib.request.urlopen(req, context=_ssl_context())  # noqa: S310
        stream: io.BufferedIOBase = resp
        if source.endswith(".gz"):
            stream = gzip.GzipFile(fileobj=resp)
        yield from io.TextIOWrapper(stream, encoding="utf-8")
    elif source.endswith(".gz"):
        with gzip.open(source, "rt", encoding="utf-8") as f:
            yield from f
    else:
        with open(source, encoding="utf-8") as f:
            yield from f


def acceptable(entry: dict) -> bool:
    if entry.get("lang_code") != "en":
        return False
    word = entry.get("word") or ""
    pos = entry.get("pos") or ""
    if not word or pos in SKIP_POS:
        return False
    # lexicon keys are lowercase single tokens; skip phrases and odd shapes
    return not (" " in word or "/" in word)


def run(
    source: str,
    db_path: Path,
    sample: int | None = None,
    resume: bool = True,
    log_every: int = 50_000,
) -> dict[str, int]:
    conn = dbm.connect(db_path)
    start_line = int(dbm.get_meta(conn, "lines_done", "0")) if resume else 0
    stats = {"lines": 0, "accepted": 0, "classified": 0, "pending": 0, "no_signal": 0}
    t0 = time.time()

    for line_no, line in enumerate(open_lines(source)):
        if line_no < start_line:
            continue
        stats["lines"] = line_no + 1
        try:
            entry = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not acceptable(entry):
            continue
        lemma = entry["word"].lower()
        if is_form_of_entry(entry):
            base = form_of_base(entry)
            if base is not None and base != lemma:
                dbm.upsert_form(conn, lemma, base)
                stats["forms"] = stats.get("forms", 0) + 1
            continue
        stats["accepted"] += 1
        pos = entry["pos"]
        result = classify_entry(entry)
        if isinstance(result, Classification):
            dbm.upsert_word(conn, lemma, pos, result)
            stats["classified"] += 1
        elif isinstance(result, str) and result != lemma:  # self-reference never resolves
            # an attested date beats the base word's inherited era
            # ("download" is down+load, but first appears c. 1962)
            era_hint = attestation_era(entry.get("etymology_text") or "")
            dbm.upsert_pending(conn, lemma, pos, result, era_hint)
            stats["pending"] += 1
        else:
            stats["no_signal"] += 1

        if stats["accepted"] % 5_000 == 0:
            dbm.set_meta(conn, "lines_done", str(line_no + 1))
            conn.commit()
        if stats["lines"] % log_every == 0:
            rate = stats["lines"] / max(time.time() - t0, 0.001)
            print(
                f"  …{stats['lines']:,} lines, {stats['classified']:,} classified"
                f" ({rate:,.0f} lines/s)",
                file=sys.stderr,
            )
        if sample is not None and stats["accepted"] >= sample:
            break

    dbm.set_meta(conn, "lines_done", str(stats["lines"]))
    conn.commit()
    resolved = dbm.resolve_pending(conn)
    stats["derived_resolved"] = resolved
    conn.commit()
    conn.close()
    return stats


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--input", help="path to kaikki JSONL or JSONL.gz")
    src.add_argument("--url", action="store_true", help=f"stream from {KAIKKI_URL}")
    ap.add_argument("--db", default="data/xray.db", help="SQLite output path")
    ap.add_argument("--sample", type=int, default=None, metavar="N",
                    help="stop after N accepted entries")
    ap.add_argument("--fresh", action="store_true", help="ignore stored resume offset")
    args = ap.parse_args()

    source = KAIKKI_URL if args.url else args.input
    stats = run(source, Path(args.db), sample=args.sample, resume=not args.fresh)
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()
