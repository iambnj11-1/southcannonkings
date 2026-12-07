import { env } from "cloudflare:workers";
import { projectHeat } from "@/server/engine/danger";

interface HeatDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
}

/**
 * Brings a character row up to date with Heat that has cooled off, and saves it. Like Energy, the write only
 * lands if Heat and its clock have not changed in the meantime, so an action at the same moment is never
 * overwritten.
 */
export async function applyHeatDecay<T extends Record<string, unknown>>(row: T, now = Date.now()): Promise<T> {
  const heat = Number(row.heat ?? 0);
  const syncedAt = Number(row.heat_synced_at ?? 0);
  const next = projectHeat(heat, syncedAt, now);
  if (next.heat === heat && next.syncedAt === syncedAt) return row;

  const database = (env as unknown as { DB: HeatDatabase }).DB;
  await database
    .prepare("UPDATE characters SET heat = ?, heat_synced_at = ? WHERE id = ? AND heat = ? AND heat_synced_at = ?")
    .bind(next.heat, next.syncedAt, row.id, heat, syncedAt)
    .run();
  return { ...row, heat: next.heat, heat_synced_at: next.syncedAt };
}
