export const SAFE_HOUSE_REST_COOLDOWN_MS = 45 * 60 * 1000;
export const FREE_NAP_COOLDOWN_MS = 10 * 60 * 1000;
export const FREE_NAP_ENERGY = 15;

export const CANNON_CORNER_ITEMS = [
  {
    key: "breakfast_plate",
    name: "Breakfast Plate",
    description: "Restore 25 Energy.",
    cost: 42,
    energyRestore: 35,
  },
  {
    key: "cold_water",
    name: "Cold Water",
    description: "Restore 10 Energy.",
    cost: 18,
    energyRestore: 15,
  },
] as const;
