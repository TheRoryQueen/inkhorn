"use client";

import { useLayoutEffect } from "react";
import { ORIGIN_META, eraPhrase, originPhrase } from "@/lib/tokens";
import type { GlossTarget } from "./IlluminatedLeaf";

interface Props {
  target: GlossTarget;
  onClose: () => void;
}

/**
 * The word gloss: a footnote bar pinned to the foot of the page, full width
 * of the manuscript column. One at a time; Esc closes (handled by the
 * parent); focus returns to the word on close.
 */
export function GlossBar({ target, onClose }: Props) {
  // focus returns to the word when the gloss closes (unless the user already
  // moved to another word)
  useLayoutEffect(() => {
    const index = target.index;
    return () => {
      const active = document.activeElement;
      if (!active || active === document.body || active.closest(".gloss-bar")) {
        document.getElementById(`w-${index}`)?.focus();
      }
    };
  }, [target.index]);

  const { info, word } = target;
  const meta = ORIGIN_META[info.origin];
  const unknown = info.origin === "unknown";
  const wikiWord = word.toLowerCase().replace(/[’]/g, "'");

  return (
    <aside className="gloss-bar" role="status" aria-label="Word gloss">
      <div className="gloss-bar-inner">
        <span className="gloss-word">
          <span className="gloss-sample" data-o={meta.key}>
            {word}
          </span>
        </span>
        {unknown ? (
          <span className="gloss-line">No etymology on record.</span>
        ) : (
          <span className="gloss-line">
            {originPhrase(info.origin, info.era)}
            {info.era !== null && (
              <>
                {" "}
                <span aria-hidden="true">·</span> {eraPhrase(info.era)}
              </>
            )}
            {info.lowConfidence && (
              <>
                {" "}
                <span aria-hidden="true">·</span>{" "}
                <span className="gloss-uncertain">attribution uncertain</span>
              </>
            )}
          </span>
        )}
        <span className="gloss-actions">
          <a
            className="gloss-wiki"
            href={`https://en.wiktionary.org/wiki/${encodeURIComponent(wikiWord)}#English`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Wiktionary ↗
          </a>
          <button
            type="button"
            className="gloss-close"
            onClick={onClose}
            aria-label="Close gloss"
          >
            ×
          </button>
        </span>
      </div>
    </aside>
  );
}
