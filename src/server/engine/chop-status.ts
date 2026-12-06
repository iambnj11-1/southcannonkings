import { env } from "cloudflare:workers";
import { CHOP_VEHICLES } from "@/server/catalog/chop-shop";

interface ChopStatusDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
    };
  };
}

/** A small read of the chop bay for the Home screen: the teardown in progress, and the shop's Security level. */
export async function getChopSummary(characterId: string) {
  const database = (env as unknown as { DB: ChopStatusDatabase }).DB;
  const active = await database
    .prepare(
      "SELECT vehicle_key, completes_at FROM chop_jobs WHERE character_id = ? AND status = 'in_progress' ORDER BY started_at DESC LIMIT 1",
    )
    .bind(characterId)
    .first<{ vehicle_key: string; completes_at: number }>();
  const shop = await database
    .prepare("SELECT security_level FROM chop_shops WHERE character_id = ?")
    .bind(characterId)
    .first<{ security_level: number }>();

  return {
    active: active
      ? {
          vehicle: CHOP_VEHICLES.find((vehicle) => vehicle.key === active.vehicle_key)?.name ?? "Vehicle",
          completesAt: Number(active.completes_at),
        }
      : null,
    securityLevel: Number(shop?.security_level ?? 1),
  };
}
