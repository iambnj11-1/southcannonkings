/** Things you can buy at Cannon Corner to get health back. */
export const HEALTH_ITEMS = [
  { key: "bandages", name: "Bandages", description: "Restore 20 health.", cost: 60, healthRestore: 20 },
  { key: "first_aid_kit", name: "First Aid Kit", description: "Restore 50 health.", cost: 140, healthRestore: 50 },
] as const;

export type HealthItem = (typeof HEALTH_ITEMS)[number];

export const findHealthItem = (key: string) => HEALTH_ITEMS.find((item) => item.key === key);

/** Health at or below this shows a warning: one bad raid (15 damage) twice over would finish you. */
export const LOW_HEALTH = 30;

/**
 * The Clinic patches you all the way up, no cooldown. It costs more per missing point as you level, so it
 * stays worth using but is cheaper than a quiet rest only when you are badly hurt.
 */
export function clinicCost(missingHealth: number, level: number) {
  if (missingHealth <= 0) return 0;
  return missingHealth * (3 + Math.max(1, level));
}
