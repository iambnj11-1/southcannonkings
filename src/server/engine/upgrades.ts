import { env } from "cloudflare:workers";
import {
  BAY_UPGRADE_COST,
  RECOVERY_PASS_COST,
  SECURITY_UPGRADE_COST,
  TOOLS_UPGRADE_COST,
} from "@/server/catalog/economy";

interface UpgradeDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export async function buySecurityUpgrade(characterId: string) {
  const database = (env as unknown as { DB: UpgradeDatabase }).DB;
  const facility = await database
    .prepare("SELECT character_id, security_level FROM chop_shops WHERE character_id = ?")
    .bind(characterId)
    .first<{ character_id: string; security_level: number }>();
  if (!facility) return { ok: false as const, reason: "Chop Shop facility not found." };
  if (facility.security_level >= 2) {
    return { ok: false as const, reason: "Security is already upgraded." };
  }

  const character = await database
    .prepare("SELECT cash, status FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ cash: number; status: string }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  if (character.status !== "active") return { ok: false as const, reason: "This character is restricted." };
  if (character.cash < SECURITY_UPGRADE_COST) {
    return { ok: false as const, reason: "Not enough cash." };
  }

  const cashUpdate = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(SECURITY_UPGRADE_COST, characterId, SECURITY_UPGRADE_COST);
  const upgradeUpdate = database
    .prepare("UPDATE chop_shops SET security_level = 2 WHERE character_id = ? AND security_level = 1")
    .bind(characterId);
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'upgrade', 'Upgraded Chop Shop Security to Level 2.', ?, 0, ?)",
    )
    .bind(crypto.randomUUID(), characterId, -SECURITY_UPGRADE_COST, Date.now());

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>([
    cashUpdate,
    upgradeUpdate,
    log,
  ]);
  if (
    !result[0]?.success ||
    result[0].meta.changes !== 1 ||
    !result[1]?.success ||
    result[1].meta.changes !== 1
  ) {
    return { ok: false as const, reason: "The upgrade could not be committed." };
  }

  return { ok: true as const, securityLevel: 2, cost: SECURITY_UPGRADE_COST };
}

async function buyFacilityUpgrade(
  characterId: string,
  field: "tools_level" | "bay_level",
  cost: number,
  label: "Tools" | "Bay",
) {
  const database = (env as unknown as { DB: UpgradeDatabase }).DB;
  const facility = await database
    .prepare(`SELECT character_id, ${field} AS level FROM chop_shops WHERE character_id = ?`)
    .bind(characterId)
    .first<{ character_id: string; level: number }>();
  if (!facility) return { ok: false as const, reason: "Chop Shop facility not found." };
  if (facility.level >= 2) return { ok: false as const, reason: `${label} is already upgraded.` };

  const character = await database
    .prepare("SELECT cash, status FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ cash: number; status: string }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  if (character.status !== "active") return { ok: false as const, reason: "This character is restricted." };
  if (character.cash < cost) return { ok: false as const, reason: "Not enough cash." };

  const cashUpdate = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(cost, characterId, cost);
  const upgradeUpdate = database
    .prepare(`UPDATE chop_shops SET ${field} = 2 WHERE character_id = ? AND ${field} = 1`)
    .bind(characterId);
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'upgrade', ?, ?, 0, ?)",
    )
    .bind(crypto.randomUUID(), characterId, `Upgraded Chop Shop ${label} to Level 2.`, -cost, Date.now());

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>([
    cashUpdate,
    upgradeUpdate,
    log,
  ]);
  if (
    !result[0]?.success ||
    result[0].meta.changes !== 1 ||
    !result[1]?.success ||
    result[1].meta.changes !== 1
  ) {
    return { ok: false as const, reason: "The upgrade could not be committed." };
  }

  return { ok: true as const, level: 2, cost, upgrade: label };
}

export async function buyToolsUpgrade(characterId: string) {
  return buyFacilityUpgrade(characterId, "tools_level", TOOLS_UPGRADE_COST, "Tools");
}

export async function buyBayUpgrade(characterId: string) {
  return buyFacilityUpgrade(characterId, "bay_level", BAY_UPGRADE_COST, "Bay");
}

export async function buyRecoveryPass(characterId: string) {
  const database = (env as unknown as { DB: UpgradeDatabase }).DB;
  const character = await database
    .prepare("SELECT cash, status, recovery_discount_level FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ cash: number; status: string; recovery_discount_level: number }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  if (character.status !== "active") return { ok: false as const, reason: "This character is restricted." };
  if (Number(character.recovery_discount_level) >= 1) {
    return { ok: false as const, reason: "Recovery Pass is already active." };
  }
  if (character.cash < RECOVERY_PASS_COST) return { ok: false as const, reason: "Not enough cash." };

  const cashUpdate = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(RECOVERY_PASS_COST, characterId, RECOVERY_PASS_COST);
  const passUpdate = database
    .prepare(
      "UPDATE characters SET recovery_discount_level = 1 WHERE id = ? AND recovery_discount_level = 0",
    )
    .bind(characterId);
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'upgrade', 'Purchased the Cannon Corner Recovery Pass.', ?, 0, ?)",
    )
    .bind(crypto.randomUUID(), characterId, -RECOVERY_PASS_COST, Date.now());

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>([
    cashUpdate,
    passUpdate,
    log,
  ]);
  if (
    !result[0]?.success ||
    result[0].meta.changes !== 1 ||
    !result[1]?.success ||
    result[1].meta.changes !== 1
  ) {
    return { ok: false as const, reason: "The Recovery Pass could not be committed." };
  }

  return { ok: true as const, cost: RECOVERY_PASS_COST, recoveryDiscountLevel: 1 };
}
