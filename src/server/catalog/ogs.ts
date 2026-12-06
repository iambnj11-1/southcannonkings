export type OgRole = "lookout" | "muscle";

export interface Og {
  key: string;
  name: string;
  role: OgRole;
  blurb: string;
  price: number;
  minLevel: number;
  /** Lookouts: points taken off the raid chance. Muscle: points added to Defense. */
  power: number;
}

export const OGS: Og[] = [
  { key: "lil_dre", name: "Lil' Dre", role: "lookout", blurb: "Sees trouble coming.", price: 600, minLevel: 3, power: 4 },
  { key: "big_ro", name: "Big Ro", role: "muscle", blurb: "Stands in the doorway.", price: 900, minLevel: 4, power: 10 },
  { key: "mama_tee", name: "Mama Tee", role: "lookout", blurb: "Knows every window on the block.", price: 2400, minLevel: 7, power: 8 },
  { key: "unc", name: "Unc", role: "muscle", blurb: "Old school. Nobody argues.", price: 4000, minLevel: 9, power: 22 },
];

/** An injured OG heals on their own after this long. */
export const OG_INJURY_MS = 30 * 60 * 1000;
/** Paying to heal an OG right away costs this share of their hire price. */
export const OG_HEAL_COST_SHARE = 0.15;

export const findOg = (key: string) => OGS.find((og) => og.key === key);
export const healCost = (og: Og) => Math.round(og.price * OG_HEAL_COST_SHARE);
