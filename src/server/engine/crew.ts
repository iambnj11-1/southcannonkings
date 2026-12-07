import { env } from "cloudflare:workers";
import { findOg, healCost } from "@/server/catalog/ogs";
import { getCrib } from "@/server/engine/crib";
import { checkHeal, checkHire, checkTrain, crewSlots, type CrewMember } from "@/server/engine/crib-math";

interface CrewDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: CrewDatabase }).DB;
type Changes = { meta: { changes: number } };

export async function getCrew(characterId: string): Promise<CrewMember[]> {
  const { results } = await db()
    .prepare("SELECT og_key, injured_until, og_rank FROM character_ogs WHERE character_id = ? ORDER BY hired_at ASC")
    .bind(characterId)
    .all<{ og_key: string; injured_until: number | null; og_rank: number }>();
  return results.map((row) => ({
    key: row.og_key,
    injuredUntil: row.injured_until === null ? null : Number(row.injured_until),
    rank: Number(row.og_rank ?? 1),
  }));
}

async function readCharacter(characterId: string) {
  return db()
    .prepare("SELECT level, cash FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number }>();
}

/**
 * Every statement after the log row only applies if the log row went in during this same batch.
 * The log row has a fixed id, so a repeat click (or two at once) hits a duplicate key and rolls back.
 */
export async function hireOg(characterId: string, key: string) {
  const database = db();
  const og = findOg(key);
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const crew = await getCrew(characterId);
  const crib = await getCrib(characterId);
  const slots = crewSlots(Number(character.level));
  const check = checkHire({
    og,
    level: Number(character.level),
    cash: Number(character.cash),
    crewCount: crew.length,
    slots,
    alreadyHired: crew.some((member) => member.key === key),
  });
  if (!check.ok || !og) return { ok: false as const, reason: check.ok ? "Unknown OG." : check.reason };

  const logId = `og:${characterId}:${og.key}`;
  const now = Date.now();
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'crew', ?, ?, 0, ?
       WHERE (SELECT cash FROM characters WHERE id = ?) >= ?
         AND (SELECT COUNT(*) FROM character_ogs WHERE character_id = ?) < ?`,
    )
    .bind(logId, characterId, `Hired ${og.name}.`, -og.price, now, characterId, og.price, characterId, slots);
  const insert = database
    .prepare(
      `INSERT INTO character_ogs (id, character_id, og_key, injured_until, hired_at)
       SELECT ?, ?, ?, NULL, ? WHERE EXISTS (SELECT 1 FROM activity_logs WHERE id = ?)`,
    )
    .bind(crypto.randomUUID(), characterId, og.key, now, logId);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ? AND EXISTS (SELECT 1 FROM activity_logs WHERE id = ?)")
    .bind(og.price, characterId, og.price, logId);
  try {
    const result = await database.batch<Changes>([log, insert, charge]);
    if (result.some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "Couldn't hire right now. Try again." };
  } catch {
    return { ok: false as const, reason: `${og.name} already works for you.` };
  }
  return { ok: true as const, name: og.name, cost: og.price };
}

export async function healOg(characterId: string, key: string, now = Date.now()) {
  const database = db();
  const og = findOg(key);
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const member = (await getCrew(characterId)).find((entry) => entry.key === key);
  const check = checkHeal({ og, member, cash: Number(character.cash), now });
  if (!check.ok || !og || !member || member.injuredUntil === null) {
    return { ok: false as const, reason: check.ok ? "That OG isn't on your crew." : check.reason };
  }

  const cost = healCost(og);
  // Step 1 marks the OG with -1, but only if this exact injury is still running and cash covers it.
  // Steps 2 and 3 only apply while that marker is there, and step 4 clears it. A batch is one
  // transaction, so the marker exists only if step 1 matched in this very batch: a second click
  // (or a stale one) matches nothing in step 1, so nothing is charged.
  const mark = database
    .prepare(
      `UPDATE character_ogs SET injured_until = -1
       WHERE character_id = ? AND og_key = ? AND injured_until = ? AND injured_until > ?
         AND (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(characterId, og.key, member.injuredUntil, now, characterId, cost);
  const charge = database
    .prepare(
      `UPDATE characters SET cash = cash - ?
       WHERE id = ? AND cash >= ? AND EXISTS (SELECT 1 FROM character_ogs WHERE character_id = ? AND og_key = ? AND injured_until = -1)`,
    )
    .bind(cost, characterId, cost, characterId, og.key);
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'crew', ?, ?, 0, ?
       WHERE EXISTS (SELECT 1 FROM character_ogs WHERE character_id = ? AND og_key = ? AND injured_until = -1)`,
    )
    .bind(crypto.randomUUID(), characterId, `Paid to patch up ${og.name}.`, -cost, now, characterId, og.key);
  const clear = database
    .prepare("UPDATE character_ogs SET injured_until = NULL WHERE character_id = ? AND og_key = ? AND injured_until = -1")
    .bind(characterId, og.key);
  const result = await database.batch<Changes>([mark, charge, log, clear]);
  if (result[0]?.meta.changes !== 1) return { ok: false as const, reason: `${og.name} isn't hurt any more, or you can't afford it.` };
  return { ok: true as const, name: og.name, cost };
}

/**
 * Trains an OG up one rank. Step 1 sets the OG's rank to a negative marker (minus the new rank), but
 * only if the OG is still at the rank we read, healthy, and cash covers the price. Every later step
 * only applies while that marker is there, and the last step turns it into the real rank. A batch is
 * one transaction, so the marker exists only if step 1 matched in this very batch: a second click
 * (or a stale one) matches nothing in step 1, so nothing is charged or logged.
 */
export async function trainOg(characterId: string, key: string, now = Date.now()) {
  const database = db();
  const og = findOg(key);
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const member = (await getCrew(characterId)).find((entry) => entry.key === key);
  const check = checkTrain({ og, member, cash: Number(character.cash), now });
  if (!check.ok || !og || !member) return { ok: false as const, reason: check.ok ? "That OG isn't on your crew." : check.reason };

  const toRank = member.rank + 1;
  const marked = "EXISTS (SELECT 1 FROM character_ogs WHERE character_id = ? AND og_key = ? AND og_rank = ?)";
  const mark = database
    .prepare(
      `UPDATE character_ogs SET og_rank = ?
       WHERE character_id = ? AND og_key = ? AND og_rank = ?
         AND (injured_until IS NULL OR injured_until <= ?)
         AND (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(-toRank, characterId, og.key, member.rank, now, characterId, check.cost);
  const charge = database
    .prepare(`UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ? AND ${marked}`)
    .bind(check.cost, characterId, check.cost, characterId, og.key, -toRank);
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'crew', ?, ?, 0, ? WHERE ${marked}`,
    )
    .bind(crypto.randomUUID(), characterId, `Trained ${og.name} to rank ${toRank}.`, -check.cost, now, characterId, og.key, -toRank);
  const finish = database
    .prepare("UPDATE character_ogs SET og_rank = ? WHERE character_id = ? AND og_key = ? AND og_rank = ?")
    .bind(toRank, characterId, og.key, -toRank);
  const result = await database.batch<Changes>([mark, charge, log, finish]);
  if (result[0]?.meta.changes !== 1) return { ok: false as const, reason: `${og.name} was just trained, or you can't afford it.` };
  return { ok: true as const, name: og.name, rank: toRank, cost: check.cost };
}
