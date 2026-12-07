"use client";

import { GearPanel } from "@/components/game/GearPanel";
import { useToast } from "@/components/shared/useToast";
import type { GearTiers } from "@/server/engine/gear-math";

/** The Armory: what is for sale, and what you can upgrade. What you already own is in the Crib's Loadout. */
export function ArmoryScreen({ tiers, level, cash, summary }: { tiers: GearTiers; level: number; cash: number; summary: string }) {
  const { toast, show } = useToast();

  return (
    <div className="screen">
      <div className="screen-title">
        <h1>Armory</h1>
        <p className="eyebrow">{summary}</p>
      </div>
      <GearPanel tiers={tiers} level={level} cash={cash} show={show} />
      {toast}
    </div>
  );
}
