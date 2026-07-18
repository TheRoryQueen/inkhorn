"use client";

import type { Composition } from "@/lib/analyze";
import { ORIGIN_META, ORIGIN_ORDER } from "@/lib/tokens";

interface Props {
  comp: Composition;
  highlight: string | null;
  onHighlight: (originKey: string | null) => void;
}

/**
 * One horizontal strip of proportional colored segments: stat and legend at
 * once. Hovering (or focusing) a segment highlights those words on the leaf
 * via a data attribute on the insertion root — pure CSS downstream.
 */
export function CompositionBar({ comp, highlight, onHighlight }: Props) {
  const entries = ORIGIN_ORDER.map((origin) => {
    const n = comp.counts[origin];
    return {
      origin,
      meta: ORIGIN_META[origin],
      n,
      pct: comp.totalWords > 0 ? (n / comp.totalWords) * 100 : 0,
    };
  }).filter((e) => e.n > 0);

  return (
    <figure className="composition" aria-label="Composition by origin">
      <div className="composition-strip" role="list">
        {entries.map(({ origin, meta, n, pct }) => (
          <div
            key={origin}
            role="listitem"
            className="composition-seg"
            data-o={meta.key}
            style={{ flexGrow: pct }}
            tabIndex={0}
            aria-label={`${meta.name}: ${Math.round(pct)}% (${n.toLocaleString()} words)`}
            onMouseEnter={() => onHighlight(meta.key)}
            onMouseLeave={() => onHighlight(null)}
            onFocus={() => onHighlight(meta.key)}
            onBlur={() => onHighlight(null)}
          >
            {pct >= 9 && (
              <span className="composition-pct" aria-hidden="true">
                {Math.round(pct)}%
              </span>
            )}
          </div>
        ))}
      </div>
      <figcaption className="composition-legend">
        {entries.map(({ origin, meta, pct }, i) => (
          <span key={origin}>
            {i > 0 && <span aria-hidden="true"> · </span>}
            <button
              type="button"
              className={`legend-item${highlight === meta.key ? " is-active" : ""}`}
              data-o={meta.key}
              onMouseEnter={() => onHighlight(meta.key)}
              onMouseLeave={() => onHighlight(null)}
              onFocus={() => onHighlight(meta.key)}
              onBlur={() => onHighlight(null)}
            >
              <span className="legend-swatch" data-o={meta.key} aria-hidden="true" />
              {meta.name} {Math.round(pct)}%
            </button>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
