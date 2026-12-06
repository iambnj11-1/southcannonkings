import { ENERGY_REGEN_AMOUNT, ENERGY_REGEN_INTERVAL_MS } from "@/server/catalog/energy";

export interface EnergyState {
  energy: number;
  /** The moment the current regen tick started. */
  syncedAt: number;
  /** When the next point arrives, or null when the bar is full. */
  nextTickAt: number | null;
}

/**
 * Works out the current Energy from a timestamp, so no background job is needed.
 * A full bar restarts its clock at `now`, so spending Energy never grants a backlog.
 */
export function projectEnergy(energy: number, maxEnergy: number, syncedAt: number, now: number): EnergyState {
  if (energy >= maxEnergy) return { energy, syncedAt: now, nextTickAt: null };

  const start = syncedAt > 0 && syncedAt <= now ? syncedAt : now;
  const ticks = Math.floor((now - start) / ENERGY_REGEN_INTERVAL_MS);
  const projected = Math.min(maxEnergy, energy + ticks * ENERGY_REGEN_AMOUNT);

  if (projected >= maxEnergy) return { energy: maxEnergy, syncedAt: now, nextTickAt: null };

  const tickStart = start + ticks * ENERGY_REGEN_INTERVAL_MS;
  return { energy: projected, syncedAt: tickStart, nextTickAt: tickStart + ENERGY_REGEN_INTERVAL_MS };
}
