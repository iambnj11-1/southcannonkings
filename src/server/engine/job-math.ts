/** Street-job success chance: 55 + 3 per attribute point − Heat, kept to 35–90, then plus Vehicle points (never above 90). */
export function streetJobSuccessChance(attributeValue: number, heat: number, vehicleBonus = 0) {
  const base = Math.max(35, Math.min(90, 55 + attributeValue * 3 - heat));
  return Math.min(90, base + vehicleBonus);
}
