"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ORIGIN_META, eraPhrase, originPhrase } from "@/lib/tokens";
import type { GlossTarget } from "./IlluminatedLeaf";

interface Props {
  target: GlossTarget;
  container: RefObject<HTMLDivElement | null>;
  onClose: () => void;
}

/**
 * The word-gloss popover: a marginal gloss anchored to its word. One open at
 * a time (owned by InsertionSpace); Esc closes; focus returns to the word.
 */
export function WordGloss({ target, container, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);

  useLayoutEffect(() => {
    const anchor = document.getElementById(`w-${target.index}`);
    const region = container.current;
    const self = ref.current;
    if (!anchor || !region || !self) return;
    const a = anchor.getBoundingClientRect();
    const r = region.getBoundingClientRect();
    const width = self.offsetWidth;
    const height = self.offsetHeight;
    const above = a.top - r.top > height + 16;
    const left = Math.min(
      Math.max(a.left - r.left + a.width / 2 - width / 2, 4),
      r.width - width - 4,
    );
    const top = above ? a.top - r.top - height - 10 : a.bottom - r.top + 10;
    setPos({ left, top, above });
  }, [target, container]);

  // focus returns to the word when the gloss closes (unless focus moved to
  // another word already, e.g. the user clicked a different span)
  useLayoutEffect(() => {
    const index = target.index;
    return () => {
      const active = document.activeElement;
      if (!active || active === document.body || active.closest(".word-gloss")) {
        document.getElementById(`w-${index}`)?.focus();
      }
    };
  }, [target.index]);

  // click outside closes
  useLayoutEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current && !ref.current.contains(t) && !(t instanceof Element && t.closest(".w"))) {
        onClose();
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  const { info, word } = target;
  const meta = ORIGIN_META[info.origin];
  const unknown = info.origin === "unknown";
  const wikiWord = word.toLowerCase().replace(/[’]/g, "'");

  return (
    <div
      ref={ref}
      id="word-gloss"
      className={`word-gloss${pos?.above ? " is-above" : " is-below"}`}
      role="status"
      aria-label="Word gloss"
      style={pos ? { left: pos.left, top: pos.top, visibility: "visible" } : undefined}
    >
      <span className="gloss-word">
        <span className="gloss-sample" data-o={meta.key}>
          {word}
        </span>
      </span>
      {info.origin === "proper" ? (
        <span className="gloss-line">A proper name — no etymology tracked.</span>
      ) : unknown ? (
        <span className="gloss-line">No etymology on record.</span>
      ) : (
        <>
          <span className="gloss-line">{originPhrase(info.origin, info.era)}</span>
          {info.era !== null && <span className="gloss-line">{eraPhrase(info.era)}</span>}
          {info.lowConfidence && (
            <span className="gloss-line gloss-uncertain">attribution uncertain</span>
          )}
        </>
      )}
      <a
        className="gloss-wiki"
        href={`https://en.wiktionary.org/wiki/${encodeURIComponent(wikiWord)}#English`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Wiktionary ↗
      </a>
    </div>
  );
}
