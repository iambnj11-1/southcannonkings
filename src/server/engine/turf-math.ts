import { MAX_PROPERTY_LEVEL, UPGRADE_COST_SHARE, UPGRADE_INCOME_STEP, type Property } from "@/server/catalog/properties";

export interface OwnedProperty {
  quantity: number;
  upgradeLevel: number;
}

export function upgradeCost(property: Property, toLevel: number) {
  return Math.round(property.price * UPGRADE_COST_SHARE * (toLevel - 1));
}

/** Whole dollars per hour at a given upgrade level. */
export function hourlyIncome(property: Property, level: number) {
  return Math.floor(property.income * (1 + (level - 1) * UPGRADE_INCOME_STEP));
}

type Check = { ok: true; cost: number; toLevel: number } | { ok: false; reason: string };

export function checkPropertyBuy(input: { property?: Property; level: number; cash: number; owned?: OwnedProperty }): Check {
  const { property, level, cash, owned } = input;
  if (!property) return { ok: false, reason: "Unknown property." };
  if (owned) return { ok: false, reason: `You already own ${property.name}.` };
  if (level < property.minLevel) return { ok: false, reason: `Reach Level ${property.minLevel} to buy ${property.name}.` };
  if (cash < property.price) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost: property.price, toLevel: 1 };
}

export function checkPropertyUpgrade(input: { property?: Property; cash: number; owned?: OwnedProperty }): Check {
  const { property, cash, owned } = input;
  if (!property) return { ok: false, reason: "Unknown property." };
  if (!owned) return { ok: false, reason: `Buy ${property.name} first.` };
  if (owned.upgradeLevel >= MAX_PROPERTY_LEVEL) return { ok: false, reason: `${property.name} is fully upgraded.` };
  const toLevel = owned.upgradeLevel + 1;
  const cost = upgradeCost(property, toLevel);
  if (cash < cost) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost, toLevel };
}

/** Cash earned between two moments. Pure, so the screen can show a live total. */
export function calculatePassiveIncome(
  quantity: number,
  upgradeLevel: number,
  hourlyIncome: number,
  lastSyncedAt: number,
  now: number,
) {
  if (quantity <= 0 || now <= lastSyncedAt) return 0;
  const elapsedHours = (now - lastSyncedAt) / (60 * 60 * 1000);
  return Math.floor(elapsedHours * quantity * hourlyIncome * (1 + (upgradeLevel - 1) * 0.2));
}
