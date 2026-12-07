import { env } from "cloudflare:workers";
import {
  FIGHT_ENERGY_COST,
  FIGHT_HEALTH_LOSS_ON_LOSS,
  FIGHT_HEALTH_LOSS_ON_WIN,
  FIGHT_MIN_HEALTH,
  findRival,
} from "@/server/catalog/fights";
import { fighterPower, fightWinChance } from "@/server/engine/fight-math";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { actionBlock } from "@/server/engine/danger";
import { randomPercent } from "@/server/engine/heat";
import { applyXp } from "@/server/engine/progression";

interface FightDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export async function fightRival(characterId: string, rivalKey: string) {
  const database = (env as unknown as { DB: FightDatabase }).DB;
  const rival = findRival(rivalKey);
  if (!rival) return { ok: false as const, reason: "Unknown rival." };

  const character = await database
    .prepare(
      "SELECT level, xp, energy, health, heat, strength, endurance, status, status_until FROM characters WHERE id = ?",
    )
    .bind(characterId)
    .first<Record<string, number | string | null>>();
  if (!character) return { ok: false as const, reason: "Character not found." };

  const now = Date.now();
  const blocked = actionBlock({ status: character.status, statusUntil: character.status_until, heat: Number(character.heat), health: Number(character.health), now });
  if (blocked) return { ok: false as const, reason: blocked };
  if (Number(character.level) < rival.minLevel) {
    return { ok: false as const, reason: `${rival.name} unlocks at Level ${rival.minLevel}.` };
  }
  if (Number(character.energy) < FIGHT_ENERGY_COST) return { ok: false as const, reason: "Not enough Energy." };
  if (Number(character.health) < FIGHT_MIN_HEALTH) {
    return { ok: false as const, reason: "Too hurt to fight. Rest at the Safe House." };
  }

  const power = fighterPower(
    { strength: Number(character.strength), endurance: Number(character.endurance), level: Number(character.level) },
    await getPlayerBonuses(characterId),
  );
  const winChance = fightWinChance(power, rival.power);
  const won = randomPercent() < winChance;

  const payout = won ? rival.payout : 0;
  const xpGain = won ? rival.xp : Math.floor(rival.xp / 4);
  const heatGain = won ? rival.heat : 1;
  const healthLoss = won ? FIGHT_HEALTH_LOSS_ON_WIN : FIGHT_HEALTH_LOSS_ON_LOSS;
  const progression = applyXp(Number(character.level), Number(character.xp), xpGain);

  const update = database
    .prepare(
      `UPDATE characters
       SET cash = cash + ?, energy = energy - ?, health = MAX(0, health - ?), heat = MIN(100, heat + ?),
           xp = ?, level = ?, unspent_skill_points = unspent_skill_points + ?
       WHERE id = ? AND energy >= ? AND health >= ?`,
    )
    .bind(
      payout,
      FIGHT_ENERGY_COST,
      healthLoss,
      heatGain,
      progression.xp,
      progression.level,
      progression.skillPointsGained,
      characterId,
      FIGHT_ENERGY_COST,
      FIGHT_MIN_HEALTH,
    );
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'fight', ?, ?, ?, ?)",
    )
    .bind(
      crypto.randomUUID(),
      characterId,
      won ? `Beat ${rival.name}.` : `Lost to ${rival.name}.`,
      payout,
      xpGain,
      now,
    );

  const result = await database.batch<{ meta: { changes: number } }>([update, log]);
  if (result[0]?.meta.changes !== 1) return { ok: false as const, reason: "The fight could not be committed." };

  return {
    ok: true as const,
    won,
    rival: rival.name,
    winChance,
    payout,
    xpGain,
    heatGain,
    healthLoss,
    level: progression.level,
  };
}
