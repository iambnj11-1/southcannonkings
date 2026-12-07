import { env } from "cloudflare:workers";
import { findProject } from "@/server/catalog/research";
import { checkStart, researchBonuses, type ResearchRow } from "@/server/engine/research-math";

interface ResearchDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: ResearchDatabase }).DB;

export async function getResearch(characterId: string): Promise<ResearchRow[]> {
  const { results } = await db()
    .prepare("SELECT project_key, started_at, completes_at FROM research WHERE character_id = ? ORDER BY started_at ASC")
    .bind(characterId)
    .all<{ project_key: string; started_at: number; completes_at: number }>();
  return results.map((row) => ({ key: row.project_key, startedAt: Number(row.started_at), completesAt: Number(row.completes_at) }));
}

/** What finished research adds to the player, folded into getPlayerBonuses. */
export async function getResearchBonuses(characterId: string, now = Date.now()) {
  return researchBonuses(await getResearch(characterId), now);
}

/**
 * Starts a project. The log row has a fixed id per project, so a repeat click hits a duplicate key and rolls the
 * whole batch back. It only goes in if the cash is there and nothing else is running; the project row and the
 * charge only apply if it did.
 */
export async function startResearch(characterId: string, key: string, now = Date.now()) {
  const database = db();
  const project = findProject(key);
  const character = await database
    .prepare("SELECT level, cash, status FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number; status: string }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  if (character.status === "dead") return { ok: false as const, reason: "You are dead." };

  const rows = await getResearch(characterId);
  const check = checkStart({ project, rows, level: Number(character.level), cash: Number(character.cash), now });
  if (!check.ok || !project) return { ok: false as const, reason: check.ok ? "Unknown project." : check.reason };

  const logId = `research:${characterId}:${project.key}`;
  const completesAt = now + project.minutes * 60 * 1000;
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'research', ?, ?, 0, ?
       WHERE (SELECT cash FROM characters WHERE id = ?) >= ?
         AND NOT EXISTS (SELECT 1 FROM research WHERE character_id = ? AND completes_at > ?)`,
    )
    .bind(logId, characterId, `Started researching ${project.name}.`, -project.cost, now, characterId, project.cost, characterId, now);
  const insert = database
    .prepare(
      `INSERT INTO research (character_id, project_key, started_at, completes_at)
       SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM activity_logs WHERE id = ?)`,
    )
    .bind(characterId, project.key, now, completesAt, logId);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ? AND EXISTS (SELECT 1 FROM activity_logs WHERE id = ?)")
    .bind(project.cost, characterId, project.cost, logId);
  try {
    const result = await database.batch<{ meta: { changes: number } }>([log, insert, charge]);
    if (result.some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "Couldn't start the project. Try again." };
  } catch {
    return { ok: false as const, reason: `${project.name} has already been started.` };
  }
  return { ok: true as const, name: project.name, cost: project.cost, completesAt };
}
