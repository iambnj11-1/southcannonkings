import { env } from "cloudflare:workers";
import { findProperty } from "@/server/catalog/properties";
import { syncPassiveIncome } from "@/server/engine/passive-sync";
import { checkPropertyBuy, checkPropertyUpgrade, type OwnedProperty } from "@/server/engine/turf-math";

interface TurfDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: TurfDatabase }).DB;
type Changes = { meta: { changes: number } };

export async function getOwnedProperties(characterId: string) {
  const { results } = await db()
    .prepare("SELECT property_key, quantity, upgrade_level FROM character_properties WHERE character_id = ?")
    .bind(characterId)
    .all<{ property_key: string; quantity: number; upgrade_level: number }>();
  const owned: Record<string, OwnedProperty> = {};
  for (const row of results) owned[row.property_key] = { quantity: Number(row.quantity), upgradeLevel: Number(row.upgrade_level) };
  return owned;
}

async function readCharacter(characterId: string) {
  return db()
    .prepare("SELECT level, cash FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number }>();
}

export async function collectIncome(characterId: string) {
  const result = await syncPassiveIncome(characterId);
  return result.ok ? { ok: true as const, cashEarned: result.cashEarned } : { ok: false as const, reason: result.reason };
}

export async function buyProperty(characterId: string, key: string) {
  const database = db();
  const property = findProperty(key);
  // Pay out what is owed first, so a new property never earns for time before it was bought.
  await syncPassiveIncome(characterId);
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };

  const owned = (await getOwnedProperties(characterId))[key];
  const check = checkPropertyBuy({ property, level: Number(character.level), cash: Number(character.cash), owned });
  if (!check.ok || !property) return { ok: false as const, reason: check.ok ? "Unknown property." : check.reason };

  const now = Date.now();
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'empire', ?, ?, 0, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(`turf:${characterId}:${key}:1`, characterId, `Bought ${property.name}.`, -property.price, now, characterId, property.price);
  const grant = database
    .prepare("INSERT INTO character_properties (id, character_id, property_key, quantity, upgrade_level) VALUES (?, ?, ?, 1, 1)")
    .bind(crypto.randomUUID(), characterId, key);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(property.price, characterId, property.price);
  return runBatch(database, [log, grant, charge], `You already own ${property.name}.`, property);
}

export async function upgradeProperty(characterId: string, key: string) {
  const database = db();
  const property = findProperty(key);
  // Pay out at the old rate before the rate changes.
  await syncPassiveIncome(characterId);
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };

  const owned = (await getOwnedProperties(characterId))[key];
  const check = checkPropertyUpgrade({ property, cash: Number(character.cash), owned });
  if (!check.ok || !property) return { ok: false as const, reason: check.ok ? "Unknown property." : check.reason };

  const now = Date.now();
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'empire', ?, ?, 0, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(`turf:${characterId}:${key}:${check.toLevel}`, characterId, `Upgraded ${property.name} to level ${check.toLevel}.`, -check.cost, now, characterId, check.cost);
  const grant = database
    .prepare("UPDATE character_properties SET upgrade_level = ? WHERE character_id = ? AND property_key = ? AND upgrade_level = ?")
    .bind(check.toLevel, characterId, key, check.toLevel - 1);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(check.cost, characterId, check.cost);
  return runBatch(database, [log, grant, charge], `${property.name} was already upgraded.`, property);
}

/** One all-or-nothing batch. A repeated attempt hits the log's fixed id and rolls back uncharged. */
async function runBatch(database: TurfDatabase, statements: unknown[], duplicateReason: string, property: { name: string }) {
  try {
    const result = await database.batch<Changes>(statements);
    if (result.some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "Not enough cash." };
  } catch {
    return { ok: false as const, reason: duplicateReason };
  }
  return { ok: true as const, name: property.name };
}
