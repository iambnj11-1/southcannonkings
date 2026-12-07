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

export const MAX_OG_RANK = 3;

/**
 * Training. `powerPercent` scales the OG's base power; `costShare` is the percent of the hire price
 * paid to reach that rank. Rank 1 is what you get when you hire.
 */
export const OG_RANKS = [
  { rank: 1, powerPercent: 100, costShare: 0 },
  { rank: 2, powerPercent: 125, costShare: 100 },
  { rank: 3, powerPercent: 150, costShare: 250 },
] as const;

export const findOg = (key: string) => OGS.find((og) => og.key === key);

/** The OG's power at a rank, in whole points. */
export const rankPower = (og: Og, rank: number) => {
  const step = OG_RANKS.find((entry) => entry.rank === Math.min(MAX_OG_RANK, Math.max(1, rank))) ?? OG_RANKS[0];
  return Math.floor((og.power * step.powerPercent) / 100);
};

/** Cost to move an OG up to `rank` (null at or past the top). */
export const trainCost = (og: Og, rank: number) => {
  const step = OG_RANKS.find((entry) => entry.rank === rank);
  return step && rank > 1 ? Math.round((og.price * step.costShare) / 100) : null;
};
export const healCost = (og: Og) => Math.round(og.price * OG_HEAL_COST_SHARE);

/** Your crew grows with you: a new crew slot opens at each of these player levels. */
export const CREW_SLOT_LEVELS = [3, 5, 7, 10, 15] as const;

/** How many crew you can have at a player level. */
export const crewSlotsForLevel = (level: number) => CREW_SLOT_LEVELS.filter((at) => level >= at).length;

/** The level that opens your next crew slot, or null when every slot is open. */
export const nextSlotLevel = (level: number) => CREW_SLOT_LEVELS.find((at) => level < at) ?? null;
