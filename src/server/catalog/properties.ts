export interface Property {
  key: string;
  name: string;
  blurb: string;
  price: number;
  minLevel: number;
  /** Dollars per hour at level 1. */
  income: number;
}

export const MAX_PROPERTY_LEVEL = 4;
/** Each upgrade level adds this share of the base income. */
export const UPGRADE_INCOME_STEP = 0.2;
/** Upgrading to level N costs price × this share × (N − 1). */
export const UPGRADE_COST_SHARE = 0.25;

export const PROPERTIES: Property[] = [
  { key: "cannon_car_wash", name: "Cannon Car Wash", blurb: "Cash business. Slow and steady.", price: 2400, minLevel: 5, income: 35 },
  { key: "velvet_lounge", name: "Velvet Lounge Front", blurb: "Late nights, big envelopes.", price: 5500, minLevel: 8, income: 120 },
];

export const PROPERTY_INCOME_PER_HOUR: Record<string, number> = Object.fromEntries(
  PROPERTIES.map((property) => [property.key, property.income]),
);

export const findProperty = (key: string) => PROPERTIES.find((property) => property.key === key);
