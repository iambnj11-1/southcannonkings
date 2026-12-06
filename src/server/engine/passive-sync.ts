import { env } from "cloudflare:workers";
import { PROPERTY_INCOME_PER_HOUR } from "@/server/catalog/properties";

interface PassiveDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export function calculatePassiveIncome(
  quantity: number,
  upgradeLevel: number,
  hourlyIncome: number,
  lastSyncedAt: number,
  now: number,
) {
  if (quantity <= 0 || now <= lastSyncedAt) return 0;
  const elapsedHours = (now - lastSyncedAt) / (60 * 60 * 1000);
  return Math.floor(elapsedHours * quantity * hourlyIncome * (1 + (upgradeLevel - 1) * 0.2));
}

export async function syncPassiveIncome(characterId: string, now = Date.now()) {
  const database = (env as unknown as { DB: PassiveDatabase }).DB;
  const character = await database
    .prepare("SELECT id, cash, last_synced_at FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ id: string; cash: number; last_synced_at: number }>();

  if (!character) {
    return { ok: false as const, reason: "Character not found.", cashEarned: 0 };
  }

  const properties = await database
    .prepare(
      "SELECT property_key, quantity, upgrade_level FROM character_properties WHERE character_id = ?",
    )
    .bind(characterId)
    .all<{ property_key: string; quantity: number; upgrade_level: number }>();

  let cashEarned = 0;
  for (const property of properties.results) {
    cashEarned += calculatePassiveIncome(
      property.quantity,
      property.upgrade_level,
      PROPERTY_INCOME_PER_HOUR[property.property_key] ?? 0,
      character.last_synced_at,
      now,
    );
  }

  const statements = cashEarned > 0
    ? [
        database
          .prepare(
            "UPDATE characters SET cash = cash + ?, last_synced_at = ? WHERE id = ? AND last_synced_at = ?",
          )
          .bind(cashEarned, now, characterId, character.last_synced_at),
        database
          .prepare(
            "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'empire', 'Collected lazy passive property income.', ?, 0, ?)",
          )
          .bind(crypto.randomUUID(), characterId, cashEarned, now),
      ]
    : [
        database
          .prepare(
            "UPDATE characters SET last_synced_at = ? WHERE id = ? AND last_synced_at = ?",
          )
          .bind(now, characterId, character.last_synced_at),
      ];

  await database.batch(statements);

  return { ok: true as const, cashEarned };
}
