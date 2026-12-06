/** Flat points from gear and the whip. */
export interface CombatBonuses {
  attack: number;
  defense: number;
}

export interface FighterStats {
  strength: number;
  endurance: number;
  level: number;
}

/** Strength and Endurance count double, Level counts double, gear adds flat points. */
export function fighterPower(stats: FighterStats, gear: CombatBonuses) {
  return stats.strength * 2 + stats.endurance * 2 + stats.level * 2 + gear.attack + gear.defense;
}

/** 50% when evenly matched, ±2 points per point of power difference, kept to 10–90. */
export function fightWinChance(playerPower: number, rivalPower: number) {
  return Math.max(10, Math.min(90, 50 + (playerPower - rivalPower) * 2));
}
