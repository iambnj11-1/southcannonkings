export type StreetJobKey = "courier" | "swap" | "lookout";

export interface StreetJob {
  key: StreetJobKey;
  name: string;
  description: string;
  energyCost: number;
  basePayout: number;
  heatGain: number;
  xpGain: number;
  attribute: "strength" | "dexterity" | "endurance" | "intelligence" | "charisma" | "streetSmarts";
}

export const STREET_JOBS: StreetJob[] = [
  {
    key: "courier",
    name: "Corner Courier",
    description: "Carry a sealed package across South Cannon.",
    energyCost: 8,
    basePayout: 55,
    heatGain: 2,
    xpGain: 18,
    attribute: "dexterity",
  },
  {
    key: "swap",
    name: "Clean Parts Swap",
    description: "Trade parts without drawing attention.",
    energyCost: 12,
    basePayout: 85,
    heatGain: 3,
    xpGain: 24,
    attribute: "streetSmarts",
  },
  {
    key: "lookout",
    name: "Block Lookout",
    description: "Watch the block and read the timing.",
    energyCost: 10,
    basePayout: 70,
    heatGain: 1,
    xpGain: 20,
    attribute: "intelligence",
  },
];
