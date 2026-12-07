import { env } from "cloudflare:workers";
import { attributeColumn as columnFor, findStreetJob, findTier } from "@/server/catalog/jobs";
import { applyXp } from "@/server/engine/progression";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { EVENT_HEAT_SPIKE, EVENT_TIPOFF_ENERGY, jobPayout, rollJobEvent, streetJobSuccessChance } from "@/server/engine/job-math";
import { actionBlock, jailSentenceMs } from "@/server/engine/danger";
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

export async function runStreetJob(characterId: string, jobKey: string) {
  const database = (env as unknown as { DB: JobsDatabase }).DB;
  const job = findStreetJob(jobKey);
  if (!job) return { ok: false as const, reason: "Unknown street job." };
  const tier = findTier(job.tier);

  const character = await database
    .prepare(
      "SELECT id, level, xp, cash, energy, heat, strength, dexterity, endurance, intelligence, charisma, street_smarts, status, status_until, arrest_count FROM characters WHERE id = ?",
    )
    .bind(characterId)
    .first<Record<string, number | string | null>>();

  if (!character) return { ok: false as const, reason: "Character not found." };
  const blocked = actionBlock({ status: character.status, statusUntil: character.status_until, heat: Number(character.heat), health: 100, now: Date.now() });
  if (blocked) return { ok: false as const, reason: blocked };
  if (Number(character.level) < tier.minLevel) {
    return { ok: false as const, reason: `${job.name} unlocks at Level ${tier.minLevel}.` };
  }
  if (Number(character.energy) < job.energyCost) {
    return { ok: false as const, reason: "Not enough Energy." };
  }

  const attributeColumn = columnFor(job.attribute);
  const attributeValue = Number(character[attributeColumn] ?? 5);
  const bonuses = await getPlayerBonuses(characterId);
  const successChance = streetJobSuccessChance(attributeValue, Number(character.heat), bonuses.jobSuccess);
  const succeeded = randomPercent() < successChance;
  const event = succeeded ? rollJobEvent(randomPercent()) : null;
  const payout = jobPayout(job.basePayout, succeeded, tier.failPayoutShare, event);
  // Tires on your whip shave Heat off every job (never below 1).
  let heatGain = Math.max(1, (succeeded ? job.heatGain : job.heatGain + tier.failExtraHeat) - bonuses.heatReduction);
  if (job.key === "courier" && succeeded) {
    const recent = await database
      .prepare(
        "SELECT COUNT(*) AS count FROM activity_logs WHERE character_id = ? AND category = 'job' AND summary = 'Completed Corner Courier.' AND created_at >= ?",
      )
      .bind(characterId, Date.now() - 30 * 60 * 1000)
      .first<{ count: number }>();
    if (Number(recent?.count ?? 0) >= 4) heatGain = 3;
  }
  if (event === "heat") heatGain += EVENT_HEAT_SPIKE;
  const energySpent = Math.max(0, job.energyCost - (event === "tipoff" ? EVENT_TIPOFF_ENERGY : 0));
  const xpGain = succeeded ? job.xpGain : Math.floor(job.xpGain * 0.5);
  const attributeGain = succeeded ? 1 : 0;
  const progression = applyXp(
    Number(character.level),
    Number(character.xp),
    xpGain,
  );
  const newHeat = Math.min(100, Number(character.heat) + heatGain);
  const heatArrest = randomPercent() < getStreetArrestChance(newHeat);
  // A failed higher-tier job can also get you caught, whatever your Heat.
  const failArrest = !succeeded && tier.failArrestChance > 0 && randomPercent() < tier.failArrestChance;
  const arrested = heatArrest || failArrest;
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
      energySpent,
      heatGain,
      progression.xp,
      progression.level,
      progression.skillPointsGained,
      attributeGain,
      arrested ? 1 : 0,
      now,
      arrested ? 1 : 0,
      now + jailSentenceMs(newHeat, Number(character.arrest_count ?? 0)),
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
    event,
    bonusCash: event === "bonus" ? payout - job.basePayout : 0,
    energyRefund: job.energyCost - energySpent,
    riskPreview: job.key === "lookout" && succeeded
      ? {
          heatBand: getHeatBand(newHeat),
          heat: newHeat,
          streetArrestChance: getStreetArrestChance(newHeat),
        }
      : null,
  };
}
