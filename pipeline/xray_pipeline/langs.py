"""Language-code tables used by the classifier.

Codes are Wiktionary language codes as they appear in kaikki.org
``etymology_templates`` args (arg "1" = receiving language of a step,
arg "2" = source language of a step).
"""

from __future__ import annotations

# The English lineage: a chain that never leaves this set is "inherited".
ENGLISH_LINE: frozenset[str] = frozenset({"en", "enm", "ang"})

OLD_ENGLISH: frozenset[str] = frozenset({"ang"})

NORSE: frozenset[str] = frozenset(
    {
        "non",  # Old Norse
        "gmq-oda",  # Old Danish
        "gmq-osw",  # Old Swedish
        "gmq-pro",  # Proto-Norse (rare as a donor)
    }
)

FRENCH: frozenset[str] = frozenset(
    {
        "fr",  # French
        "frm",  # Middle French
        "fro",  # Old French
        "xno",  # Anglo-Norman
        "fro-nor",  # Old Northern French (kaikki's code)
        "roa-onf",  # Old Northern French (older code)
        "roa-oan",  # (occasionally seen variants)
    }
)

LATIN: frozenset[str] = frozenset(
    {
        "la",
        "la-cla",
        "la-lat",  # Late Latin
        "la-med",  # Medieval Latin
        "la-new",  # New Latin
        "la-ecc",  # Ecclesiastical Latin
        "la-vul",  # Vulgar Latin
        "la-eme",  # Early Medieval Latin
        "itc-ola",  # Old Latin
        "VL.",
        "LL.",
        "ML.",
        "NL.",
        "EL.",
    }
)

GREEK: frozenset[str] = frozenset(
    {
        "grc",  # Ancient Greek
        "el",  # Modern Greek
        "gkm",  # Byzantine Greek
    }
)

# Non-Norse Germanic donors: classified as "other borrowing", never Norse/OE.
GERMANIC_OTHER: frozenset[str] = frozenset(
    {"gml", "gmh", "goh", "dum", "nl", "de", "nds", "nds-de", "lb", "fy", "ofs", "osx", "got",
     "frk", "odt"}
)

#: Template names that carry a genuine ancestry/borrowing step.
STEP_TEMPLATES: frozenset[str] = frozenset(
    {
        "inh",
        "inh+",
        "inherited",
        "bor",
        "bor+",
        "borrowed",
        "lbor",  # learned borrowing
        "slbor",  # semi-learned borrowing
        "obor",  # orthographic borrowing
        "ubor",  # unadapted borrowing
        "der",
        "der+",
        "derived",
        "uder",
    }
)

#: Template names that indicate word-formation within English from named parts.
MORPHOLOGY_TEMPLATES: frozenset[str] = frozenset(
    {"af", "affix", "suffix", "prefix", "compound", "com", "com+", "confix", "blend",
     "univerbation",
     "surf",  # surface analysis: "pilgrim + -age"
     "contraction", "deverbal", "clipping", "back-form", "backform"}
)

#: Templates that mention other languages but are NOT ancestry.
IGNORED_TEMPLATES: frozenset[str] = frozenset(
    {"cog", "cognate", "ncog", "noncog", "doublet", "dbt", "m", "mention", "l", "link",
     "root", "PIE root", "glossary", "rfe", "unk", "onomatopoeic", "onom"}
)


#: Wiktionary language-FAMILY codes: "derived from an unspecified language of
#: this family". These tails are speculative — they terminate the chain.
FAMILY_CODES: frozenset[str] = frozenset(
    {
        "sem", "afa", "dra", "iir", "inc", "ira", "trk", "cel", "sla", "bat",
        "gmq", "gmw", "gem", "grk", "roa", "fiu", "urj", "map", "phi", "mun",
        "tai", "cau", "qfa-sub", "und", "art", "crp", "sai", "nai", "aus",
    }
)


def is_proto(code: str) -> bool:
    """Reconstructed/proto languages end the traceable chain."""
    return code.endswith("-pro") or code.startswith("ine-")
