"use client";

import { useState } from "react";
import { CrewPanel } from "@/components/game/CrewPanel";
import { OgDetail } from "@/components/game/OgDetail";
import { SplashPage } from "@/components/game/SplashPage";
import { ogPortrait } from "@/components/game/ogArt";
import { OGS } from "@/server/catalog/ogs";
import { isHealthy } from "@/server/engine/crib-math";
import { RaidReportCard } from "@/components/game/RaidReportCard";
import { useToast } from "@/components/shared/useToast";
import type { CrewMember, RiskSummary } from "@/server/engine/crib-math";
import type { RaidReport } from "@/server/engine/raid-report";

/** Gang: your crew. Hire OGs, heal them, train them up, and see how well the crib holds against raids. */
export function GangScreen({
  crew,
  risk,
  reports,
  level,
  cash,
}: {
  crew: CrewMember[];
  risk: RiskSummary;
  reports: RaidReport[];
  level: number;
  cash: number;
}) {
  const { toast, show } = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const og = OGS.find((entry) => entry.key === selected);
  const member = crew.find((entry) => entry.key === selected);
  const hurt = Boolean(member && !isHealthy(member, Date.now()));
  const portrait = og ? ogPortrait(og.key, hurt) : null;

  return (
    <>
    <SplashPage
      art="gang"
      aside={
        og && (
          <figure className={hurt ? "og-figure hurt" : "og-figure"}>
            {portrait ? (
              <img src={portrait} alt={og.name} />
            ) : (
              <div className="og-silhouette" role="img" aria-label={`${og.name} (picture coming soon)`}>
                <span>{og.name.replace(/[^A-Za-z ]/g, "").split(" ").map((word) => word[0]).join("").slice(0, 2)}</span>
              </div>
            )}
            <figcaption>{og.name}</figcaption>
          </figure>
        )
      }
    >
      {og ? (
        <OgDetail og={og} member={member} level={level} cash={cash} full={crew.length >= risk.slots} onBack={() => setSelected(null)} show={show} />
      ) : (
        <div className="screen">
          <div className="screen-title">
            <h1>Crew</h1>
            <p className="eyebrow">Your people</p>
          </div>
          <RaidReportCard reports={reports} />
          <CrewPanel crew={crew} risk={risk} level={level} cash={cash} show={show} onSelect={setSelected} />
        </div>
      )}
    </SplashPage>
    {toast}
    </>
  );
}
