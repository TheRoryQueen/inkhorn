/**
 * Etymological X-Ray — client analysis engine.
 *
 * Pure, DOM-free functions per CLAUDE.md:
 *  - single-pass tokenizer that preserves whitespace/punctuation as
 *    pass-through spans (O(n))
 *  - constant-attempt resolution chain per word token: exact lowercase
 *    match → suffix-strip attempts (with doubling/e-restoration) →
 *    Latinate-suffix heuristic → unknown. Bounded attempts per token.
 */

export type Origin =
  | "old_english"
  | "norse"
  | "french"
  | "latin"
  | "greek"
  | "other"
  | "proper"
  | "unknown";

export interface WordInfo {
  origin: Origin;
  /** century of entry into English, 9..21; null when unknown */
  era: number | null;
  lowConfidence: boolean;
}

export type Token =
  | { kind: "word"; text: string; info: WordInfo }
  | { kind: "gap"; text: string }; // whitespace, punctuation, digits — pass-through

/** Packed-code lexicon: lowercase lemma → e.g. "f13", "b16a". */
export type Lexicon = Map<string, string>;

const CODE_TO_ORIGIN: Record<string, Origin> = {
  e: "old_english",
  n: "norse",
  f: "french",
  l: "latin",
  g: "greek",
  b: "other",
};

export function parseLexicon(json: Record<string, string>): Lexicon {
  return new Map(Object.entries(json));
}

export function decodeCode(code: string): WordInfo {
  const origin = CODE_TO_ORIGIN[code[0]] ?? "unknown";
  const era = Number.parseInt(code.slice(1, 3), 10);
  return {
    origin,
    era: Number.isNaN(era) ? null : era,
    lowConfidence: code.length > 3 && code[3] === "a",
  };
}

const UNKNOWN: WordInfo = { origin: "unknown", era: null, lowConfidence: false };

/**
 * Word = letters (incl. Unicode), with internal hyphens/apostrophes kept in
 * the token ("mother-in-law", "don’t"). Everything else is a gap.
 */
const TOKEN_RE = /\p{L}+(?:[’'-]\p{L}+)*|[^\p{L}]+/guy;

const PROPER: WordInfo = { origin: "proper", era: null, lowConfidence: false };

const SENTENCE_BOUNDARY = /[.!?…\n]/;

/** Single regex pass; concatenation of token texts === input.
 *
 * Proper-name heuristic: a capitalized word that is NOT sentence-initial and
 * has no lexicon entry is a proper name, not an unknown ("England",
 * "Zephyrus"). Capitalized words WITH entries keep their etymology ("March",
 * "April" — the months have stories worth telling).
 */
export function tokenize(text: string, lexicon: Lexicon): Token[] {
  const tokens: Token[] = [];
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  let sentenceStart = true; // the first word of the text starts a sentence
  while ((m = TOKEN_RE.exec(text)) !== null) {
    const t = m[0];
    if (/\p{L}/u.test(t[0])) {
      let info = resolve(t, lexicon);
      if (
        info.origin === "unknown" &&
        !sentenceStart &&
        t[0] === t[0].toUpperCase() &&
        t[0] !== t[0].toLowerCase()
      ) {
        info = PROPER;
      }
      tokens.push({ kind: "word", text: t, info });
      sentenceStart = false;
    } else {
      tokens.push({ kind: "gap", text: t });
      if (SENTENCE_BOUNDARY.test(t)) sentenceStart = true;
    }
  }
  return tokens;
}

interface SuffixRule {
  /** suffix to strip from the lowercased token */
  strip: string;
  /** candidate restorations to try, in order ("" = bare stem) */
  restore: readonly string[];
}

/**
 * Ordered suffix rules. Each yields ≤3 lookup candidates; the resolver
 * stops at the first hit and never tries more than MAX_ATTEMPTS lookups.
 */
const SUFFIX_RULES: readonly SuffixRule[] = [
  { strip: "ies", restore: ["y"] }, // cities → city
  { strip: "es", restore: ["", "e"] }, // boxes → box, phrases → phrase
  { strip: "s", restore: [""] }, // kings → king
  { strip: "ied", restore: ["y"] }, // carried → carry
  { strip: "ed", restore: ["", "e"] }, // walked → walk, loved → love
  { strip: "ing", restore: ["", "e"] }, // walking → walk, having → have
  { strip: "ily", restore: ["y"] }, // happily → happy
  { strip: "ly", restore: [""] }, // quickly → quick
  { strip: "ier", restore: ["y"] }, // happier → happy
  { strip: "iest", restore: ["y"] }, // happiest → happy
  { strip: "er", restore: ["", "e"] }, // singer → sing, larger → large
  { strip: "est", restore: ["", "e"] }, // hardest → hard, largest → large
  { strip: "tion", restore: ["t", "te"] }, // creation → create
];

const MAX_ATTEMPTS = 8;

const DOUBLED_END = /([bdfglmnprt])\1$/;

/** Latinate tails → assume Latin, low confidence. */
const LATINATE_RE = /(?:tion|sion|ity|ous|ate|ology|istic)$/;

export function resolve(rawWord: string, lexicon: Lexicon): WordInfo {
  const word = rawWord.toLowerCase().replace(/[’']/g, "'");

  // 1. exact match (also try apostrophe-stripped stem: "king's" → "king")
  const exact = lexicon.get(word) ?? lexicon.get(word.replace(/'.*$/, ""));
  if (exact !== undefined) return decodeCode(exact);

  // 2. bounded suffix-strip attempts
  let attempts = 0;
  for (const rule of SUFFIX_RULES) {
    if (!word.endsWith(rule.strip) || word.length - rule.strip.length < 2) continue;
    const stem = word.slice(0, word.length - rule.strip.length);
    for (const add of rule.restore) {
      if (attempts >= MAX_ATTEMPTS) break;
      attempts++;
      const hit = lexicon.get(stem + add);
      if (hit !== undefined) return decodeCode(hit);
    }
    // doubling rule: running → run, biggest → big
    if (DOUBLED_END.test(stem) && attempts < MAX_ATTEMPTS) {
      attempts++;
      const hit = lexicon.get(stem.slice(0, -1));
      if (hit !== undefined) return decodeCode(hit);
    }
    if (attempts >= MAX_ATTEMPTS) break;
  }

  // 3. Latinate-suffix heuristic — low confidence, era unknown → default 16
  if (LATINATE_RE.test(word)) {
    return { origin: "latin", era: 16, lowConfidence: true };
  }

  return UNKNOWN;
}

export interface Composition {
  counts: Record<Origin, number>;
  totalWords: number;
}

export function composition(tokens: readonly Token[]): Composition {
  const counts: Record<Origin, number> = {
    old_english: 0,
    norse: 0,
    french: 0,
    latin: 0,
    greek: 0,
    other: 0,
    proper: 0,
    unknown: 0,
  };
  let totalWords = 0;
  for (const t of tokens) {
    if (t.kind === "word") {
      totalWords++;
      counts[t.info.origin]++;
    }
  }
  return { counts, totalWords };
}

/** Count word tokens without building token objects (for the 50k cap check). */
export function countWords(text: string): number {
  let n = 0;
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(text)) !== null) {
    if (/\p{L}/u.test(m[0][0])) n++;
  }
  return n;
}

export const TOKEN_HARD_CAP = 50_000;
export const CHUNK_THRESHOLD = 5_000;
