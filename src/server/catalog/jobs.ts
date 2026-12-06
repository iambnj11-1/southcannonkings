export type JobTier = 1 | 2 | 3 | 4;

export type JobAttribute = "strength" | "dexterity" | "endurance" | "intelligence" | "charisma" | "streetSmarts";

export interface StreetJob {
  key: string;
  name: string;
  description: string;
  tier: JobTier;
  energyCost: number;
  basePayout: number;
  heatGain: number;
  xpGain: number;
  attribute: JobAttribute;
}

export interface TierRules {
  tier: JobTier;
  label: string;
  minLevel: number;
  /** Share of the base pay you still get when the job fails. */
  failPayoutShare: number;
  /** Extra Heat on top of the job's own Heat when it fails. */
  failExtraHeat: number;
  /** Percent chance of arrest when the job fails, on top of the high-Heat arrest chance. */
  failArrestChance: number;
}

export const TIERS: TierRules[] = [
  { tier: 1, label: "I", minLevel: 1, failPayoutShare: 0.35, failExtraHeat: 2, failArrestChance: 0 },
  { tier: 2, label: "II", minLevel: 3, failPayoutShare: 0.35, failExtraHeat: 2, failArrestChance: 0 },
  { tier: 3, label: "III", minLevel: 6, failPayoutShare: 0.35, failExtraHeat: 2, failArrestChance: 5 },
  { tier: 4, label: "IV", minLevel: 10, failPayoutShare: 0, failExtraHeat: 3, failArrestChance: 15 },
];

export const findTier = (tier: JobTier) => TIERS.find((entry) => entry.tier === tier)!;

/** Pay per Energy climbs by tier: about $7, $11, $16, $24. See JOBS_PLAN.md. */
export const STREET_JOBS: StreetJob[] = [
  { key: "courier", name: "Corner Courier", description: "Carry a sealed package across South Cannon.", tier: 1, energyCost: 8, basePayout: 55, heatGain: 2, xpGain: 18, attribute: "dexterity" },
  { key: "swap", name: "Clean Parts Swap", description: "Trade parts without drawing attention.", tier: 1, energyCost: 12, basePayout: 85, heatGain: 3, xpGain: 24, attribute: "streetSmarts" },
  { key: "lookout", name: "Block Lookout", description: "Watch the block and read the timing.", tier: 1, energyCost: 10, basePayout: 70, heatGain: 1, xpGain: 20, attribute: "intelligence" },

  { key: "collection", name: "Corner Store Collection", description: "Remind a few owners who protects them.", tier: 2, energyCost: 14, basePayout: 150, heatGain: 4, xpGain: 36, attribute: "strength" },
  { key: "night_haul", name: "Night Haul", description: "Move heavy cargo before sunrise.", tier: 2, energyCost: 14, basePayout: 140, heatGain: 3, xpGain: 34, attribute: "endurance" },
  { key: "fence", name: "Smooth Talk the Fence", description: "Sell what you moved for a better price.", tier: 2, energyCost: 12, basePayout: 130, heatGain: 3, xpGain: 30, attribute: "charisma" },

  { key: "warehouse", name: "Warehouse Run", description: "In and out before the guard makes his round.", tier: 3, energyCost: 18, basePayout: 290, heatGain: 6, xpGain: 55, attribute: "dexterity" },
  { key: "numbers", name: "Numbers Spot", description: "Run the books for a spot that pays well.", tier: 3, energyCost: 16, basePayout: 255, heatGain: 5, xpGain: 50, attribute: "intelligence" },
  { key: "shakedown", name: "Shakedown", description: "Collect from someone who owes and knows it.", tier: 3, energyCost: 20, basePayout: 330, heatGain: 7, xpGain: 62, attribute: "strength" },

  { key: "truck_tip", name: "Armored Truck Tip", description: "A tip, a route and one narrow window.", tier: 4, energyCost: 26, basePayout: 640, heatGain: 10, xpGain: 110, attribute: "intelligence" },
  { key: "dockside", name: "Dockside Heist", description: "A long night at the docks. Nobody leaves light.", tier: 4, energyCost: 28, basePayout: 700, heatGain: 11, xpGain: 120, attribute: "endurance" },
  { key: "back_room", name: "Casino Back Room", description: "Talk your way to where the money sits.", tier: 4, energyCost: 24, basePayout: 580, heatGain: 9, xpGain: 100, attribute: "charisma" },
];

export const findStreetJob = (key: string) => STREET_JOBS.find((job) => job.key === key);

/** The database column that holds a job's attribute. */
export const attributeColumn = (attribute: JobAttribute) => (attribute === "streetSmarts" ? "street_smarts" : attribute);
