/** Benchmark: tokenize+resolve a ~2,000-word text against the real lexicon. */
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { composition, parseLexicon, tokenize } from "../lib/analyze.ts";

const lexPath = join(import.meta.dirname, "../public/data/lexicon.json.gz");
const lexicon = parseLexicon(JSON.parse(gunzipSync(readFileSync(lexPath)).toString("utf-8")));

const seed =
  "Four score and seven years ago our fathers brought forth on this continent a new nation, " +
  "conceived in liberty, and dedicated to the proposition that all men are created equal. " +
  "The quick brown fox jumps over the lazy dog while philosophers contemplate democracy, " +
  "algebra, geometry and the mountains of language; the king’s men took their knives, " +
  "eggs and windows across the street toward the castle, illuminated by candles. ";
let text = "";
while (text.split(/\s+/).length < 2000) text += seed;
const words = text.split(/\s+/).length;

// warmup
tokenize(text, lexicon);

const runs = 20;
const times: number[] = [];
for (let i = 0; i < runs; i++) {
  const t0 = performance.now();
  const tokens = tokenize(text, lexicon);
  composition(tokens);
  times.push(performance.now() - t0);
}
times.sort((a, b) => a - b);
console.log(`lexicon entries: ${lexicon.size}`);
console.log(`words: ${words}, tokens: ${tokenize(text, lexicon).length}`);
console.log(
  `analyze: median ${times[runs >> 1].toFixed(2)} ms, min ${times[0].toFixed(2)} ms, max ${times[runs - 1].toFixed(2)} ms over ${runs} runs`,
);
