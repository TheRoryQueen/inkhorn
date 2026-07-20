/**
 * Non-visual origin metadata. Visual decisions live in app/tokens.css;
 * these are the words that go with them.
 */
import type { Origin } from "./analyze";

export interface OriginMeta {
  /** key used in data attributes and CSS ([data-o="e"]) */
  key: string;
  name: string;
  /** small-caps abbreviation for the labels toggle */
  abbr: string;
  /** popover phrasing: "from Old French" */
  fromPhrase: string;
}

export const ORIGIN_META: Record<Origin, OriginMeta> = {
  old_english: { key: "e", name: "Old English", abbr: "OE", fromPhrase: "from Old English" },
  norse: { key: "n", name: "Old Norse", abbr: "ON", fromPhrase: "from Old Norse" },
  french: { key: "f", name: "French", abbr: "FR", fromPhrase: "from Old French" },
  latin: { key: "l", name: "Latin", abbr: "LA", fromPhrase: "from Latin" },
  greek: { key: "g", name: "Greek", abbr: "GR", fromPhrase: "from Greek" },
  other: { key: "b", name: "Other borrowing", abbr: "BR", fromPhrase: "borrowed" },
  proper: { key: "p", name: "Proper name", abbr: "", fromPhrase: "" },
  unknown: { key: "u", name: "No etymology on record", abbr: "", fromPhrase: "" },
};

export const ORIGIN_ORDER: Origin[] = [
  "old_english",
  "norse",
  "french",
  "latin",
  "greek",
  "other",
  "proper",
  "unknown",
];

/** Popover origin line, aware of the era ("from Old French" vs "from French"). */
export function originPhrase(origin: Origin, era: number | null): string {
  if (origin === "french") {
    if (era !== null && era <= 12) return "from Anglo-Norman French";
    if (era !== null && era <= 14) return "from Old French";
    if (era === 15) return "from Middle French";
    return "from French";
  }
  if (origin === "greek") return "from Greek";
  if (origin === "other") return "borrowed from another language";
  return ORIGIN_META[origin].fromPhrase;
}

const ORDINALS: Record<number, string> = { 9: "9th", 10: "10th", 21: "21st" };

export function eraPhrase(era: number): string {
  const ord = ORDINALS[era] ?? `${era}th`;
  return `entered English c. ${ord} century`;
}

export function eraYear(century: number): number {
  return century * 100;
}
