import { env } from "cloudflare:workers";
import { findCribLevel, findSecurityLevel } from "@/server/catalog/crib";
import {
  DEFAULT_CRIB,
  checkDeposit,
  checkHomeUpgrade,
  checkSecurityUpgrade,
  checkWithdraw,
  type CribState,
} from "@/server/engine/crib-math";

interface CribDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: CribDatabase }).DB;
type Changes = { meta: { changes: number } };

/** A character with no row yet is a level 1 home with no security. */
export async function getCrib(characterId: string): Promise<CribState> {
  const row = await db()
    .prepare("SELECT level, security FROM cribs WHERE character_id = ?")
    .bind(characterId)
    .first<{ level: number; security: number }>();
  return row ? { level: Number(row.level), security: Number(row.security) } : DEFAULT_CRIB;
}

async function readCharacter(characterId: string) {
  return db()
    .prepare("SELECT level, cash, bank_cash FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; cash: number; bank_cash: number }>();
}

export async function deposit(characterId: string, amount: unknown) {
  const database = db();
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const check = checkDeposit({ amount, cash: Number(character.cash) });
  if (!check.ok) return check;

  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'bank', ?, ?, 0, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(crypto.randomUUID(), characterId, `Deposited $${check.amount} (fee $${check.fee}).`, -check.amount, Date.now(), characterId, check.amount);
  const move = database
    .prepare("UPDATE characters SET cash = cash - ?, bank_cash = bank_cash + ? WHERE id = ? AND cash >= ?")
    .bind(check.amount, check.credited, characterId, check.amount);
  const result = await database.batch<Changes>([log, move]);
  if (result.some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "You don't have that much on hand." };
  return { ok: true as const, amount: check.amount, fee: check.fee, credited: check.credited };
}

export async function withdraw(characterId: string, amount: unknown) {
  const database = db();
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const check = checkWithdraw({ amount, bank: Number(character.bank_cash) });
  if (!check.ok) return check;

  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'bank', ?, ?, 0, ? WHERE (SELECT bank_cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(crypto.randomUUID(), characterId, `Withdrew $${check.amount}.`, check.amount, Date.now(), characterId, check.amount);
  const move = database
    .prepare("UPDATE characters SET cash = cash + ?, bank_cash = bank_cash - ? WHERE id = ? AND bank_cash >= ?")
    .bind(check.amount, check.amount, characterId, check.amount);
  const result = await database.batch<Changes>([log, move]);
  if (result.some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "You don't have that much in the bank." };
  return { ok: true as const, amount: check.amount };
}

type Kind = "home" | "security";

async function upgrade(characterId: string, kind: Kind) {
  const database = db();
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const crib = await getCrib(characterId);
  const input = { crib, level: Number(character.level), cash: Number(character.cash) };
  const check = kind === "home" ? checkHomeUpgrade(input) : checkSecurityUpgrade(input);
  if (!check.ok) return check;

  const column = kind === "home" ? "level" : "security";
  const name = kind === "home" ? findCribLevel(check.toLevel)!.name : findSecurityLevel(check.toLevel)!.name;
  const ensureRow = database.prepare("INSERT OR IGNORE INTO cribs (character_id) VALUES (?)").bind(characterId);
  // The log row has a fixed id per kind and level: a repeat click rolls the whole batch back.
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'crib', ?, ?, 0, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(`crib:${kind}:${characterId}:${check.toLevel}`, characterId, `Upgraded the crib: ${name}.`, -check.cost, Date.now(), characterId, check.cost);
  const grant = database
    .prepare(`UPDATE cribs SET ${column} = ? WHERE character_id = ? AND ${column} = ?`)
    .bind(check.toLevel, characterId, check.toLevel - 1);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(check.cost, characterId, check.cost);
  try {
    const result = await database.batch<Changes>([ensureRow, log, grant, charge]);
    if (result.slice(1).some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "Not enough cash." };
  } catch {
    return { ok: false as const, reason: "That upgrade was already done." };
  }
  return { ok: true as const, name, cost: check.cost };
}

export const upgradeHome = (characterId: string) => upgrade(characterId, "home");
export const upgradeSecurity = (characterId: string) => upgrade(characterId, "security");
