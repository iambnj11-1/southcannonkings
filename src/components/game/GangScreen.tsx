"use client";

import { CrewPanel } from "@/components/game/CrewPanel";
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

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Crew</h1>
        <p className="eyebrow">Your people</p>
      </div>
      <RaidReportCard reports={reports} />
      <CrewPanel crew={crew} risk={risk} level={level} cash={cash} show={show} />
      {toast}
    </div>
  );
}
