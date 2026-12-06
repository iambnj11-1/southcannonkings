export const FIGHT_ENERGY_COST = 10;
/** Too hurt to fight below this much Health. Resting at the Safe House restores it. */
export const FIGHT_MIN_HEALTH = 20;
export const FIGHT_HEALTH_LOSS_ON_WIN = 5;
export const FIGHT_HEALTH_LOSS_ON_LOSS = 15;

export interface Rival {
  key: string;
  name: string;
  blurb: string;
  minLevel: number;
  /** Compared with the player's power to set the odds. */
  power: number;
  payout: number;
  xp: number;
  heat: number;
}

/**
 * Payouts are set so a fair fight beats street jobs (~$7 per Energy) and an
 * unfair one pays much more. See FIGHT_PLAN notes in GEAR_PLAN.md.
 */
export const RIVALS: Rival[] = [
  { key: "corner_kid", name: "Corner Kid", blurb: "Loud, quick and underfed.", minLevel: 1, power: 22, payout: 100, xp: 20, heat: 2 },
  { key: "block_enforcer", name: "Block Enforcer", blurb: "Collects for the block.", minLevel: 3, power: 34, payout: 220, xp: 35, heat: 3 },
  { key: "eastside_loco", name: "Eastside Loco", blurb: "Runs a crew across the river.", minLevel: 5, power: 50, payout: 520, xp: 60, heat: 4 },
  { key: "crew_captain", name: "Crew Captain", blurb: "Nobody touches him twice.", minLevel: 8, power: 70, payout: 1200, xp: 100, heat: 6 },
  { key: "underboss", name: "The Underboss", blurb: "Decides who works on the block.", minLevel: 10, power: 100, payout: 2800, xp: 180, heat: 8 },
];

export function findRival(key: string) {
  return RIVALS.find((rival) => rival.key === key);
}
