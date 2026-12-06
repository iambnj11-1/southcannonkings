import { env } from "cloudflare:workers";
import { CANNON_CORNER_ITEMS } from "@/server/catalog/recovery";

interface RecoveryDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export async function buyRecovery(characterId: string, itemKey: string) {
  const database = (env as unknown as { DB: RecoveryDatabase }).DB;
  const item = CANNON_CORNER_ITEMS.find((entry) => entry.key === itemKey) as
    | { key: string; name: string; description: string; cost: number; energyRestore: number }
    | undefined;
  if (!item) return { ok: false as const, reason: "Unknown Cannon Corner item." };

  const character = await database
    .prepare("SELECT cash, energy, max_energy, recovery_discount_level FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ cash: number; energy: number; max_energy: number; recovery_discount_level: number }>();

  if (!character) return { ok: false as const, reason: "Character not found." };
  const effectiveCost = Number(character.recovery_discount_level) >= 1
    ? item.key === "cold_water"
      ? 14
      : item.key === "breakfast_plate"
        ? 34
        : item.cost
    : item.cost;
  if (character.cash < effectiveCost) return { ok: false as const, reason: "Not enough cash." };
  if (character.energy >= character.max_energy) {
    return { ok: false as const, reason: "Energy is already full." };
  }

  const restoredEnergy = Math.min(character.max_energy, character.energy + item.energyRestore);
  const update = database
    .prepare(
      "UPDATE characters SET cash = cash - ?, energy = ? WHERE id = ? AND cash >= ?",
    )
    .bind(effectiveCost, restoredEnergy, characterId, effectiveCost);
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'recovery', ?, ?, 0, ?)",
    )
    .bind(
      crypto.randomUUID(),
      characterId,
      `Bought ${item.name} at Cannon Corner.`,
      -effectiveCost,
      Date.now(),
    );

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>([update, log]);
  if (!result[0]?.success || result[0].meta.changes !== 1) {
    return { ok: false as const, reason: "The purchase could not be committed." };
  }

  return { ok: true as const, energy: restoredEnergy, cashCost: effectiveCost };
}
