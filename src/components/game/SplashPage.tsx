"use client";

import { useState, type ReactNode } from "react";
import { SPLASH_ART, type SplashKey } from "@/components/game/splashArt";

/**
 * A page with a splash screen: a full picture behind it, and the page's own content on a see-through panel
 * over the picture. `aside` is an optional picture (a character) standing on the other side. "Hide" collapses the panel so the whole picture shows. The picture is only decoration,
 * so every screen works the same with or without one.
 */
export function SplashPage({ art, side = "left", aside, children }: { art: SplashKey; side?: "left" | "center" | "right"; aside?: ReactNode; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  return (
    <div className="splash">
      <div className="splash-bg" aria-hidden="true" style={{ backgroundImage: `url(${SPLASH_ART[art].src})` }} />
      {aside && <div className="splash-aside">{aside}</div>}
      <div className={`splash-panel ${side}${hidden ? " hidden" : ""}`}>
        <button type="button" className="splash-toggle" aria-expanded={!hidden} onClick={() => setHidden((value) => !value)}>
          {hidden ? "Show panel" : "Hide"}
        </button>
        {children}
      </div>
    </div>
  );
}
