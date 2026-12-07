import { findCar } from "@/server/catalog/cars";
import { GEAR_SLOTS, findGear } from "@/server/catalog/gear";
import { carBonuses, type Car } from "@/server/engine/car-math";
import type { GearTiers } from "@/server/engine/gear-math";

/** Pure and safe to import from the browser. */
export interface LoadoutRow {
  key: "weapon" | "armor" | "ride";
  label: string;
  /** What you have, or null when the slot is empty. */
  name: string | null;
  detail: string;
}

/**
 * What you are carrying right now: the weapon and armor you own, and the ride you are driving.
 * Buying and upgrading happens at the Armory; this only shows what is on hand.
 */
export function loadoutRows(tiers: GearTiers, ride: Car | undefined): LoadoutRow[] {
  const rows: LoadoutRow[] = GEAR_SLOTS.map(({ slot, label, stat }) => {
    const tier = tiers[slot];
    const item = tier ? findGear(slot, tier) : undefined;
    return {
      key: slot,
      label,
      name: item?.name ?? null,
      detail: item ? `+${item.bonus} ${stat}` : "Nothing yet. Buy one at the Armory.",
    };
  });

  const model = ride ? findCar(ride.modelKey) : undefined;
  if (ride && model) {
    const bonus = carBonuses(ride, model);
    const parts = [`${ride.condition}% condition`, `+${bonus.jobSuccess}% jobs`];
    if (bonus.heatReduction > 0) parts.push(`-${bonus.heatReduction} Heat per job`);
    if (bonus.bustReduction > 0) parts.push(`-${bonus.bustReduction}% bust risk`);
    if (bonus.defense > 0) parts.push(`+${bonus.defense} Defense`);
    rows.push({ key: "ride", label: "Ride", name: model.name, detail: parts.join(" · ") });
  } else {
    rows.push({ key: "ride", label: "Ride", name: null, detail: "No ride. Steal one in the Garage." });
  }
  return rows;
}

const STATS = [
  ["strength", "Strength"],
  ["dexterity", "Dexterity"],
  ["endurance", "Endurance"],
  ["intelligence", "Intelligence"],
  ["charisma", "Charisma"],
  ["street_smarts", "Street Smarts"],
] as const;

/** The six attributes with their current values, for the Loadout's stats section. Missing values show as 0. */
export function characterStats(character: Record<string, unknown>) {
  return STATS.map(([column, label]) => ({ label, value: Number(character[column] ?? 0) }));
}
