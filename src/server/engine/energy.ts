import { env } from "cloudflare:workers";
import { projectEnergy } from "@/server/engine/energy-math";

interface EnergyDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
}

/**
 * Brings a character row up to date with regenerated Energy and saves it.
 * The write only lands if Energy has not changed in the meantime, so a spend
 * that happens at the same moment is never overwritten.
 */
export async function applyEnergyRegen<T extends Record<string, unknown>>(row: T, now = Date.now()): Promise<T> {
  const energy = Number(row.energy ?? 0);
  const maxEnergy = Number(row.max_energy ?? 100);
  const syncedAt = Number(row.energy_synced_at ?? 0);
  const next = projectEnergy(energy, maxEnergy, syncedAt, now);

  if (next.energy === energy && next.syncedAt === syncedAt) return row;

  const database = (env as unknown as { DB: EnergyDatabase }).DB;
  await database
    .prepare("UPDATE characters SET energy = ?, energy_synced_at = ? WHERE id = ? AND energy = ? AND energy_synced_at = ?")
    .bind(next.energy, next.syncedAt, row.id, energy, syncedAt)
    .run();

  return { ...row, energy: next.energy, energy_synced_at: next.syncedAt };
}
