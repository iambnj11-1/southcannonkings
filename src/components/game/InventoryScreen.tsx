"use client";

import { useState } from "react";
import { GearPanel } from "@/components/game/GearPanel";
import { WhipPanel } from "@/components/game/WhipPanel";
import { useToast } from "@/components/shared/useToast";
import type { Car } from "@/server/engine/car-math";
import type { GearTiers } from "@/server/engine/gear-math";

type Tab = "gear" | "whip" | "items";

export function InventoryScreen({
  tiers,
  cars,
  items,
  level,
  cash,
  energy,
  stealOdds,
  garage,
  summary,
}: {
  tiers: GearTiers;
  cars: Car[];
  items: { key: string; name: string; quantity: number }[];
  level: number;
  cash: number;
  energy: number;
  stealOdds: number;
  garage: number;
  summary: string;
}) {
  const [tab, setTab] = useState<Tab>("gear");
  const { toast, show } = useToast();

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Inventory</h1>
        <p className="eyebrow">{summary}</p>
      </div>

      <div className="seg" role="tablist" aria-label="Inventory">
        {([["gear", "Gear"], ["whip", "Whip"], ["items", "Items"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "gear" && <GearPanel tiers={tiers} level={level} cash={cash} show={show} />}
      {tab === "whip" && <WhipPanel cars={cars} cash={cash} energy={energy} stealOdds={stealOdds} garage={garage} show={show} />}
      {tab === "items" &&
        (items.length === 0 ? (
          <p className="screen-note">Nothing in your pockets yet. Parts drop from some jobs and Chop Shop runs.</p>
        ) : (
          items.map((item) => (
            <article className="row-card" key={item.key}>
              <div><h3>{item.name}</h3></div>
              <span className="count">x{item.quantity}</span>
            </article>
          ))
        ))}
      {toast}
    </div>
  );
}
