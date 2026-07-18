"use client";

import { useEffect, useState } from "react";
import { parseLexicon, type Lexicon } from "./analyze";

export type LexiconState =
  | { status: "loading"; lexicon: null }
  | { status: "ready"; lexicon: Lexicon }
  | { status: "error"; lexicon: null };

/**
 * Fetches the packed lexicon. The artifact is gzipped; static hosts that set
 * Content-Encoding let the browser inflate it transparently, otherwise we
 * inflate via DecompressionStream.
 */
export function useLexicon(): LexiconState {
  const [state, setState] = useState<LexiconState>({ status: "loading", lexicon: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/data/lexicon.json.gz");
        if (!res.ok || !res.body) throw new Error(`lexicon fetch: ${res.status}`);
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let text: string;
        const gzipMagic = bytes[0] === 0x1f && bytes[1] === 0x8b;
        if (gzipMagic) {
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
          text = await new Response(stream).text();
        } else {
          text = new TextDecoder().decode(bytes); // host already inflated it
        }
        const lexicon = parseLexicon(JSON.parse(text) as Record<string, string>);
        if (!cancelled) setState({ status: "ready", lexicon });
      } catch {
        if (!cancelled) setState({ status: "error", lexicon: null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
