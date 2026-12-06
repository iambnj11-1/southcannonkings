export const SECURITY_UPGRADE_COST = 650;
export const TOOLS_UPGRADE_COST = 900;
export const BAY_UPGRADE_COST = 1250;
export const RECOVERY_PASS_COST = 1650;

export const ECONOMIC_LADDER = [
  { name: "Chop Shop Security Level 2", cost: 650, implemented: true },
  { name: "Chop Shop Tools Level 2", cost: 900, implemented: false },
  { name: "Chop Shop Bay Level 2", cost: 1250, implemented: false },
  { name: "Cannon Corner Recovery Capacity", cost: 1650, implemented: false },
  { name: "South Cannon Car Wash", cost: 2400, implemented: false },
  { name: "Chop Shop Security Level 3", cost: 3000, implemented: false },
  { name: "Boxing Gym Starter Package", cost: 3800, implemented: false },
  { name: "Velvet Lounge Front", cost: 5500, implemented: false },
  { name: "Downtown Access Preparation", cost: 7500, implemented: false },
  { name: "Chop Shop Tools Level 3", cost: 9000, implemented: false },
] as const;
