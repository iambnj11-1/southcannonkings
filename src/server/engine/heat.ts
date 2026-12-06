export type HeatBand = "clear" | "watched" | "hot" | "critical" | "locked";

export function getHeatBand(heat: number): HeatBand {
  if (heat >= 85) return "locked";
  if (heat >= 70) return "critical";
  if (heat >= 50) return "hot";
  if (heat >= 30) return "watched";
  return "clear";
}

export function getStreetArrestChance(heat: number) {
  if (heat >= 85) return 8;
  if (heat >= 70) return 4;
  return 0;
}

export function getBustArrestChance(heat: number, securityLevel: number) {
  let chance = heat >= 85 ? 35 : heat >= 70 ? 20 : 10;
  if (securityLevel >= 2) chance = Math.max(5, chance - 5);
  return chance;
}

export function clampHeat(heat: number) {
  return Math.max(0, Math.min(100, Math.trunc(heat)));
}

export function randomPercent() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % 100;
}
