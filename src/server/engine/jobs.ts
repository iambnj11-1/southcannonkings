import { env } from "cloudflare:workers";
import { STREET_JOBS, type StreetJobKey } from "@/server/catalog/jobs";
import { applyXp } from "@/server/engine/progression";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { streetJobSuccessChance } from "@/server/engine/job-math";
import { getHeatBand, getStreetArrestChance, randomPercent } from "@/server/engine/heat";

interface JobsDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
    };
    all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export async function runStreetJob(characterId: string, jobKey: StreetJobKey) {
  const database = (env as unknown as { DB: JobsDatabase }).DB;
  const job = STREET_JOBS.find((entry) => entry.key === jobKey);
  if (!job) return { ok: false as const, reason: "Unknown street job." };

  const character = await database
    .prepare(
      "SELECT id, level, xp, cash, energy, heat, strength, dexterity, endurance, intelligence, charisma, street_smarts, status, status_until FROM characters WHERE id = ?",
    )
    .bind(characterId)
    .first<Record<string, number | string | null>>();

  if (!character) return { ok: false as const, reason: "Character not found." };
  const jailUntil = character.status_until ? Number(character.status_until) : 0;
  if (character.status === "jail" && jailUntil > Date.now()) {
    return { ok: false as const, reason: "This character is in Jail." };
  }
  if (Number(character.energy) < job.energyCost) {
    return { ok: false as const, reason: "Not enough Energy." };
  }

  const attributeColumn = job.attribute === "streetSmarts" ? "street_smarts" : job.attribute;
  const attributeValue = Number(character[attributeColumn] ?? 5);
  const bonuses = await getPlayerBonuses(characterId);
  const successChance = streetJobSuccessChance(attributeValue, Number(character.heat), bonuses.jobSuccess);
  const succeeded = randomPercent() < successChance;
  const payout = succeeded ? job.basePayout : Math.floor(job.basePayout * 0.35);
  // Tires on your whip shave Heat off every job (never below 1).
  let heatGain = Math.max(1, (succeeded ? job.heatGain : job.heatGain + 2) - bonuses.heatReduction);
  if (job.key === "courier" && succeeded) {
    const recent = await database
      .prepare(
        "SELECT COUNT(*) AS count FROM activity_logs WHERE character_id = ? AND category = 'job' AND summary = 'Completed Corner Courier.' AND created_at >= ?",
      )
      .bind(characterId, Date.now() - 30 * 60 * 1000)
      .first<{ count: number }>();
    if (Number(recent?.count ?? 0) >= 4) heatGain = 3;
  }
  const xpGain = succeeded ? job.xpGain : Math.floor(job.xpGain * 0.5);
  const attributeGain = succeeded ? 1 : 0;
  const progression = applyXp(
    Number(character.level),
    Number(character.xp),
    xpGain,
  );
  const newHeat = Math.min(100, Number(character.heat) + heatGain);
  const arrested = randomPercent() < getStreetArrestChance(newHeat);
  const arrestLoss = arrested
    ? Math.min(100, Math.floor((Number(character.cash) + payout) * 0.1))
    : 0;
  const netPayout = payout - arrestLoss;
  const now = Date.now();
  const partsReward =
    job.key === "swap" &&
    succeeded &&
    randomPercent() < 25;
  const existingParts = partsReward
    ? await database
        .prepare(
          "SELECT COALESCE(SUM(quantity), 0) AS quantity FROM inventory_items WHERE character_id = ? AND item_key = 'cleaning_parts'",
        )
        .bind(characterId)
        .first<{ quantity: number }>()
    : null;

  const update = database
    .prepare(
      `UPDATE characters
       SET cash = cash + ?, energy = energy - ?, heat = MIN(100, heat + ?),
           xp = ?, level = ?, unspent_skill_points = unspent_skill_points + ?,
           ${attributeColumn} = ${attributeColumn} + ?,
           status = CASE WHEN ? THEN 'jail' WHEN status_until IS NOT NULL AND status_until <= ? THEN 'active' ELSE status END,
           status_until = CASE WHEN ? THEN ? WHEN status_until IS NOT NULL AND status_until <= ? THEN NULL ELSE status_until END,
           last_arrested_at = CASE WHEN ? THEN ? ELSE last_arrested_at END,
           arrest_count = arrest_count + ?
       WHERE id = ? AND energy >= ?`,
    )
    .bind(
      netPayout,
      job.energyCost,
      heatGain,
      progression.xp,
      progression.level,
      progression.skillPointsGained,
      attributeGain,
      arrested ? 1 : 0,
      now,
      arrested ? 1 : 0,
      now + 10 * 60 * 1000,
      now,
      arrested ? 1 : 0,
      now,
      arrested ? 1 : 0,
      characterId,
      job.energyCost,
    );

  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'job', ?, ?, ?, ?)",
    )
    .bind(
      crypto.randomUUID(),
      characterId,
      succeeded ? `Completed ${job.name}.` : `Failed ${job.name}.`,
      netPayout,
      xpGain,
      now,
    );
  const statements: unknown[] = [update, log];
  if (partsReward && Number(existingParts?.quantity ?? 0) < 3) {
    statements.push(
      database
        .prepare(
          "INSERT INTO inventory_items (id, character_id, item_key, category, quantity, is_equipped) VALUES (?, ?, 'cleaning_parts', 'vehicle_part', 1, 0)",
        )
        .bind(crypto.randomUUID(), characterId),
    );
  }
  if (arrested) {
    statements.push(
      database
        .prepare(
          "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'arrest', 'Arrested after a street job. Sent to Jail.', ?, 0, ?)",
        )
        .bind(crypto.randomUUID(), characterId, -arrestLoss, now),
    );
  }

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>(statements);
  if (!result[0]?.success || result[0].meta.changes !== 1) {
    return { ok: false as const, reason: "The job could not be committed." };
  }

  return {
    ok: true as const,
    succeeded,
    payout,
    heatGain,
    xpGain,
    level: progression.level,
    arrested,
    arrestLoss,
    partsReward: Boolean(partsReward),
    riskPreview: job.key === "lookout" && succeeded
      ? {
          heatBand: getHeatBand(newHeat),
          heat: newHeat,
          streetArrestChance: getStreetArrestChance(newHeat),
        }
      : null,
  };
}
