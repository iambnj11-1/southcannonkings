import { env } from "cloudflare:workers";
import { bailCost } from "@/server/engine/danger";

interface LifeDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: LifeDatabase }).DB;

/**
 * Pays your way out of Jail. The cost depends on the time left and your level. The release and the charge
 * are one statement guarded by "still in Jail, with enough cash", so a double click can only pay once.
 */
export async function postBail(characterId: string, now = Date.now()) {
  const database = db();
  const character = await database
    .prepare("SELECT level, cash, status, status_until FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number; status: string; status_until: number | null }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  const until = Number(character.status_until ?? 0);
  if (character.status !== "jail" || until <= now) return { ok: false as const, reason: "You are not in Jail." };

  const cost = bailCost(until - now, Number(character.level));
  if (Number(character.cash) < cost) return { ok: false as const, reason: `Bail is $${cost.toLocaleString()}. You do not have enough cash.` };

  const release = database
    .prepare(
      "UPDATE characters SET cash = cash - ?, status = 'active', status_until = NULL WHERE id = ? AND status = 'jail' AND status_until > ? AND cash >= ?",
    )
    .bind(cost, characterId, now, cost);
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'bail', 'Paid bail and walked out of Jail.', ?, 0, ? WHERE changes() = 1`,
    )
    .bind(crypto.randomUUID(), characterId, -cost, now);
  const result = await database.batch<{ meta: { changes: number } }>([release, log]);
  if (result[0]?.meta.changes !== 1) return { ok: false as const, reason: "You could not post bail." };
  return { ok: true as const, cost };
}

/**
 * After a death: sets the fallen character aside so a new life can begin. The old row stays (its memorial
 * entry points at it). Only a dead character can be set aside.
 */
export async function startNewLife(characterId: string) {
  const result = await db()
    .prepare("UPDATE characters SET user_id = 'fallen:' || user_id || ':' || id WHERE id = ? AND status = 'dead'")
    .bind(characterId)
    .run();
  if (result.meta.changes !== 1) return { ok: false as const, reason: "You are still alive." };
  return { ok: true as const };
}

export interface MemorialEntry {
  id: string;
  kind: "player" | "og";
  name: string;
  ogKey: string | null;
  role: string | null;
  level: number | null;
  cause: string;
  diedAt: number;
}

/** Everyone who has fallen for this player (past lives included), most recent first. */
export async function getMemorial(userId: string): Promise<MemorialEntry[]> {
  const prefix = `fallen:${userId}:`;
  const { results } = await db()
    .prepare(
      `SELECT id, kind, name, og_key, role, level, cause, died_at FROM memorial
       WHERE character_id IN (SELECT id FROM characters WHERE user_id = ? OR substr(user_id, 1, ?) = ?)
       ORDER BY died_at DESC`,
    )
    .bind(userId, prefix.length, prefix)
    .all<{ id: string; kind: "player" | "og"; name: string; og_key: string | null; role: string | null; level: number | null; cause: string; died_at: number }>();
  return results.map((row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    ogKey: row.og_key,
    role: row.role,
    level: row.level === null ? null : Number(row.level),
    cause: row.cause,
    diedAt: Number(row.died_at),
  }));
}
