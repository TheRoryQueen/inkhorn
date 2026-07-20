"""SQLite storage for classified words.

Schema note: CLAUDE.md fixes the *export* encoding but contains no SQLite
schema; this one is the pipeline's working schema (flagged in the README as a
decision made here, not in CLAUDE.md).
"""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from .classify import Classification

SCHEMA = """
CREATE TABLE IF NOT EXISTS words (
  lemma TEXT NOT NULL,
  pos TEXT NOT NULL,
  origin TEXT NOT NULL,          -- old_english|norse|french|latin|greek|other
  era INTEGER NOT NULL,          -- century of entry, 9..21
  confidence TEXT NOT NULL,      -- high|low
  chain TEXT NOT NULL,           -- JSON array of donor language codes (v2 popover data)
  method TEXT NOT NULL,          -- templates|text|derived
  PRIMARY KEY (lemma, pos)
);
CREATE TABLE IF NOT EXISTS pending_derived (
  lemma TEXT NOT NULL,
  pos TEXT NOT NULL,
  base TEXT NOT NULL,            -- English base word this formation builds on
  era INTEGER,                   -- attested era override (NULL = inherit base's)
  PRIMARY KEY (lemma, pos)
);
CREATE TABLE IF NOT EXISTS forms (
  form TEXT PRIMARY KEY,             -- inflected surface form ("has", "mice")
  base TEXT NOT NULL                 -- its lemma ("have", "mouse")
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_words_lemma ON words(lemma);
"""


def connect(db_path: Path) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.executescript(SCHEMA)
    return conn


def get_meta(conn: sqlite3.Connection, key: str, default: str = "") -> str:
    row = conn.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
    return row[0] if row else default


def set_meta(conn: sqlite3.Connection, key: str, value: str) -> None:
    conn.execute(
        "INSERT INTO meta(key, value) VALUES(?, ?)"
        " ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (key, value),
    )


def _quality(method: str, confidence: str) -> int:
    return (2 if method == "templates" else 1 if method == "text" else 0) + (
        1 if confidence == "high" else 0
    )


def upsert_word(
    conn: sqlite3.Connection, lemma: str, pos: str, c: Classification
) -> None:
    """Insert; on (lemma, pos) conflict keep the better row.

    kaikki emits one entry per etymology section, in Wiktionary order — the
    primary/oldest etymology first. On equal quality the FIRST entry wins
    (dairy "cheese" beats the slang-from-Persian "cheese").
    """
    row = conn.execute(
        "SELECT method, confidence FROM words WHERE lemma=? AND pos=?", (lemma, pos)
    ).fetchone()
    if row is not None and _quality(c.method, c.confidence) <= _quality(row[0], row[1]):
        return
    conn.execute(
        "INSERT OR REPLACE INTO words(lemma, pos, origin, era, confidence, chain, method)"
        " VALUES(?,?,?,?,?,?,?)",
        (lemma, pos, c.origin, c.era, c.confidence, json.dumps(list(c.chain)), c.method),
    )


def upsert_form(conn: sqlite3.Connection, form: str, base: str) -> None:
    conn.execute("INSERT OR IGNORE INTO forms(form, base) VALUES(?, ?)", (form, base))


def upsert_pending(
    conn: sqlite3.Connection, lemma: str, pos: str, base: str, era: int | None = None
) -> None:
    # first etymology wins, matching upsert_word's policy
    conn.execute(
        "INSERT OR IGNORE INTO pending_derived(lemma, pos, base, era) VALUES(?,?,?,?)",
        (lemma, pos, base, era),
    )


def resolve_pending(conn: sqlite3.Connection, max_hops: int = 3) -> int:
    """Copy origin/era from base words onto English-internal formations.

    Runs a few passes so chains like joyfulness -> joyful -> joy resolve.
    Returns the number of rows resolved.
    """
    resolved_total = 0
    for _ in range(max_hops):
        rows = conn.execute(
            """
            SELECT p.lemma, p.pos, w.origin, COALESCE(p.era, w.era), w.confidence, w.chain
            FROM pending_derived p
            JOIN words w ON w.lemma = p.base
            WHERE w.era = (SELECT MIN(era) FROM words w2 WHERE w2.lemma = p.base)
            """
        ).fetchall()
        if not rows:
            break
        seen: set[tuple[str, str]] = set()
        for lemma, pos, origin, era, confidence, chain in rows:
            if (lemma, pos) in seen:
                continue
            seen.add((lemma, pos))
            conn.execute(
                "INSERT OR REPLACE INTO words(lemma, pos, origin, era, confidence, chain, method)"
                " VALUES(?,?,?,?,?,?,?)",
                (lemma, pos, origin, era, confidence, chain, "derived"),
            )
            conn.execute(
                "DELETE FROM pending_derived WHERE lemma=? AND pos=?", (lemma, pos)
            )
            resolved_total += 1
        conn.commit()
    return resolved_total
