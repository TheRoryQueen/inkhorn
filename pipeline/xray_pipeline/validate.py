"""Print origin-distribution stats and a random sample for human review.

Usage:
    python -m xray_pipeline.validate --db data/xray.db [--sample-words 100]
"""

from __future__ import annotations

import argparse
import sqlite3
from pathlib import Path


def report(db_path: Path, sample_words: int = 100) -> str:
    conn = sqlite3.connect(db_path)
    out: list[str] = []

    total = conn.execute("SELECT COUNT(*) FROM words").fetchone()[0]
    out.append(f"Classified rows: {total:,}")
    pending = conn.execute("SELECT COUNT(*) FROM pending_derived").fetchone()[0]
    out.append(f"Unresolved derived formations: {pending:,}\n")

    out.append("Origin distribution:")
    for origin, n in conn.execute(
        "SELECT origin, COUNT(*) FROM words GROUP BY origin ORDER BY 2 DESC"
    ):
        out.append(f"  {origin:<12} {n:>8,}  {n / max(total, 1):6.1%}")

    out.append("\nEra distribution (century):")
    for era, n in conn.execute("SELECT era, COUNT(*) FROM words GROUP BY era ORDER BY era"):
        out.append(f"  {era:>4}  {n:>8,}  {n / max(total, 1):6.1%}")

    out.append("\nConfidence:")
    for conf, n in conn.execute("SELECT confidence, COUNT(*) FROM words GROUP BY confidence"):
        out.append(f"  {conf:<6} {n:>8,}  {n / max(total, 1):6.1%}")

    out.append("\nMethod:")
    for method, n in conn.execute("SELECT method, COUNT(*) FROM words GROUP BY method"):
        out.append(f"  {method:<10} {n:>8,}  {n / max(total, 1):6.1%}")

    out.append(f"\n{sample_words} random classified words (lemma, pos, origin, era, conf, chain):")
    rows = conn.execute(
        "SELECT lemma, pos, origin, era, confidence, chain FROM words"
        " ORDER BY RANDOM() LIMIT ?",
        (sample_words,),
    ).fetchall()
    for lemma, pos, origin, era, conf, chain in sorted(rows):
        out.append(f"  {lemma:<22} {pos:<10} {origin:<12} c.{era:02d}00  {conf:<5} {chain}")

    conn.close()
    return "\n".join(out)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--db", default="data/xray.db")
    ap.add_argument("--sample-words", type=int, default=100)
    args = ap.parse_args()
    print(report(Path(args.db), args.sample_words))


if __name__ == "__main__":
    main()
