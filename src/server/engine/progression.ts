import { xpNeededForLevel } from "@/server/catalog/progression";

export { xpNeededForLevel };

export function applyXp(level: number, xp: number, xpGain: number) {
  let newLevel = level;
  let newXp = xp + xpGain;
  let levelsGained = 0;
  let skillPointsGained = 0;

  while (newXp >= xpNeededForLevel(newLevel)) {
    newXp -= xpNeededForLevel(newLevel);
    newLevel += 1;
    levelsGained += 1;
    skillPointsGained += 1;
  }

  return { level: newLevel, xp: newXp, levelsGained, skillPointsGained };
}
