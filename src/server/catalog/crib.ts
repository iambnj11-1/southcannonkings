export interface CribLevel {
  level: number;
  name: string;
  /** Free for level 1. */
  price: number;
  minLevel: number;
  garage: number;
  crewSlots: number;
}

export const CRIB_LEVELS: CribLevel[] = [
  { level: 1, name: "Back-room Apartment", price: 0, minLevel: 1, garage: 3, crewSlots: 1 },
  { level: 2, name: "Corner House", price: 4000, minLevel: 6, garage: 4, crewSlots: 2 },
  { level: 3, name: "Block House", price: 12000, minLevel: 10, garage: 5, crewSlots: 3 },
];

export interface SecurityLevel {
  level: number;
  name: string;
  price: number;
  minLevel: number;
  /** Total raid Defense at this level (not added on top of lower levels). */
  defense: number;
}

export const SECURITY_LEVELS: SecurityLevel[] = [
  { level: 1, name: "Locks", price: 300, minLevel: 1, defense: 6 },
  { level: 2, name: "Cameras", price: 900, minLevel: 4, defense: 14 },
  { level: 3, name: "Alarm + gate", price: 2500, minLevel: 8, defense: 26 },
];

/** Share of a deposit the bank keeps (rounded up, at least $1). */
export const DEPOSIT_FEE_RATE = 0.05;

export const findCribLevel = (level: number) => CRIB_LEVELS.find((entry) => entry.level === level);
export const findSecurityLevel = (level: number) => SECURITY_LEVELS.find((entry) => entry.level === level);
