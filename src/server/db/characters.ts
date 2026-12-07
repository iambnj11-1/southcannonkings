import { env } from "cloudflare:workers";
import { LOCAL_USER_ID, currentUserId, mayAdoptLocalCharacter } from "@/server/auth";
import { applyEnergyRegen } from "@/server/engine/energy";
import { applyHeatDecay } from "@/server/engine/heat-decay";
import { resolveRaids } from "@/server/engine/raids";
import { STARTER_CAR_CONDITION, STARTER_CAR_KEY } from "@/server/catalog/cars";

interface CharacterDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export { LOCAL_USER_ID };

export async function getCharacter() {
  const database = (env as unknown as { DB: CharacterDatabase }).DB;
  const userId = await currentUserId();
  let row = await database
    .prepare("SELECT * FROM characters WHERE user_id = ?")
    .bind(userId)
    .first<Record<string, unknown>>();
  // The character that existed before accounts belongs to the first signed-in person (or OWNER_EMAIL).
  if (!row && mayAdoptLocalCharacter(userId)) {
    await database.prepare("UPDATE characters SET user_id = ? WHERE user_id = ?").bind(userId, LOCAL_USER_ID).run();
    row = await database.prepare("SELECT * FROM characters WHERE user_id = ?").bind(userId).first<Record<string, unknown>>();
  }
  // Every page and action loads the character first, so Energy is always current,
  // and any raids that came due while you were away are resolved before you see anything.
  if (!row) return null;
  return resolveRaids(await applyHeatDecay(await applyEnergyRegen(row)));
}

export async function createCharacter(input: {
  name: string;
  nickname?: string;
  archetype: "mechanic" | "strategist" | "runner";
  avatarConfig: {
    skinTone: string;
    hairstyle: string;
    facialHair: string;
    outfit: string;
  };
  attributes: Record<"strength" | "dexterity" | "endurance" | "intelligence" | "charisma" | "streetSmarts", number>;
}) {
  const database = (env as unknown as { DB: CharacterDatabase }).DB;
  const userId = await currentUserId();
  const existing = await getCharacter();
  if (existing) return { ok: false as const, reason: "A character already exists.", character: existing };

  const now = Date.now();
  const id = crypto.randomUUID();
  const statement = database
    .prepare(
      `INSERT INTO characters (
        id, user_id, name, nickname, origin_archetype, avatar_config,
        level, xp, unspent_skill_points, reputation, cash, bank_cash,
        health, max_health, energy, max_energy, heat,
        strength, dexterity, endurance, intelligence, charisma, street_smarts,
        status, last_rested_at, last_synced_at, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, 1, 0, 0, 0, 500, 0, 100, 100, 100, 100, 0,
        ?, ?, ?, ?, ?, ?, 'active', NULL, ?, ?
      )`,
    )
    .bind(
      id,
      userId,
      input.name,
      input.nickname ?? null,
      input.archetype,
      JSON.stringify(input.avatarConfig),
      input.attributes.strength,
      input.attributes.dexterity,
      input.attributes.endurance,
      input.attributes.intelligence,
      input.attributes.charisma,
      input.attributes.streetSmarts,
      now,
      now,
    );

  const chopShop = database
    .prepare("INSERT INTO chop_shops (character_id) VALUES (?)")
    .bind(id);

  const starterCar = database
    .prepare(
      "INSERT INTO character_cars (id, character_id, model_key, condition, is_active, acquired_at) VALUES (?, ?, ?, ?, 1, ?)",
    )
    .bind(crypto.randomUUID(), id, STARTER_CAR_KEY, STARTER_CAR_CONDITION, now);

  const crib = database.prepare("INSERT INTO cribs (character_id) VALUES (?)").bind(id);

  const result = await database.batch([statement, chopShop, starterCar, crib]);
  const character = await getCharacter();
  return character
    ? { ok: true as const, character }
    : { ok: false as const, reason: "Character creation could not be committed.", character: null };
}
