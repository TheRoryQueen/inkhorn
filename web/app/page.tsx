import { readFileSync } from "node:fs";
import { join } from "node:path";
import { InsertionSpace, type Specimen } from "@/components/InsertionSpace";

function specimen(slug: string, title: string): Specimen {
  const text = readFileSync(
    join(process.cwd(), "content/specimens", `${slug}.txt`),
    "utf-8",
  ).trim();
  return { slug, title, text };
}

export default function Page() {
  const specimens = [
    specimen("gettysburg", "Gettysburg Address"),
    specimen("chaucer", "Chaucer"),
    specimen("press-release", "a press release"),
  ];

  return (
    <main className="page">
      <header className="masthead">
        <h1 className="masthead-title">Etymological X-Ray</h1>
        <p className="masthead-sub">
          Every word carries its history. Paste a text and see where each word
          came from, and when.
        </p>
      </header>

      <InsertionSpace specimens={specimens} />

      <footer className="colophon">
        <p>
          Etymology data derived from{" "}
          <a href="https://en.wiktionary.org/">Wiktionary</a> via{" "}
          <a href="https://kaikki.org/">kaikki.org</a>, used under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>.
          Attributions are approximate; the gloss tells you when a reading is
          uncertain.
        </p>
      </footer>
    </main>
  );
}
