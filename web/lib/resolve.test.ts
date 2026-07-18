import { describe, expect, it } from "vitest";

import { decodeCode, resolve } from "./analyze";
import type { Lexicon, WordInfo } from "./analyze";

/**
 * Fixture lexicon. Codes are arbitrary but plausible; the resolver only
 * cares about lookup, not truth. Deliberately ABSENT: "hop" (so hoping→hope),
 * "bet" (so better→unknown), "went", "mice", "feet", "children", "as".
 */
const LEX: Lexicon = new Map(
  Object.entries({
    king: "e09",
    city: "f13",
    box: "l09",
    phrase: "g16",
    walk: "e09",
    love: "e09",
    carry: "f13",
    have: "e09",
    hope: "e09",
    run: "e09",
    stop: "e09",
    big: "n13",
    quick: "e09",
    happy: "n13",
    large: "f13",
    create: "l14",
    act: "l15",
    go: "e09",
    mouse: "e09",
    foot: "e09",
    child: "e09",
    good: "e09",
    a: "e09",
  }),
);

const info = (origin: WordInfo["origin"], era: number | null, low = false): WordInfo => ({
  origin,
  era,
  lowConfidence: low,
});

describe("decodeCode", () => {
  it("maps each origin letter", () => {
    expect(decodeCode("e09")).toEqual(info("old_english", 9));
    expect(decodeCode("n10")).toEqual(info("norse", 10));
    expect(decodeCode("f13")).toEqual(info("french", 13));
    expect(decodeCode("l16")).toEqual(info("latin", 16));
    expect(decodeCode("g14")).toEqual(info("greek", 14));
    expect(decodeCode("b17")).toEqual(info("other", 17));
  });

  it("parses the two-digit era", () => {
    expect(decodeCode("f13").era).toBe(13);
    expect(decodeCode("e09").era).toBe(9);
    expect(decodeCode("b21").era).toBe(21);
  });

  it("reads the optional low-confidence flag", () => {
    expect(decodeCode("l16a")).toEqual(info("latin", 16, true));
    expect(decodeCode("l16").lowConfidence).toBe(false);
  });

  it("falls back to unknown origin for an unmapped first char", () => {
    expect(decodeCode("x12")).toEqual(info("unknown", 12));
  });

  it("yields null era when digits are missing", () => {
    expect(decodeCode("e").era).toBeNull();
  });
});

describe("resolve: exact match", () => {
  it("finds lowercase words", () => {
    expect(resolve("king", LEX)).toEqual(info("old_english", 9));
  });

  it("case-folds before lookup", () => {
    expect(resolve("King", LEX)).toEqual(info("old_english", 9));
    expect(resolve("KING", LEX)).toEqual(info("old_english", 9));
  });
});

describe("resolve: possessives", () => {
  it("strips straight-apostrophe possessives", () => {
    expect(resolve("king's", LEX)).toEqual(info("old_english", 9));
  });

  it("normalizes curly apostrophes first", () => {
    expect(resolve("king’s", LEX)).toEqual(info("old_english", 9));
  });
});

describe("resolve: plural suffixes", () => {
  it("kings → king", () => {
    expect(resolve("kings", LEX)).toEqual(info("old_english", 9));
  });

  it("cities → city (ies→y restoration)", () => {
    expect(resolve("cities", LEX)).toEqual(info("french", 13));
  });

  it("boxes → box (es→bare stem)", () => {
    expect(resolve("boxes", LEX)).toEqual(info("latin", 9));
  });

  it("phrases → phrase (es→e restoration)", () => {
    expect(resolve("phrases", LEX)).toEqual(info("greek", 16));
  });
});

describe("resolve: past and participle suffixes", () => {
  it("walked → walk", () => {
    expect(resolve("walked", LEX)).toEqual(info("old_english", 9));
  });

  it("loved → love (ed→e restoration)", () => {
    expect(resolve("loved", LEX)).toEqual(info("old_english", 9));
  });

  it("carried → carry (ied→y restoration)", () => {
    expect(resolve("carried", LEX)).toEqual(info("french", 13));
  });
});

describe("resolve: -ing with e-restoration", () => {
  it("walking → walk", () => {
    expect(resolve("walking", LEX)).toEqual(info("old_english", 9));
  });

  it("having → have", () => {
    expect(resolve("having", LEX)).toEqual(info("old_english", 9));
  });

  it("hoping → hope ('hop' is deliberately not in the fixture)", () => {
    expect(resolve("hoping", LEX)).toEqual(info("old_english", 9));
  });
});

describe("resolve: consonant-doubling rule", () => {
  it("running → run", () => {
    expect(resolve("running", LEX)).toEqual(info("old_english", 9));
  });

  it("stopped → stop", () => {
    expect(resolve("stopped", LEX)).toEqual(info("old_english", 9));
  });

  it("biggest → big", () => {
    expect(resolve("biggest", LEX)).toEqual(info("norse", 13));
  });
});

describe("resolve: adverb suffixes", () => {
  it("quickly → quick", () => {
    expect(resolve("quickly", LEX)).toEqual(info("old_english", 9));
  });

  it("happily → happy (ily→y restoration)", () => {
    expect(resolve("happily", LEX)).toEqual(info("norse", 13));
  });
});

describe("resolve: comparative/superlative suffixes", () => {
  it("happier / happiest → happy", () => {
    expect(resolve("happier", LEX)).toEqual(info("norse", 13));
    expect(resolve("happiest", LEX)).toEqual(info("norse", 13));
  });

  it("larger / largest → large (e restoration)", () => {
    expect(resolve("larger", LEX)).toEqual(info("french", 13));
    expect(resolve("largest", LEX)).toEqual(info("french", 13));
  });
});

describe("resolve: tion→t/te rule", () => {
  it("creation → create", () => {
    expect(resolve("creation", LEX)).toEqual(info("latin", 14));
  });

  it("action → act", () => {
    expect(resolve("action", LEX)).toEqual(info("latin", 15));
  });
});

describe("resolve: Latinate-suffix heuristic", () => {
  it("fires only when the lexicon has no hit", () => {
    // "creation" ends in -tion but resolves through the lexicon instead
    expect(resolve("creation", LEX)).toEqual(info("latin", 14, false));
  });

  it("-tion fallback is latin, era 16, low confidence", () => {
    expect(resolve("flumination", LEX)).toEqual(info("latin", 16, true));
  });

  it("-ity, -ous, -ate, -ology fall back to latin", () => {
    expect(resolve("blorosity", LEX)).toEqual(info("latin", 16, true));
    expect(resolve("cromulous", LEX)).toEqual(info("latin", 16, true));
    expect(resolve("zanthate", LEX)).toEqual(info("latin", 16, true));
    expect(resolve("quiddology", LEX)).toEqual(info("latin", 16, true));
  });

  it("does not fire for non-Latinate unknowns", () => {
    expect(resolve("zzz", LEX)).toEqual(info("unknown", null));
    expect(resolve("blorf", LEX)).toEqual(info("unknown", null));
  });
});

describe("resolve: irregulars that SHOULD fail in v1", () => {
  // v1 has no irregular table; these document the accepted gap.
  it("went does not reach go", () => {
    expect(resolve("went", LEX)).toEqual(info("unknown", null));
  });

  it("umlaut plurals do not reach their singulars", () => {
    expect(resolve("mice", LEX)).toEqual(info("unknown", null));
    expect(resolve("feet", LEX)).toEqual(info("unknown", null));
  });

  it("children does not reach child", () => {
    expect(resolve("children", LEX)).toEqual(info("unknown", null));
  });

  it("suppletive comparatives do not reach good ('bet' absent → unknown)", () => {
    expect(resolve("better", LEX)).toEqual(info("unknown", null));
    expect(resolve("best", LEX)).toEqual(info("unknown", null));
  });

  it("better false-positives to 'bet' when that word exists (documented)", () => {
    const withBet: Lexicon = new Map([...LEX, ["bet", "f16"]]);
    // doubling rule strips -er then the doubled t: bett → bet. Wrong, known.
    expect(resolve("better", withBet)).toEqual(info("french", 16));
  });
});

describe("resolve: bounds and guards", () => {
  it("a word matching many suffix rules with no hits returns unknown", () => {
    // ies + es + s all co-terminate; burns several attempts, no crash
    expect(resolve("flooties", LEX)).toEqual(info("unknown", null));
    expect(resolve("quaggies", LEX)).toEqual(info("unknown", null));
  });

  it("never strips to a stem shorter than 2 chars", () => {
    // "as" − "s" would leave "a", which IS in the lexicon; must not match
    expect(resolve("as", LEX)).toEqual(info("unknown", null));
  });
});
