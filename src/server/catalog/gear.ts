export type GearSlot = "weapon" | "armor" | "vehicle";

export interface GearItem {
  slot: GearSlot;
  tier: 1 | 2 | 3;
  name: string;
  price: number;
  minLevel: number;
  /** Attack for weapons, Defense for armor, street-job success points for vehicles. */
  bonus: number;
}

export const GEAR_SLOTS: { slot: GearSlot; label: string; stat: string }[] = [
  { slot: "weapon", label: "Weapon", stat: "Attack" },
  { slot: "armor", label: "Armor", stat: "Defense" },
  { slot: "vehicle", label: "Vehicle", stat: "Job success" },
];

/** Prices follow GEAR_PLAN.md: tier 1 ≈ 0.6 of a full Energy bar, tier 2 ≈ 2.5, tier 3 ≈ 8. */
export const GEAR: GearItem[] = [
  { slot: "weapon", tier: 1, name: "Tire Iron", price: 450, minLevel: 1, bonus: 3 },
  { slot: "weapon", tier: 2, name: "Street Pistol", price: 1800, minLevel: 5, bonus: 8 },
  { slot: "weapon", tier: 3, name: "Custom Shotgun", price: 6000, minLevel: 8, bonus: 15 },
  { slot: "armor", tier: 1, name: "Work Jacket", price: 450, minLevel: 1, bonus: 3 },
  { slot: "armor", tier: 2, name: "Kevlar Vest", price: 1800, minLevel: 5, bonus: 8 },
  { slot: "armor", tier: 3, name: "Reinforced Vest", price: 6000, minLevel: 8, bonus: 15 },
  { slot: "vehicle", tier: 1, name: "Beater Sedan", price: 500, minLevel: 1, bonus: 3 },
  { slot: "vehicle", tier: 2, name: "Sport Coupe", price: 2000, minLevel: 5, bonus: 6 },
  { slot: "vehicle", tier: 3, name: "Tuned Muscle", price: 6500, minLevel: 8, bonus: 9 },
];

export function findGear(slot: string, tier: number) {
  return GEAR.find((item) => item.slot === slot && item.tier === tier);
}
