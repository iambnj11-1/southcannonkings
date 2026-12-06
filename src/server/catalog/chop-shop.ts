export interface ChopVehicle {
  key: string;
  name: string;
  basePayout: number;
  teardownMinutes: number;
  heatGain: number;
  riskPercent: number;
}

export const CHOP_ENERGY_COST = 12;

export const CHOP_VEHICLES: ChopVehicle[] = [
  {
    key: "old_school_sedan",
    name: "Old-School Sedan",
    basePayout: 140,
    teardownMinutes: 8,
    heatGain: 8,
    riskPercent: 18,
  },
  {
    key: "south_cannon_coupe",
    name: "South Cannon Coupe",
    basePayout: 210,
    teardownMinutes: 12,
    heatGain: 12,
    riskPercent: 28,
  },
];
