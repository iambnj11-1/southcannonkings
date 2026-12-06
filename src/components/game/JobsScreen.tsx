"use client";

import { useState } from "react";
import { ChopShopView } from "@/components/game/ChopShopView";
import { StreetJobsList } from "@/components/game/StreetJobsList";
import { useToast } from "@/components/shared/useToast";

type Tab = "street" | "chop";

export function JobsScreen({
  crewNote = null,
  initialTab = "street",
  jobOdds,
  level,
}: {
  /** What your lookouts take off job Heat, or null when they take nothing. */
  crewNote?: string | null;
  initialTab?: Tab;
  /** Success chance per street job, from the server. */
  jobOdds: Record<string, number>;
  level: number;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const { toast, show } = useToast();

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Jobs</h1>
        <p className="eyebrow">South Cannon</p>
      </div>
      {crewNote && tab === "street" && <p className="screen-note">{crewNote}</p>}
      <div className="seg" role="tablist" aria-label="Job types">
        <button type="button" role="tab" aria-selected={tab === "street"} onClick={() => setTab("street")}>Street</button>
        <button type="button" role="tab" aria-selected={tab === "chop"} onClick={() => setTab("chop")}>Chop Shop</button>
      </div>
      {tab === "street" ? <StreetJobsList onMessage={show} odds={jobOdds} level={level} /> : <ChopShopView onMessage={show} />}
      {toast}
    </div>
  );
}
