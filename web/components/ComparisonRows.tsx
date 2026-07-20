"use client";

import { useMemo } from "react";
import { composition, tokenize, type Lexicon } from "@/lib/analyze";
import { ORIGIN_META, ORIGIN_ORDER } from "@/lib/tokens";
import type { Specimen } from "./InsertionSpace";

/**
 * Quiet reference rows under the composition bar: the three specimens'
 * make-ups, so the current text's mixture has something to stand against.
 */
export function ComparisonRows({
  specimens,
  lexicon,
}: {
  specimens: Specimen[];
  lexicon: Lexicon;
}) {
  const rows = useMemo(
    () =>
      specimens.map((s) => {
        const comp = composition(tokenize(s.text, lexicon));
        const entries = ORIGIN_ORDER.map((origin) => ({
          origin,
          meta: ORIGIN_META[origin],
          pct: comp.totalWords > 0 ? (comp.counts[origin] / comp.totalWords) * 100 : 0,
        })).filter((e) => e.pct > 0);
        return { specimen: s, entries };
      }),
    [specimens, lexicon],
  );

  return (
    <div className="compare-rows" aria-label="Specimen comparisons">
      {rows.map(({ specimen, entries }) => (
        <div
          key={specimen.slug}
          className="compare-row"
          role="img"
          aria-label={`${specimen.title}: ${entries
            .map((e) => `${e.meta.name} ${Math.round(e.pct)}%`)
            .join(", ")}`}
        >
          <span className="compare-label">{specimen.title}</span>
          <span className="composition-strip is-mini" aria-hidden="true">
            {entries.map(({ origin, meta, pct }) => (
              <span
                key={origin}
                className="composition-seg"
                data-o={meta.key}
                style={{ flexGrow: pct }}
              />
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
