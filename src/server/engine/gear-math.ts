import { findGear, type GearItem, type GearSlot } from "@/server/catalog/gear";

export type GearTiers = Partial<Record<GearSlot, number>>;

export interface GearBonuses {
  attack: number;
  defense: number;
  jobSuccess: number;
}

/** The bonus of the tier owned in each slot (owning a tier means it is equipped). */
export function gearBonuses(tiers: GearTiers): GearBonuses {
  const bonus = (slot: GearSlot) => {
    const tier = tiers[slot];
    return tier ? findGear(slot, tier)?.bonus ?? 0 : 0;
  };
  return { attack: bonus("weapon"), defense: bonus("armor"), jobSuccess: bonus("vehicle") };
}

export function checkGearPurchase(input: {
  item: GearItem | undefined;
  level: number;
  cash: number;
  currentTier: number;
}): { ok: true } | { ok: false; reason: string } {
  const { item, level, cash, currentTier } = input;
  if (!item) return { ok: false, reason: "Unknown gear." };
  if (currentTier >= item.tier) return { ok: false, reason: `You already own ${item.name} or better.` };
  if (level < item.minLevel) return { ok: false, reason: `${item.name} unlocks at Level ${item.minLevel}.` };
  if (cash < item.price) return { ok: false, reason: `Not enough cash. ${item.name} costs $${item.price}.` };
  return { ok: true };
}
