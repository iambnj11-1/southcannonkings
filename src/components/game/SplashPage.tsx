import type { ReactNode } from "react";
import { SPLASH_ART, type SplashKey } from "@/components/game/splashArt";

/**
 * A page with a splash screen: a full picture behind it, and the page's own content on a panel over the
 * picture. The picture is only decoration, so every screen works the same with or without one.
 */
export function SplashPage({ art, side = "left", children }: { art: SplashKey; side?: "left" | "center" | "right"; children: ReactNode }) {
  return (
    <div className="splash">
      <div className="splash-bg" aria-hidden="true" style={{ backgroundImage: `url(${SPLASH_ART[art].src})` }} />
      <div className={`splash-panel ${side}`}>{children}</div>
    </div>
  );
}
