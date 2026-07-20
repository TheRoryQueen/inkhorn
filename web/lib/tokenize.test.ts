import { describe, expect, it } from "vitest";

import { countWords, parseLexicon, tokenize, type Token } from "./analyze";

const lex = parseLexicon({
  king: "e09",
  city: "f13",
  have: "e09",
});

const texts = (tokens: Token[]) => tokens.map((t) => t.text);
const kinds = (tokens: Token[]) => tokens.map((t) => t.kind);
const words = (tokens: Token[]) =>
  tokens.filter((t) => t.kind === "word").map((t) => t.text);

describe("round-trip invariant", () => {
  const nasty = [
    "Four score and seven years ago…",
    "don’t — or “do” — but never ‘maybe’",
    "mother-in-law's 3rd café, naïve élan\n\ttabbed\r\nCRLF",
    "🎉 emoji 🚀 and -leading, trailing- hyphens--",
    "  \n\n  ",
    "'",
    "a—b…c",
    "100,000 words for £5.99!",
  ];
  for (const input of nasty) {
    it(`reassembles ${JSON.stringify(input)}`, () => {
      expect(texts(tokenize(input, lex)).join("")).toBe(input);
    });
  }

  it("reassembles the empty string (no tokens)", () => {
    expect(tokenize("", lex)).toEqual([]);
  });
});

describe("plain sentences", () => {
  it("alternates words and gaps", () => {
    const tokens = tokenize("The king have city", lex);
    expect(texts(tokens)).toEqual(["The", " ", "king", " ", "have", " ", "city"]);
    expect(kinds(tokens)).toEqual(["word", "gap", "word", "gap", "word", "gap", "word"]);
  });

  it("resolves via exact lowercase match", () => {
    const tokens = tokenize("King city", lex);
    expect(tokens[0]).toMatchObject({
      kind: "word",
      info: { origin: "old_english", era: 9, lowConfidence: false },
    });
    expect(tokens[2]).toMatchObject({
      kind: "word",
      info: { origin: "french", era: 13, lowConfidence: false },
    });
  });

  it("marks words missing from the lexicon as unknown", () => {
    const [t] = tokenize("zzyzx", lex);
    expect(t).toMatchObject({
      kind: "word",
      info: { origin: "unknown", era: null, lowConfidence: false },
    });
  });
});

describe("unicode punctuation", () => {
  it("treats em-dash, ellipsis and curly quotes as gaps", () => {
    const tokens = tokenize("“king”—city… ‘have’", lex);
    expect(words(tokens)).toEqual(["king", "city", "have"]);
    for (const t of tokens) {
      if (t.kind === "gap") expect(t.text).not.toMatch(/\p{L}/u);
    }
  });

  it("keeps the gap text verbatim", () => {
    const tokens = tokenize("a—…b", lex);
    expect(texts(tokens)).toEqual(["a", "—…", "b"]);
  });
});

describe("apostrophes", () => {
  it("keeps a curly apostrophe inside one word token", () => {
    const tokens = tokenize("don’t", lex);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ kind: "word", text: "don’t" });
  });

  it("keeps a straight apostrophe inside one word token", () => {
    const tokens = tokenize("king's", lex);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ kind: "word", text: "king's" });
  });

  it("resolves a possessive to its stem", () => {
    const [t] = tokenize("king’s", lex);
    expect(t.kind).toBe("word");
    if (t.kind === "word") expect(t.info.origin).toBe("old_english");
  });

  it("treats a lone apostrophe as a gap", () => {
    expect(tokenize("'", lex)).toEqual([{ kind: "gap", text: "'" }]);
    expect(tokenize("’", lex)).toEqual([{ kind: "gap", text: "’" }]);
  });

  it("does not glue an apostrophe with no following letter onto a word", () => {
    const tokens = tokenize("kings’ ", lex);
    expect(texts(tokens)).toEqual(["kings", "’ "]);
  });
});

describe("hyphenation", () => {
  it("keeps internal hyphens in one word token", () => {
    const tokens = tokenize("mother-in-law", lex);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]).toMatchObject({ kind: "word", text: "mother-in-law" });
  });

  it("treats leading hyphens as gaps", () => {
    expect(texts(tokenize("-king", lex))).toEqual(["-", "king"]);
  });

  it("treats trailing hyphens as gaps", () => {
    expect(texts(tokenize("king-", lex))).toEqual(["king", "-"]);
  });

  it("treats doubled hyphens as a gap between words", () => {
    expect(texts(tokenize("king--city", lex))).toEqual(["king", "--", "city"]);
  });
});

describe("numbers and mixed alphanumerics", () => {
  it("treats digit runs as gaps", () => {
    const tokens = tokenize("in 1863 he", lex);
    expect(kinds(tokens)).toEqual(["word", "gap", "word"]);
    expect(texts(tokens)).toEqual(["in", " 1863 ", "he"]);
  });

  it("splits 3rd into a gap and a word (current behavior)", () => {
    const tokens = tokenize("3rd", lex);
    expect(tokens).toEqual([
      { kind: "gap", text: "3" },
      expect.objectContaining({ kind: "word", text: "rd" }),
    ]);
  });

  it("keeps thousands separators and currency in gaps", () => {
    const tokens = tokenize("£100,000", lex);
    expect(tokens).toEqual([{ kind: "gap", text: "£100,000" }]);
  });
});

describe("degenerate inputs", () => {
  it("returns no tokens for the empty string", () => {
    expect(tokenize("", lex)).toEqual([]);
  });

  it("returns a single gap for whitespace-only input", () => {
    expect(tokenize("  \t ", lex)).toEqual([{ kind: "gap", text: "  \t " }]);
  });

  it("preserves newlines and tabs inside gaps", () => {
    const tokens = tokenize("king\n\tcity\r\nhave", lex);
    expect(texts(tokens)).toEqual(["king", "\n\t", "city", "\r\n", "have"]);
  });
});

describe("non-ASCII letters", () => {
  it("keeps accented words whole", () => {
    for (const w of ["é", "naïve", "café"]) {
      const tokens = tokenize(w, lex);
      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toMatchObject({ kind: "word", text: w });
    }
  });

  it("keeps accented hyphenated compounds whole", () => {
    const tokens = tokenize("café-au-lait", lex);
    expect(texts(tokens)).toEqual(["café-au-lait"]);
  });
});

describe("emoji", () => {
  it("treats emoji as gaps", () => {
    const tokens = tokenize("king 🎉 city", lex);
    expect(kinds(tokens)).toEqual(["word", "gap", "word"]);
    expect(texts(tokens)).toEqual(["king", " 🎉 ", "city"]);
  });
});

describe("countWords", () => {
  it("counts word tokens only", () => {
    expect(countWords("Four score and seven years ago")).toBe(6);
    expect(countWords("king, city; have!")).toBe(3);
  });

  it("matches tokenize's idea of a word", () => {
    for (const s of ["3rd", "don’t stop", "— … !", "", "mother-in-law"]) {
      const viaTokens = tokenize(s, lex).filter((t) => t.kind === "word").length;
      expect(countWords(s)).toBe(viaTokens);
    }
  });

  it("returns 0 for empty and punctuation-only input", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("…—!?")).toBe(0);
  });
});

describe("parseLexicon", () => {
  it("builds a Map from the packed JSON object", () => {
    const m = parseLexicon({ a: "e09", b: "f13a" });
    expect(m.size).toBe(2);
    expect(m.get("a")).toBe("e09");
    expect(m.get("b")).toBe("f13a");
  });

  it("is usable by tokenize", () => {
    const m = parseLexicon({ leaf: "e09" });
    const [t] = tokenize("leaf", m);
    expect(t).toMatchObject({ kind: "word", info: { origin: "old_english" } });
  });
});

describe("proper-name heuristic", () => {
  const lex = new Map([
    ["king", "e09"],
    ["march", "f15"],
    ["the", "e09"],
    ["to", "e09"],
  ]);
  const wordInfo = (text: string, word: string) => {
    const t = tokenize(text, lex).find((x) => x.kind === "word" && x.text === word);
    return t && t.kind === "word" ? t.info.origin : undefined;
  };

  it("mid-sentence capitalized unknown -> proper", () => {
    expect(wordInfo("the king went to Canterbury", "Canterbury")).toBe("proper");
  });

  it("sentence-initial capitalized unknown stays unknown", () => {
    expect(wordInfo("Canterbury is far.", "Canterbury")).toBe("unknown");
  });

  it("after a period, capitalized unknown stays unknown", () => {
    expect(wordInfo("the end. Canterbury next", "Canterbury")).toBe("unknown");
  });

  it("after a newline, capitalized unknown stays unknown", () => {
    expect(wordInfo("the end\nCanterbury next", "Canterbury")).toBe("unknown");
  });

  it("capitalized word WITH a lexicon entry keeps its etymology", () => {
    expect(wordInfo("the drought of March has", "March")).toBe("french");
  });

  it("lowercase unknowns stay unknown", () => {
    expect(wordInfo("the zorbly king", "zorbly")).toBe("unknown");
  });
});
