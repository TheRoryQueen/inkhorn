"use client";

import { memo, useEffect, useState } from "react";
import type { Token, WordInfo } from "@/lib/analyze";
import { ORIGIN_META } from "@/lib/tokens";

export interface GlossTarget {
  /** index into the token array — also the DOM id suffix for focus return */
  index: number;
  word: string;
  info: WordInfo;
}

interface Props {
  tokens: Token[];
  showLabels: boolean;
  chunked: boolean;
  gloss: GlossTarget | null;
  onWord: (t: GlossTarget | null) => void;
}

const CHUNK_SIZE = 2_500;

/**
 * The illuminated leaf. Word spans are buttons carrying:
 *   data-o   origin key (tint + underline via CSS)
 *   --era    century (era-slider opacity is pure CSS: no re-render on slide)
 *   --d      reveal stagger delay (plays once, on mount)
 * Large texts render in chunks on idle callbacks.
 */
export const IlluminatedLeaf = memo(function IlluminatedLeaf({
  tokens,
  showLabels,
  chunked,
  gloss,
  onWord,
}: Props) {
  const [visibleChunks, setVisibleChunks] = useState(chunked ? 1 : Number.MAX_SAFE_INTEGER);

  useEffect(() => {
    if (!chunked) return;
    setVisibleChunks(1);
    let cancelled = false;
    let count = 1;
    const total = Math.ceil(tokens.length / CHUNK_SIZE);
    const schedule = () => {
      const idle = (cb: () => void): void => {
        if (typeof requestIdleCallback === "function") {
          requestIdleCallback(() => cb());
        } else {
          setTimeout(cb, 32);
        }
      };
      idle(() => {
        if (cancelled) return;
        count += 1;
        setVisibleChunks(count);
        if (count < total) schedule();
      });
    };
    schedule();
    return () => {
      cancelled = true;
    };
  }, [tokens, chunked]);

  const shown = chunked ? Math.min(tokens.length, visibleChunks * CHUNK_SIZE) : tokens.length;

  // Stagger budget: whole reveal lands inside --wash-total regardless of length.
  const wordTotal = tokens.reduce((n, t) => (t.kind === "word" ? n + 1 : n), 0);
  const perWord = wordTotal > 0 ? Math.min(600 / wordTotal, 24) : 0;

  let wordIdx = -1;
  return (
    <div className={`leaf leaf-lit${showLabels ? " with-labels" : ""}`} lang="en">
      <p className="leaf-text">
        {tokens.slice(0, shown).map((t, i) => {
          if (t.kind === "gap") {
            return <span key={i}>{t.text}</span>;
          }
          wordIdx += 1;
          const meta = ORIGIN_META[t.info.origin];
          const open = gloss?.index === i;
          return (
            <button
              key={i}
              type="button"
              id={`w-${i}`}
              className="w"
              data-o={meta.key}
              data-ab={meta.abbr}
              aria-expanded={open}
              style={
                {
                  "--era": t.info.era ?? 21,
                  "--d": `${Math.round(wordIdx * perWord)}ms`,
                } as React.CSSProperties
              }
              onClick={() =>
                onWord(open ? null : { index: i, word: t.text, info: t.info })
              }
            >
              {t.text}
            </button>
          );
        })}
      </p>
      {shown < tokens.length && (
        <p className="margin-count" aria-live="polite">
          Illuminating… {Math.round((shown / tokens.length) * 100)}%
        </p>
      )}
    </div>
  );
});
