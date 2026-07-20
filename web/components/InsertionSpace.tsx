"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import {
  CHUNK_THRESHOLD,
  TOKEN_HARD_CAP,
  composition,
  countWords,
  tokenize,
  type Token,
} from "@/lib/analyze";
import { decodeShare, encodeShare } from "@/lib/share";
import { useLexicon } from "@/lib/useLexicon";
import { ComparisonRows } from "./ComparisonRows";
import { CompositionBar } from "./CompositionBar";
import { EraSlider, MAX_CENTURY } from "./EraSlider";
import { IlluminatedLeaf, type GlossTarget } from "./IlluminatedLeaf";
import { WordGloss } from "./WordGloss";

export interface Specimen {
  slug: string;
  title: string;
  text: string;
}

type View = "editing" | "illuminated";

export function InsertionSpace({ specimens }: { specimens: Specimen[] }) {
  const lexState = useLexicon();
  const [text, setText] = useState("");
  const [view, setView] = useState<View>("editing");
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [gloss, setGloss] = useState<GlossTarget | null>(null);
  const [highlightOrigin, setHighlightOrigin] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<"copied" | "too-long" | "bad-link" | null>(null);
  const [pendingShared, setPendingShared] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const leafRegionRef = useRef<HTMLDivElement>(null);

  const wordCount = useMemo(() => countWords(text), [text]);
  const overCap = wordCount > TOKEN_HARD_CAP;
  const canIlluminate =
    lexState.status === "ready" && text.trim().length > 0 && !overCap;

  const illuminate = useCallback(() => {
    if (lexState.status !== "ready" || !text.trim() || overCap) return;
    setTokens(tokenize(text, lexState.lexicon));
    setGloss(null);
    setView("illuminated");
  }, [lexState, text, overCap]);

  const backToEdit = useCallback(() => {
    setView("editing");
    setTokens(null);
    setGloss(null);
    setHighlightOrigin(null);
    // focus restoration: the textarea mounts on next paint
    requestAnimationFrame(() => textareaRef.current?.focus());
  }, []);

  const newLeaf = useCallback(() => {
    setText("");
    backToEdit();
  }, [backToEdit]);

  const onTextareaKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        illuminate();
      }
    },
    [illuminate],
  );

  // A shared link (#t=...) restores the text and, once the lexicon is ready,
  // illuminates it. Auto-running is the one sanctioned exception to "the user
  // performs the illuminating act": the sender already performed it.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#t=")) return;
    let cancelled = false;
    decodeShare(hash.slice(3)).then((shared) => {
      if (cancelled) return;
      if (shared === null) {
        setShareNote("bad-link");
      } else {
        setText(shared);
        setPendingShared(shared);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (pendingShared === null || lexState.status !== "ready") return;
    setTokens(tokenize(pendingShared, lexState.lexicon));
    setView("illuminated");
    setPendingShared(null);
  }, [pendingShared, lexState]);

  const copyLink = useCallback(async () => {
    const payload = await encodeShare(text);
    if (payload === null) {
      setShareNote("too-long");
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}#t=${payload}`;
    window.history.replaceState(null, "", `#t=${payload}`);
    await navigator.clipboard.writeText(url);
    setShareNote("copied");
    window.setTimeout(() => setShareNote(null), 2200);
  }, [text]);

  // Esc closes the gloss from anywhere in the region
  useEffect(() => {
    if (!gloss) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setGloss(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [gloss]);

  const comp = useMemo(() => (tokens ? composition(tokens) : null), [tokens]);

  return (
    <div
      className="insertion"
      data-view={view}
      data-hl={highlightOrigin ?? undefined}
      
    >
      {/* ---- left margin (breathing room; actions live below the leaf) ---- */}
      <aside className="margin margin-left" aria-hidden="true" />

      {/* ---- the leaf column ---- */}
      <div className="leaf-column">
        {view === "illuminated" && comp && (
          <>
            <CompositionBar
              comp={comp}
              highlight={highlightOrigin}
              onHighlight={setHighlightOrigin}
            />
            {lexState.status === "ready" && (
              <ComparisonRows specimens={specimens} lexicon={lexState.lexicon} />
            )}
          </>
        )}

        {view === "editing" ? (
          <div className="leaf leaf-input">
            <textarea
              ref={textareaRef}
              className="leaf-textarea"
              placeholder="Paste any English text."
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onTextareaKeyDown}
              aria-label="Text to illuminate"
              rows={12}
            />
            <div className="leaf-foot">
              <span className="margin-count" aria-live="polite">
                {overCap ? (
                  <span className="margin-warn">
                    That’s a whole codex — 50,000 words is the limit for now.
                  </span>
                ) : wordCount > 0 ? (
                  `${wordCount.toLocaleString()} words`
                ) : null}
              </span>
              <button
                type="button"
                className="paper-button"
                onClick={illuminate}
                disabled={!canIlluminate}
                title={
                  lexState.status === "loading" ? "Loading the lexicon…" : undefined
                }
              >
                Illuminate
              </button>
            </div>
            {lexState.status === "error" && (
              <p className="margin-warn" role="alert">
                Couldn’t load the lexicon — reload the page to try again.
              </p>
            )}
            {shareNote === "bad-link" && (
              <p className="margin-warn" role="alert">
                Couldn’t read that link — the leaf is blank.
              </p>
            )}
            <nav className="specimens" aria-label="Specimen texts">
              {specimens.map((s, i) => (
                <span key={s.slug}>
                  {i > 0 && <span aria-hidden="true"> · </span>}
                  <button
                    type="button"
                    className="marginal-note"
                    onClick={() => {
                      setText(s.text);
                      textareaRef.current?.focus();
                    }}
                  >
                    {s.title}
                  </button>
                </span>
              ))}
            </nav>
          </div>
        ) : (
          <>
            <div className="leaf-region" ref={leafRegionRef}>
              {tokens && (
                <IlluminatedLeaf
                  tokens={tokens}
                  showLabels={showLabels}
                  chunked={tokens.length > CHUNK_THRESHOLD}
                  gloss={gloss}
                  onWord={setGloss}
                />
              )}
              {gloss && (
                <WordGloss
                  target={gloss}
                  container={leafRegionRef as RefObject<HTMLDivElement>}
                  onClose={() => setGloss(null)}
                />
              )}
            </div>
            <div className="leaf-actions">
              <button type="button" className="paper-button paper-button-quiet" onClick={backToEdit}>
                Edit text
              </button>
              <button type="button" className="paper-button paper-button-quiet" onClick={newLeaf}>
                New leaf
              </button>
              <button type="button" className="paper-button paper-button-quiet" onClick={copyLink}>
                {shareNote === "copied" ? "Link copied" : "Copy link"}
              </button>
              <span className="margin-count" role="status" aria-live="polite">
                {shareNote === "too-long" && (
                  <span className="margin-warn">Too long to share as a link.</span>
                )}
                {shareNote === "copied" && <span className="sr-only">Link copied</span>}
              </span>
            </div>
          </>
        )}
      </div>

      {/* ---- right margin ---- */}
      <aside className="margin margin-right" aria-label="Reading tools">
        {view === "illuminated" && (
          <div className="margin-tools">
            <EraSlider leafRegion={leafRegionRef as RefObject<HTMLDivElement>} />
            <label className="marginal-note labels-toggle">
              <input
                type="checkbox"
                checked={showLabels}
                onChange={(e) => setShowLabels(e.target.checked)}
              />
              Show labels
            </label>
          </div>
        )}
      </aside>
    </div>
  );
}

export { MAX_CENTURY };
