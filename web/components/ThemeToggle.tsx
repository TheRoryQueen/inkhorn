"use client";

import { useEffect, useState } from "react";

/**
 * Day/night leaf toggle. Defaults to the system preference; the choice is
 * session-only by design (no localStorage anywhere, per CLAUDE.md).
 */
export function ThemeToggle() {
  const [resolved, setResolved] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setResolved(mq.matches ? "dark" : "light");
    const onChange = (e: MediaQueryListEvent) => {
      if (!document.documentElement.dataset.theme) {
        setResolved(e.matches ? "dark" : "light");
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (resolved === null) return <span className="theme-toggle" aria-hidden="true" />;

  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="marginal-note theme-toggle"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        setResolved(next);
      }}
      aria-label={`${resolved === "dark" ? "Day leaf" : "Night leaf"} — switch to ${next} mode`}
    >
      {resolved === "dark" ? "Day leaf" : "Night leaf"}
    </button>
  );
}
