"""Etymology-chain classifier.

Turns one kaikki.org entry (already parsed JSON) into an origin/era
classification. Pure functions only — the table-driven tests in
``tests/test_classify_table.py`` exercise ``classify_chain`` and
``classify_entry`` directly.

Classification rule (documented decision)
-----------------------------------------
Walk the ordered ``etymology_templates``. Steps are (template, receiving
language, source language). While receiving+source stay inside the English
line (en -> enm -> ang) via inheritance, keep walking. The first source
outside the line is the *donor chain* d1..dk (we keep following der/bor/inh
steps until a proto-language or the list ends).

Precedence (donor chain deduped by category; reconstructed/proto and
family-level codes terminate it):

1. Within the first 4 hops, the shallowest of {Greek, exotic} wins over the
   transmission languages: "algebra" (Arabic before anything Greek) ->
   ``other``; "philosophy" (Greek via French+Latin) -> ``greek``; "alchemy"
   (Arabic at hop 2, Greek at hop 3) -> ``other``.
2. Else by the first donor d1: Norse -> ``norse``; French family ->
   ``french`` (Latin *behind* French does NOT flip it: "beef" stays French);
   Latin -> ``latin``; other Germanic and anything else -> ``other``.
3. Chain never leaves the English line and reaches Old English (or a
   proto-Germanic ancestor) -> ``old_english``.

Era of entry (century, 9..21) is a heuristic table keyed on the donor
category and the receiving language of the borrowing step. All eras are
approximations by design; the UI says "c. 13th century".
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from .langs import (
    ENGLISH_LINE,
    FAMILY_CODES,
    FRENCH,
    GERMANIC_OTHER,
    GREEK,
    IGNORED_TEMPLATES,
    LATIN,
    MORPHOLOGY_TEMPLATES,
    NORSE,
    STEP_TEMPLATES,
    is_proto,
)

Origin = str  # "old_english" | "norse" | "french" | "latin" | "greek" | "other" | "unknown"

ORIGIN_CODES: dict[str, str] = {
    "old_english": "e",
    "norse": "n",
    "french": "f",
    "latin": "l",
    "greek": "g",
    "other": "b",
}


@dataclass(frozen=True)
class Classification:
    origin: Origin
    era: int  # century of entry into English, 9..21
    confidence: str  # "high" | "low"
    chain: tuple[str, ...]  # donor language codes, outermost first
    method: str  # "templates" | "text" | "derived"


@dataclass(frozen=True)
class Step:
    template: str
    receiving: str
    source: str


#: language tokens inside etymon chain syntax that are NOT language codes
_ETYMON_NOISE = frozenset({"id", "ety", "tree", "text", "sense"})

_ETYMON_LANG_RE = re.compile(r"(?:^|[<>])([a-z][a-z0-9-]{1,11}):")

_ETYMON_MODES: dict[str, str] = {
    ":inh": "inh",
    ":bor": "bor",
    ":lbor": "lbor",
    ":slbor": "slbor",
    ":der": "der",
    ":unadapted borrowing": "ubor",
}


def _etymon_steps(args: dict[str, Any]) -> list[Step]:
    """Parse the nested etymon syntax: "enm:day<ety:bor<fro:...>>" -> steps.

    Language codes appear in chain order; <id:...>/<ety:...> annotations are
    noise. Only arg "3" carries the chain (":afeq" re-analyses follow later).
    """
    mode = _ETYMON_MODES.get(str(args.get("2", "")).strip())
    if mode is None:
        return []
    chain = str(args.get("3", ""))
    langs = [c for c in _ETYMON_LANG_RE.findall(chain) if c not in _ETYMON_NOISE]
    steps: list[Step] = []
    for i, code in enumerate(langs):
        steps.append(Step(template=mode if i == 0 else "der", receiving="en", source=code))
    return steps


def steps_from_templates(templates: list[dict[str, Any]]) -> list[Step]:
    """Extract ordered ancestry steps from kaikki etymology_templates."""
    steps: list[Step] = []
    for t in templates:
        name = t.get("name", "")
        args = t.get("args", {})
        if name in ("etymon", "ety"):
            steps.extend(_etymon_steps(args))
            continue
        if name in IGNORED_TEMPLATES or name not in STEP_TEMPLATES:
            continue
        receiving = str(args.get("1", "")).strip()
        source = str(args.get("2", "")).strip()
        if not source:
            continue
        steps.append(Step(template=name, receiving=receiving, source=source))
    return steps


def _category(code: str) -> str | None:
    if code in NORSE:
        return "norse"
    if code in FRENCH:
        return "french"
    if code in LATIN:
        return "latin"
    if code in GREEK:
        return "greek"
    if code == "ang":
        return "old_english"
    return None


#: donor category -> (era when the word existed in Middle English, era when not).
#: kaikki flattens every template's receiving arg to "en", so "how far back the
#: word goes" is read off the source sequence (enm / ang steps), not the args.
_ERA_BY_DONOR: dict[str, tuple[int, int]] = {
    "norse": (10, 19),  # ME Norse loans are the Viking-age layer; direct modern
    # borrowings (saga, ski) are 19th-century antiquarian
    "latin": (14, 16),
    "greek": (14, 16),
    "other": (14, 17),
    "french": (13, 17),  # normally overridden by _SOURCE_ERA below
}


#: Donors that only existed in a bounded period cap the era themselves, even
#: when the kaikki chain skips the Middle English step ("der en fro" shapes).
_SOURCE_ERA: dict[str, int] = {
    "xno": 12,  # Anglo-Norman: earliest post-Conquest layer
    "roa-onf": 12,  # Old Northern French
    "fro": 13,  # Old French: the great Middle English wave
    "frm": 15,  # Middle French
    "fr": 17,  # Modern French
    "el": 19,  # Modern Greek
}


def _era_for(donor_cat: str, first: Step, reached_ang: bool, reached_enm: bool) -> int:
    if reached_ang or first.receiving == "ang":
        return 9  # anything already in Old English entered by the 9th century
    if first.source in _SOURCE_ERA:
        return _SOURCE_ERA[first.source]
    in_me = reached_enm or first.receiving == "enm"
    # Norse loans reached via derivation (not a deliberate modern borrowing)
    # belong to the medieval layer even when kaikki omits the enm step.
    if donor_cat == "norse" and not first.template.startswith("bor"):
        in_me = True
    me_era, modern_era = _ERA_BY_DONOR.get(donor_cat, (14, 16))
    return me_era if in_me else modern_era


def classify_chain(steps: list[Step]) -> Classification | None:
    """Classify from ancestry steps alone. None if no signal."""
    if not steps:
        return None

    donors: list[Step] = []
    reached_ang = False
    reached_enm = False
    for s in steps:
        # dialect/etymology-only sub-codes (ang-ang Anglian, enm-*) stay in line
        if s.source in ENGLISH_LINE or s.source.startswith(("ang-", "enm-")):
            if s.source == "ang" or s.source.startswith("ang-"):
                reached_ang = True
            elif s.source == "enm" or s.source.startswith("enm-"):
                reached_enm = True
            continue
        if is_proto(s.source) or s.source in FAMILY_CODES:
            break  # reconstructed/family-level tails are speculative
        donors.append(s)

    if not donors:
        if reached_ang or any(
            is_proto(s.source) and s.source.startswith(("gem", "gmw")) for s in steps
        ):
            return Classification("old_english", 9, "high", (), "templates")
        return None

    first = donors[0]
    chain = tuple(d.source for d in donors)

    # Dedupe consecutive same-category donors (fro,fro / la-vul,la-lat...)
    # so the look-through window counts etymological hops, not spelling variants.
    deduped: list[str] = []
    for code in chain:
        if deduped and _category(code) is not None and _category(code) == _category(deduped[-1]):
            continue
        deduped.append(code)

    # Look-through: within the first 4 hops, the SHALLOWEST of {Greek, exotic}
    # wins over the transmission languages. "alchemy" (Arabic before Greek) ->
    # other; "philosophy"/"beige" (Greek first) -> greek; "beef" (Latin behind
    # French, neither Greek nor exotic) -> falls through to the first donor.
    def era(cat: str) -> int:
        return _era_for(cat, first, reached_ang, reached_enm)

    for code in deduped[:4]:
        cat = _category(code)
        if cat == "greek":
            return Classification("greek", era("greek"), "high", chain, "templates")
        if cat is None and code not in GERMANIC_OTHER:
            return Classification("other", era("other"), "high", chain, "templates")

    first_cat = _category(first.source)
    if first_cat == "norse":
        return Classification("norse", era("norse"), "high", chain, "templates")
    if first_cat == "french":
        return Classification("french", era("french"), "high", chain, "templates")
    if first_cat == "latin":
        return Classification("latin", era("latin"), "high", chain, "templates")
    if first_cat == "old_english":
        return Classification("old_english", 9, "high", chain, "templates")

    # Germanic-other and anything else that slipped through
    return Classification("other", era("other"), "high", chain, "templates")


_TEXT_PATTERNS: list[tuple[re.Pattern[str], Origin, int]] = [
    (re.compile(r"\bOld English\b"), "old_english", 9),
    (re.compile(r"\bOld Norse\b"), "norse", 10),
    (re.compile(r"\bAnglo-Norman\b"), "french", 12),
    (re.compile(r"\b(?:Old|Middle)?\s?French\b"), "french", 13),
    (re.compile(r"\bAncient Greek\b|\bGreek\b"), "greek", 15),
    (re.compile(r"\b(?:Medieval |Late |New |Vulgar )?Latin\b"), "latin", 15),
]


def classify_text(etymology_text: str) -> Classification | None:
    """Regex fallback over prose etymology. Always low confidence."""
    if not etymology_text:
        return None
    best: tuple[int, Origin, int] | None = None
    for pat, origin, era in _TEXT_PATTERNS:
        m = pat.search(etymology_text)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), origin, era)
    att = attestation_era(etymology_text)
    if best is None:
        m = re.search(r"[Bb]orrow(?:ed|ing) from ([A-Z][a-z]+)", etymology_text)
        if m:
            return Classification("other", att or 16, "low", (), "text")
        return None
    # a later attested date beats the per-language default era
    era = att if att is not None and att > best[2] else best[2]
    return Classification(best[1], era, "low", (), "text")


def _clean_part(raw: str) -> str:
    """Strip etymon annotations and language prefixes: "en:down-<id:x>" -> "down-"."""
    part = raw.split("<")[0].strip()
    if ":" in part:
        lang, _, term = part.partition(":")
        if lang not in ("en", ""):
            return ""
        part = term
    return part


def morphology_base(templates: list[dict[str, Any]]) -> str | None:
    """For English-internal formations (suffix/prefix/compound), the base word."""
    for t in templates:
        name = t.get("name", "")
        args = t.get("args", {})
        if name in ("etymon", "ety") and str(args.get("2", "")).strip() == ":af":
            for key in ("3", "4", "5", "6"):
                part = _clean_part(str(args.get(key, "")))
                if part and not part.startswith("-") and not part.endswith("-"):
                    return part.split()[0].lower()
            continue
        if name not in MORPHOLOGY_TEMPLATES:
            continue
        first = str(args.get("1", ""))
        # compound variant: {"1": "+com", "2": "en", "3": "any", "4": "one"}
        if first.startswith("+"):
            if str(args.get("2", "")) != "en":
                continue
            part_keys: tuple[str, ...] = ("3", "4", "5")
        elif first == "en":
            part_keys = ("2", "3")
        else:
            continue
        for key in part_keys:
            part = str(args.get(key, "")).strip()
            if part and not part.startswith("-") and not part.endswith("-"):
                # multiword bases ("going to", "log in"): the head word carries
                # the origin
                return part.split()[0].lower()
    return None


#: attestation phrasings; a date within ~40 chars after the anchor counts.
#: Anchored deliberately — "in 1066 the Normans invaded" must NOT match.
_ATTEST_RE = re.compile(
    r"(?:[Ff]irst\s+(?:attested|recorded|used|appears?|appeared|appearing|known\s+use[d]?)"
    r"|[Aa]ttested\s+(?:since|from|in|by|as\s+early\s+as)"
    r"|[Cc]oined(?:\s+by\s+[^.;]{0,60}?)?\s+in"
    r"|[Ii]n\s+use\s+(?:since|from)"
    r"|[Dd]at(?:es|ing)\s+(?:from|to))"
    r"(?:(?:c|ca)\.\s*|[^.;]){0,40}?"  # gap may contain "c." (circa) but no clause break
    r"(?:(?P<year>1\d{3}|20[0-2]\d)(?:s)?"
    r"|the\s+(?P<century>\d{1,2})(?:st|nd|rd|th)\s+century)"
)


def attestation_era(etymology_text: str) -> int | None:
    """Earliest attested century (9..21) from prose like
    "Verbal form first appears c. 1962" or "Attested since the 16th century".
    None when no anchored attestation date is present.
    """
    eras: list[int] = []
    for m in _ATTEST_RE.finditer(etymology_text or ""):
        if m.group("year"):
            eras.append(int(m.group("year")) // 100 + 1)
        elif m.group("century"):
            eras.append(int(m.group("century")))
    if not eras:
        return None
    era = min(eras)
    return era if 9 <= era <= 21 else max(9, min(21, era))


_TEXT_BASE_RE = re.compile(
    r"\b(?:[Rr]espelling|[Aa]lteration|[Vv]ariant|[Cc]lipping|[Cc]ontraction|"
    r"[Aa]bbreviation|[Ss]hortening|[Bb]ack-formation) (?:of|from) ([A-Za-z'’-]+)"
)


def text_base(etymology_text: str) -> str | None:
    """Prose-only formations: "A respelling of OK." -> "ok"."""
    m = _TEXT_BASE_RE.search(etymology_text or "")
    if m:
        base = m.group(1).strip("'’-").lower()
        if len(base) >= 2:  # "O.K." must not yield base "o"
            return base
    return None


def is_form_of_entry(entry: dict[str, Any]) -> bool:
    """True when every sense is an inflected form of another lemma."""
    senses = entry.get("senses") or []
    if not senses:
        return False
    return all(("form_of" in s or "alt_of" in s) for s in senses)


def form_of_base(entry: dict[str, Any]) -> str | None:
    """The lemma an inflected-form entry points at ("has" -> "have")."""
    for sense in entry.get("senses") or []:
        for link in sense.get("form_of") or sense.get("alt_of") or []:
            word = str(link.get("word", "")).strip().lower()
            if word and " " not in word:
                return word
    return None


def classify_entry(entry: dict[str, Any]) -> Classification | str | None:
    """Classify one kaikki entry.

    Returns a Classification, or a base-lemma string (meaning: this word is an
    English-internal formation on that base — resolve after the main pass), or
    None (no etymology signal).
    """
    templates = entry.get("etymology_templates") or []
    steps = steps_from_templates(templates)
    c = classify_chain(steps)
    if c is not None:
        return c
    base = morphology_base(templates)
    if base is not None:
        return base
    text = entry.get("etymology_text") or ""
    ct = classify_text(text)
    if ct is not None:
        return ct
    return text_base(text)
