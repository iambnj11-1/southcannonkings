"use client";

import { ChopShopView } from "@/components/game/ChopShopView";
import { StreetJobsList } from "@/components/game/StreetJobsList";
import { useToast } from "@/components/shared/useToast";

/**
 * Street jobs (Gang > Jobs) or the Chop Shop (Garage > Chop Shop). The menu chooses between them, so
 * there are no tabs inside the page.
 */
export function JobsScreen({
  crewNote = null,
  view = "street",
  jobOdds,
  level,
}: {
  /** What your lookouts take off job Heat, or null when they take nothing. */
  crewNote?: string | null;
  view?: "street" | "chop";
  /** Success chance per street job, from the server. */
  jobOdds: Record<string, number>;
  level: number;
}) {
  const { toast, show } = useToast();

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>{view === "street" ? "Jobs" : "Chop Shop"}</h1>
        <p className="eyebrow">{view === "street" ? "South Cannon" : "Timed teardowns"}</p>
      </div>
      {crewNote && view === "street" && <p className="screen-note">{crewNote}</p>}
      {view === "street" ? <StreetJobsList onMessage={show} odds={jobOdds} level={level} /> : <ChopShopView onMessage={show} />}
      {toast}
    </div>
  );
}
