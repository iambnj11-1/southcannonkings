import { env } from "cloudflare:workers";
import { clinicCost, findHealthItem } from "@/server/catalog/health";

interface HealingDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: HealingDatabase }).DB;

async function read(characterId: string) {
  return db()
    .prepare("SELECT level, cash, health, max_health, status FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number; health: number; max_health: number; status: string }>();
}

/** Spends cash and restores health in one guarded statement, then logs it only if that statement landed. */
async function heal(characterId: string, cost: number, newHealth: number, summary: string, seen: number) {
  const database = db();
  const now = Date.now();
  const update = database
    .prepare(
      `UPDATE characters SET cash = cash - ?, health = ?
       WHERE id = ? AND status != 'dead' AND cash >= ? AND health = ? AND health < max_health`,
    )
    .bind(cost, newHealth, characterId, cost, seen);
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'recovery', ?, ?, 0, ? WHERE changes() = 1`,
    )
    .bind(crypto.randomUUID(), characterId, summary, -cost, now);
  const result = await database.batch<{ meta: { changes: number } }>([update, log]);
  return result[0]?.meta.changes === 1;
}

/** Buys a health item at Cannon Corner. */
export async function buyHealthItem(characterId: string, key: string) {
  const item = findHealthItem(key);
  if (!item) return { ok: false as const, reason: "Unknown item." };
  const character = await read(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  if (character.status === "dead") return { ok: false as const, reason: "You are dead." };
  if (character.health >= character.max_health) return { ok: false as const, reason: "Health is already full." };
  if (character.cash < item.cost) return { ok: false as const, reason: "Not enough cash." };

  const next = Math.min(character.max_health, character.health + item.healthRestore);
  const landed = await heal(characterId, item.cost, next, `Bought ${item.name} at Cannon Corner.`, character.health);
  if (!landed) return { ok: false as const, reason: "The purchase could not be committed." };
  return { ok: true as const, health: next, cost: item.cost };
}

/** The Clinic: full health for a price based on what is missing and your level. */
export async function visitClinic(characterId: string) {
  const character = await read(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  if (character.status === "dead") return { ok: false as const, reason: "You are dead." };
  const missing = character.max_health - character.health;
  if (missing <= 0) return { ok: false as const, reason: "You do not need treatment." };
  const cost = clinicCost(missing, Number(character.level));
  if (character.cash < cost) return { ok: false as const, reason: `The clinic wants $${cost.toLocaleString()}.` };

  const max = character.max_health;
  const landed = await heal(characterId, cost, max, "Got patched up at the Clinic.", character.health);
  if (!landed) return { ok: false as const, reason: "The treatment could not be committed." };
  return { ok: true as const, health: max, cost };
}
