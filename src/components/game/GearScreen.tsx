"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GEAR, GEAR_SLOTS, findGear, type GearSlot } from "@/server/catalog/gear";
import type { GearTiers } from "@/server/engine/gear-math";
import { gearBonuses } from "@/server/engine/gear-math";
import { useToast } from "@/components/shared/useToast";

export function GearScreen({ tiers, level, cash }: { tiers: GearTiers; level: number; cash: number }) {
  const router = useRouter();
  const [slot, setSlot] = useState<GearSlot>("weapon");
  const [busy, setBusy] = useState(false);
  const { toast, show } = useToast();
  const bonuses = gearBonuses(tiers);
  const slotInfo = GEAR_SLOTS.find((entry) => entry.slot === slot)!;

  async function buy(tier: number) {
    setBusy(true);
    const response = await fetch("/api/gear", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slot, tier }),
    });
    const result = await response.json();
    show(result.ok ? `Bought ${result.item.name} for $${result.item.price}.` : result.reason);
    setBusy(false);
    if (result.ok) router.refresh();
  }

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Gear</h1>
        <p className="eyebrow">Atk +{bonuses.attack} · Def +{bonuses.defense} · Jobs +{bonuses.jobSuccess}%</p>
      </div>

      <div className="slot-row" role="tablist" aria-label="Gear slots">
        {GEAR_SLOTS.map((entry) => {
          const owned = tiers[entry.slot] ? findGear(entry.slot, tiers[entry.slot]!) : undefined;
          return (
            <button
              key={entry.slot}
              type="button"
              role="tab"
              aria-selected={slot === entry.slot}
              className={owned ? "slot filled" : "slot"}
              onClick={() => setSlot(entry.slot)}
            >
              <strong>{entry.label}</strong>
              <small>{owned ? owned.name : "Empty"}</small>
            </button>
          );
        })}
      </div>

      {GEAR.filter((item) => item.slot === slot).map((item) => {
        const owned = tiers[slot] ?? 0;
        const isCurrent = owned === item.tier;
        const isOwned = owned >= item.tier;
        const locked = level < item.minLevel;
        const label = isCurrent ? "Equipped" : isOwned ? "Owned" : locked ? `Lv ${item.minLevel}` : `$${item.price.toLocaleString()}`;
        return (
          <article className={locked && !isOwned ? "row-card dim" : "row-card"} key={`${item.slot}-${item.tier}`}>
            <div>
              <h3>{item.name}</h3>
              <div className="chips">
                <span><b>+{item.bonus}{slot === "vehicle" ? "%" : ""}</b> {slotInfo.stat}</span>
                {!isOwned && <span>${item.price.toLocaleString()}</span>}
              </div>
            </div>
            <button
              className={isOwned || locked ? "secondary-button compact" : "primary-button compact"}
              type="button"
              disabled={busy || isOwned || locked || cash < item.price}
              onClick={() => buy(item.tier)}
            >
              {label}
            </button>
          </article>
        );
      })}
      {toast}
    </div>
  );
}
