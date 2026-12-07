import { findOg } from "@/server/catalog/ogs";
import type { RaidOutcome } from "@/server/catalog/raids";

/** Pure and safe to import from the browser. */
export interface RaidReport {
  id: string;
  occurredAt: number;
  outcome: RaidOutcome;
  cashLost: number;
  carDamage: number;
  ogKey: string | null;
  defense: number;
  power: number;
  ogDied?: boolean;
  playerDamage?: number;
  playerDied?: boolean;
}

/** A short line for one report. */
export function describeReport(report: RaidReport) {
  if (report.outcome === "held") return "The crib held. Nothing lost.";
  const hurt = report.ogKey ? findOg(report.ogKey)?.name : null;
  const parts = [`-$${report.cashLost.toLocaleString()}`];
  if (report.carDamage > 0) parts.push(`car -${report.carDamage}%`);
  if (hurt) parts.push(report.ogDied ? `${hurt} died` : `${hurt} hurt`);
  if (report.playerDied) parts.push("you were killed");
  else if ((report.playerDamage ?? 0) > 0) parts.push(`you took ${report.playerDamage} damage`);
  return parts.join(" · ");
}

/** One summary for everything that happened while the player was away. */
export function summarizeReports(reports: RaidReport[]) {
  const lost = reports.reduce((sum, report) => sum + report.cashLost, 0);
  const worst: RaidOutcome = reports.some((report) => report.outcome === "bad")
    ? "bad"
    : reports.some((report) => report.outcome === "hit")
      ? "hit"
      : "held";
  const hurt = [...new Set(reports.map((report) => report.ogKey).filter((key): key is string => Boolean(key)))]
    .map((key) => findOg(key)?.name ?? key);
  const carDamage = reports.reduce((sum, report) => sum + report.carDamage, 0);
  return { count: reports.length, lost, worst, hurt, carDamage };
}
