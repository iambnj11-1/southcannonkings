/** Street-job success chance: 55 + 3 per attribute point − Heat, kept to 35–90, then plus Vehicle points (never above 90). */
export function streetJobSuccessChance(attributeValue: number, heat: number, vehicleBonus = 0) {
  const base = Math.max(35, Math.min(90, 55 + attributeValue * 3 - heat));
  return Math.min(90, base + vehicleBonus);
}

export type JobEvent = "bonus" | "tipoff" | "heat";

export const EVENT_BONUS_SHARE = 0.3;
export const EVENT_TIPOFF_ENERGY = 3;
export const EVENT_HEAT_SPIKE = 3;

/** What happens on a successful job. `roll` is 0–99: 10% bonus find, 6% tip-off, 8% heat spike, 76% nothing. */
export function rollJobEvent(roll: number): JobEvent | null {
  if (roll < 10) return "bonus";
  if (roll < 16) return "tipoff";
  if (roll < 24) return "heat";
  return null;
}

/** Cash for a job: full base pay on success (plus the bonus find), a share of it on failure. */
export function jobPayout(basePayout: number, succeeded: boolean, failPayoutShare: number, event: JobEvent | null) {
  if (!succeeded) return Math.floor(basePayout * failPayoutShare);
  return basePayout + (event === "bonus" ? Math.floor(basePayout * EVENT_BONUS_SHARE) : 0);
}
