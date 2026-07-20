"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

export const MIN_CENTURY = 9; // ticks 900–present
export const MAX_CENTURY = 21;

const PLAY_STEP_MS = 700;

/**
 * The era slider. Zero re-render on slide: the input handler writes one CSS
 * custom property (--max-era) on the leaf region and updates its own readout
 * via refs. No React state is touched while sliding. The Play control steps
 * a century at a time from 900 to the present — the same one-var writes.
 */
export function EraSlider({ leafRegion }: { leafRegion: RefObject<HTMLDivElement | null> }) {
  const readoutRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const applyCentury = useCallback(
    (century: number) => {
      const input = inputRef.current;
      if (!input) return;
      input.value = String(century);
      leafRegion.current?.style.setProperty("--max-era", String(century));
      const label =
        century >= MAX_CENTURY
          ? "Showing all words"
          : `Showing words that entered English by ${century * 100}`;
      input.setAttribute("aria-valuetext", label);
      if (readoutRef.current) {
        readoutRef.current.textContent =
          century >= MAX_CENTURY ? "present" : String(century * 100);
      }
    },
    [leafRegion],
  );

  const stopPlaying = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  useEffect(() => stopPlaying, [stopPlaying]);

  const togglePlay = useCallback(() => {
    if (timerRef.current !== null) {
      stopPlaying();
      return;
    }
    // always tell the story from the beginning
    let century = MIN_CENTURY;
    applyCentury(century);
    setPlaying(true);
    timerRef.current = window.setInterval(() => {
      century += 1;
      applyCentury(century);
      if (century >= MAX_CENTURY) stopPlaying();
    }, PLAY_STEP_MS);
  }, [applyCentury, stopPlaying]);

  const onInput = useCallback(() => {
    stopPlaying(); // a manual nudge takes the reins back
    const input = inputRef.current;
    if (input) applyCentury(Number(input.value));
  }, [applyCentury, stopPlaying]);

  return (
    <div className="era-slider">
      <label className="marginal-note era-label" htmlFor="era-range">
        Words that entered English by…
      </label>
      <div className="era-track">
        <input
          ref={inputRef}
          id="era-range"
          type="range"
          min={MIN_CENTURY}
          max={MAX_CENTURY}
          step={1}
          defaultValue={MAX_CENTURY}
          onInput={onInput}
          aria-valuetext="Showing all words"
          list="era-ticks"
        />
        <datalist id="era-ticks">
          <option value={9} label="900" />
          <option value={12} label="1200" />
          <option value={15} label="1500" />
          <option value={18} label="1800" />
          <option value={21} label="present" />
        </datalist>
        <div className="era-ticks" aria-hidden="true">
          <span>900</span>
          <span>1200</span>
          <span>1500</span>
          <span>1800</span>
          <span>present</span>
        </div>
      </div>
      <span className="era-readout" ref={readoutRef} aria-hidden="true">
        present
      </span>
      <button
        type="button"
        className="marginal-note era-play"
        onClick={togglePlay}
        aria-label={playing ? "Pause the centuries" : "Play through the centuries"}
      >
        {playing ? "❚❚ Pause" : "▷ Play the centuries"}
      </button>
    </div>
  );
}
