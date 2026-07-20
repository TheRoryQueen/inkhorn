"use client";

import { memo, useEffect, useMemo, useState } from "react";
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

interface ChunkData {
  tokens: Token[];
  /** index of the chunk's first token in the full token array */
  start: number;
  /** word-count offset before this chunk (for reveal stagger) */
  startWord: number;
}

interface ChunkProps {
  chunk: ChunkData;
  perWord: number;
  /** index of the open gloss if it falls inside this chunk, else -1 */
  glossIndex: number;
  onWord: (t: GlossTarget | null) => void;
}

/** One chunk renders once; appending later chunks never re-renders it. */
const Chunk = memo(function Chunk({ chunk, perWord, glossIndex, onWord }: ChunkProps) {
  let wordIdx = chunk.startWord - 1;
  return (
    <>
      {chunk.tokens.map((t, j) => {
        const i = chunk.start + j;
        if (t.kind === "gap") {
          return <span key={i}>{t.text}</span>;
        }
        wordIdx += 1;
        const meta = ORIGIN_META[t.info.origin];
        const open = glossIndex === i;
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
                // proper names never era-fade; unknowns fade as "not known by X"
                "--era": t.info.origin === "proper" ? 9 : (t.info.era ?? 21),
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
    </>
  );
});

/**
 * The illuminated leaf. Word spans are buttons carrying:
 *   data-o   origin key (tint + underline via CSS)
 *   --era    century (era-slider opacity is pure CSS: no re-render on slide)
 *   --d      reveal stagger delay (plays once, on mount)
 * Large texts render chunk by chunk on idle callbacks; each chunk is a
 * memoized component so the work stays O(n) overall.
 */
export const IlluminatedLeaf = memo(function IlluminatedLeaf({
  tokens,
  showLabels,
  chunked,
  gloss,
  onWord,
}: Props) {
  const chunks = useMemo<ChunkData[]>(() => {
    const out: ChunkData[] = [];
    let words = 0;
    for (let start = 0; start < tokens.length; start += CHUNK_SIZE) {
      const slice = tokens.slice(start, start + CHUNK_SIZE);
      out.push({ tokens: slice, start, startWord: words });
      for (const t of slice) if (t.kind === "word") words += 1;
    }
    return out;
  }, [tokens]);

  const wordTotal = useMemo(
    () => tokens.reduce((n, t) => (t.kind === "word" ? n + 1 : n), 0),
    [tokens],
  );
  // Stagger budget: the whole reveal lands inside ~600ms regardless of length.
  const perWord = wordTotal > 0 ? Math.min(600 / wordTotal, 24) : 0;

  const [visibleChunks, setVisibleChunks] = useState(chunked ? 1 : chunks.length);

  useEffect(() => {
    if (!chunked) return;
    setVisibleChunks(1);
    let cancelled = false;
    let count = 1;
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
        if (count < chunks.length) schedule();
      });
    };
    schedule();
    return () => {
      cancelled = true;
    };
  }, [chunks, chunked]);

  const shown = Math.min(chunks.length, visibleChunks);
  const glossIndex = gloss?.index ?? -1;

  return (
    <div
      className={`leaf leaf-lit${showLabels ? " with-labels" : ""}${chunked ? " no-wash" : ""}`}
      lang="en"
    >
      <p className="leaf-text">
        {chunks.slice(0, shown).map((chunk) => (
          <Chunk
            key={chunk.start}
            chunk={chunk}
            perWord={perWord}
            glossIndex={
              glossIndex >= chunk.start && glossIndex < chunk.start + chunk.tokens.length
                ? glossIndex
                : -1
            }
            onWord={onWord}
          />
        ))}
      </p>
      {shown < chunks.length && (
        <p className="margin-count" aria-live="polite">
          Illuminating… {Math.round((shown / chunks.length) * 100)}%
        </p>
      )}
    </div>
  );
});
