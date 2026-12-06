export const XP_THRESHOLDS: Record<number, number> = {
  1: 120,
  2: 180,
  3: 260,
  4: 340,
  5: 420,
};

export function xpNeededForLevel(level: number) {
  if (XP_THRESHOLDS[level]) return XP_THRESHOLDS[level];
  return 500 + (level - 5) * 100;
}
