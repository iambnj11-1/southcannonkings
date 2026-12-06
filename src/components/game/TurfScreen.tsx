"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MAX_PROPERTY_LEVEL, PROPERTIES, findProperty } from "@/server/catalog/properties";
import { calculatePassiveIncome, hourlyIncome, upgradeCost, type OwnedProperty } from "@/server/engine/turf-math";
import { CribPanel } from "@/components/game/CribPanel";
import { CrewPanel, type RiskSummary } from "@/components/game/CrewPanel";
import { RaidReportCard } from "@/components/game/RaidReportCard";
import { useToast } from "@/components/shared/useToast";
import type { CribState, CrewMember } from "@/server/engine/crib-math";
import type { RaidReport } from "@/server/engine/raid-report";
import type { TurfTab } from "@/server/catalog/hub";

export function TurfScreen({
  initialTab = "income",
  owned,
  level,
  cash,
  bank,
  crib,
  crew,
  risk,
  reports,
  syncedAt,
}: {
  initialTab?: TurfTab;
  owned: Record<string, OwnedProperty>;
  level: number;
  cash: number;
  bank: number;
  crib: CribState;
  crew: CrewMember[];
  risk: RiskSummary;
  reports: RaidReport[];
  syncedAt: number;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TurfTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { toast, show } = useToast();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const perHour = Object.entries(owned).reduce((sum, [key, entry]) => {
    const property = findProperty(key);
    return property ? sum + hourlyIncome(property, entry.upgradeLevel) * entry.quantity : sum;
  }, 0);
  const pending = Object.entries(owned).reduce((sum, [key, entry]) => {
    const property = findProperty(key);
    return property ? sum + calculatePassiveIncome(entry.quantity, entry.upgradeLevel, property.income, syncedAt, now) : sum;
  }, 0);

  async function act(action: "collect" | "buy" | "upgrade", property?: string) {
    setBusy(true);
    const response = await fetch("/api/turf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, property }),
    });
    const result = await response.json();
    if (!result.ok) show(result.reason);
    else if (action === "collect") show(result.cashEarned > 0 ? `Collected $${result.cashEarned.toLocaleString()}.` : "Nothing to collect yet.");
    else show(action === "buy" ? `Bought ${result.name}.` : `Upgraded ${result.name}.`);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Turf</h1>
        <p className="eyebrow">{tab === "income" ? `$${perHour.toLocaleString()} / hr` : tab === "crib" ? "Your home" : "Your people"}</p>
      </div>

      <RaidReportCard reports={reports} />

      <div className="seg" role="tablist" aria-label="Turf">
        {([["income", "Income"], ["crib", "Crib"], ["crew", "Crew"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "crib" && <CribPanel crib={crib} cash={cash} bank={bank} level={level} show={show} />}
      {tab === "crew" && <CrewPanel crew={crew} risk={risk} level={level} cash={cash} show={show} />}

      {tab === "income" && (
      <>
      <article className="card accent card-row">
        <div>
          <p className="eyebrow">Ready to collect</p>
          <h2>${pending.toLocaleString()}</h2>
        </div>
        <button className="primary-button compact" type="button" disabled={busy || pending <= 0} onClick={() => act("collect")}>
          Collect
        </button>
      </article>

      {PROPERTIES.map((property) => {
        const entry = owned[property.key];
        const locked = !entry && level < property.minLevel;
        const nextCost = entry && entry.upgradeLevel < MAX_PROPERTY_LEVEL ? upgradeCost(property, entry.upgradeLevel + 1) : null;
        const price = entry ? nextCost : property.price;
        const label = entry
          ? nextCost === null ? "Maxed" : `Upgrade $${nextCost.toLocaleString()}`
          : locked ? `Lv ${property.minLevel}` : `$${property.price.toLocaleString()}`;
        return (
          <article className={locked ? "row-card dim" : "row-card"} key={property.key}>
            <div>
              <h3>{property.name}</h3>
              <div className="chips">
                <span><b>${hourlyIncome(property, entry?.upgradeLevel ?? 1)}</b> / hr</span>
                {entry ? <span>Lv {entry.upgradeLevel} / {MAX_PROPERTY_LEVEL}</span> : <span>{property.blurb}</span>}
              </div>
            </div>
            <button
              className={locked || price === null ? "secondary-button compact" : "primary-button compact"}
              type="button"
              disabled={busy || locked || price === null || cash < price}
              onClick={() => act(entry ? "upgrade" : "buy", property.key)}
            >
              {label}
            </button>
          </article>
        );
      })}
      </>
      )}
      {toast}
    </div>
  );
}
