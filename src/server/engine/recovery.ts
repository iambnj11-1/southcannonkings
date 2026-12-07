import { env } from "cloudflare:workers";
import {
  FREE_NAP_COOLDOWN_MS,
  FREE_NAP_ENERGY,
  SAFE_HOUSE_REST_COOLDOWN_MS,
} from "@/server/catalog/recovery";

export { FREE_NAP_COOLDOWN_MS, FREE_NAP_ENERGY, SAFE_HOUSE_REST_COOLDOWN_MS };

interface RecoveryDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export type RestKind = "safe-house" | "nap";

export function clampInteger(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, Math.trunc(value)));
}

export function canRecover(now: number, lastActionAt: number | null, kind: RestKind) {
  if (!lastActionAt) return true;
  const cooldown = kind === "safe-house" ? SAFE_HOUSE_REST_COOLDOWN_MS : FREE_NAP_COOLDOWN_MS;
  return now - lastActionAt >= cooldown;
}

export async function recoverCharacter(characterId: string, kind: RestKind, now = Date.now()) {
  const database = (env as unknown as { DB: RecoveryDatabase }).DB;
  const character = await database
    .prepare(
      "SELECT id, energy, max_energy, last_rested_at, last_napped_at, health, max_health, status FROM characters WHERE id = ?",
    )
    .bind(characterId)
    .first<{
      id: string;
      energy: number;
      max_energy: number;
      last_rested_at: number | null;
      last_napped_at: number | null;
      health: number;
      max_health: number;
      status: string;
    }>();

  if (!character) {
    return { ok: false as const, reason: "Character not found." };
  }

  if (character.status === "dead") return { ok: false as const, reason: "You are dead." };

  const lastActionAt = kind === "safe-house"
    ? character.last_rested_at
    : character.last_napped_at;

  if (!canRecover(now, lastActionAt, kind)) {
    const cooldown = kind === "safe-house" ? SAFE_HOUSE_REST_COOLDOWN_MS : FREE_NAP_COOLDOWN_MS;
    return {
      ok: false as const,
      reason: kind === "safe-house" ? "The Safe House rest is still cooling down." : "A free nap is still cooling down.",
      retryAt: (lastActionAt ?? 0) + cooldown,
    };
  }

  const restoredEnergy =
    kind === "safe-house"
      ? character.max_energy
      : clampInteger(character.energy + FREE_NAP_ENERGY, 0, character.max_energy);

  const updateStatement = kind === "safe-house"
    ? database
        .prepare(
          "UPDATE characters SET energy = ?, last_rested_at = ?, health = max_health, heat = MAX(0, heat - 15) WHERE id = ? AND status != 'dead' AND (last_rested_at IS NULL OR last_rested_at <= ?)",
        )
        .bind(
          restoredEnergy,
          now,
          characterId,
          now - SAFE_HOUSE_REST_COOLDOWN_MS,
        )
    : database
        .prepare(
          "UPDATE characters SET energy = ?, last_napped_at = ? WHERE id = ? AND (last_napped_at IS NULL OR last_napped_at <= ?)",
        )
        .bind(
          restoredEnergy,
          now,
          characterId,
          now - FREE_NAP_COOLDOWN_MS,
        );

  const logStatement = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'recovery', ?, 0, 0, ?)",
    )
    .bind(
      crypto.randomUUID(),
      characterId,
      kind === "safe-house" ? "Rested at the Safe House." : "Took a free recovery nap.",
      now,
    );

  const batchResult = await database.batch<{ meta: { changes: number }; success: boolean }>([
    updateStatement,
    logStatement,
  ]);

  if (!batchResult[0]?.success || batchResult[0].meta.changes !== 1) {
    return { ok: false as const, reason: "Recovery could not be committed." };
  }

  return {
    ok: true as const,
    energy: restoredEnergy,
    kind,
    lastRestedAt: now,
  };
}
