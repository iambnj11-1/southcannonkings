import { env } from "cloudflare:workers";
import { findGear, type GearSlot } from "@/server/catalog/gear";
import { checkGearPurchase, type GearTiers } from "@/server/engine/gear-math";

interface GearDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: GearDatabase }).DB;

export async function getGearTiers(characterId: string): Promise<GearTiers> {
  const { results } = await db()
    .prepare("SELECT slot, tier FROM character_gear WHERE character_id = ?")
    .bind(characterId)
    .all<{ slot: GearSlot; tier: number }>();
  const tiers: GearTiers = {};
  // Old Vehicle rows are ignored: cars live in the Whip now.
  for (const row of results) if (row.slot === "weapon" || row.slot === "armor") tiers[row.slot] = Number(row.tier);
  return tiers;
}

export async function buyGear(characterId: string, slot: string, tier: number) {
  const database = db();
  const item = findGear(slot, tier);
  const character = await database
    .prepare("SELECT level, cash FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number }>();
  if (!character) return { ok: false as const, reason: "Character not found." };

  const tiers = await getGearTiers(characterId);
  const check = checkGearPurchase({
    item,
    level: Number(character.level),
    cash: Number(character.cash),
    currentTier: item ? tiers[item.slot] ?? 0 : 0,
  });
  if (!check.ok || !item) return { ok: false as const, reason: check.ok ? "Unknown gear." : check.reason };

  const now = Date.now();
  // One batch, all or nothing. The log row has a fixed id per character, slot and
  // tier, so a second attempt (double click, race) hits a duplicate key, the batch
  // rolls back, and nothing is charged. The grant and charge both require the cash.
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'gear', ?, ?, 0, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(`gear:${characterId}:${item.slot}:${item.tier}`, characterId, `Bought ${item.name}.`, -item.price, now, characterId, item.price);
  const grant = database
    .prepare(
      `INSERT INTO character_gear (character_id, slot, tier)
       SELECT ?, ?, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?
       ON CONFLICT(character_id, slot) DO UPDATE SET tier = excluded.tier WHERE character_gear.tier < excluded.tier`,
    )
    .bind(characterId, item.slot, item.tier, characterId, item.price);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(item.price, characterId, item.price);
  try {
    const result = await database.batch<{ meta: { changes: number } }>([log, grant, charge]);
    if (result[0]?.meta.changes !== 1 || result[1]?.meta.changes !== 1 || result[2]?.meta.changes !== 1) {
      return { ok: false as const, reason: "Not enough cash." };
    }
  } catch {
    return { ok: false as const, reason: `You already own ${item.name}.` };
  }
  return { ok: true as const, item };
}
