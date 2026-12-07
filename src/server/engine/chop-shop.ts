import { actionBlock, jailSentenceMs } from "@/server/engine/danger";
import { env } from "cloudflare:workers";
import { CHOP_ENERGY_COST, CHOP_VEHICLES, type ChopVehicle } from "@/server/catalog/chop-shop";
import { applyXp } from "@/server/engine/progression";
import { getBustArrestChance, randomPercent as randomHeatPercent } from "@/server/engine/heat";
import { getPlayerBonuses } from "@/server/engine/bonuses";

interface ChopDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      run(): Promise<{ success: boolean; meta: { changes: number } }>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

export type ChopOutcome = "clean" | "hot" | "busted";

export function clampInteger(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, Math.trunc(value)));
}

export function resolveChopOutcome(riskPercent: number, roll: number): ChopOutcome {
  if (roll < Math.floor(riskPercent / 3)) return "busted";
  if (roll < riskPercent) return "hot";
  return "clean";
}

export async function boostVehicle(characterId: string, vehicleKey: string) {
  const database = (env as unknown as { DB: ChopDatabase }).DB;
  const vehicle = CHOP_VEHICLES.find((entry) => entry.key === vehicleKey);
  if (!vehicle) return { ok: false as const, reason: "Unknown vehicle." };

  const character = await database
    .prepare(
      "SELECT id, energy, heat, dexterity, street_smarts, origin_archetype, status, status_until FROM characters WHERE id = ?",
    )
    .bind(characterId)
    .first<{
      id: string;
      energy: number;
      heat: number;
      dexterity: number;
      street_smarts: number;
      origin_archetype: string;
      status: string;
      status_until: number | null;
    }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  const blocked = actionBlock({ status: character.status, statusUntil: character.status_until, heat: character.heat, health: 100, now: Date.now() });
  if (blocked) return { ok: false as const, reason: blocked };
  const activeJobCount = await database
    .prepare(
      "SELECT COUNT(*) AS count FROM chop_jobs WHERE character_id = ? AND status = 'in_progress'",
    )
    .bind(characterId)
    .first<{ count: number }>();
  const facility = await database
    .prepare("SELECT bay_level, tools_level, security_level FROM chop_shops WHERE character_id = ?")
    .bind(characterId)
    .first<{ bay_level: number; tools_level: number; security_level: number }>();
  const baySlots = Number(facility?.bay_level ?? 1);
  const securityLevel = Number(facility?.security_level ?? 1);
  if (Number(activeJobCount?.count ?? 0) >= baySlots) {
    return { ok: false as const, reason: "This bay is already in use." };
  }

  const energyCost = CHOP_ENERGY_COST;
  if (character.energy < energyCost) return { ok: false as const, reason: "Not enough Energy." };

  const mechanicBonus = character.origin_archetype === "mechanic" ? 8 : 0;
  const riskSnapshot = clampInteger(
    vehicle.riskPercent + Math.floor(character.heat / 5) - Math.floor((character.dexterity + character.street_smarts) / 3) - mechanicBonus - (securityLevel >= 2 ? 5 : 0),
    5,
    75,
  );
  const now = Date.now();
  const jobId = crypto.randomUUID();
  const completesAt = now + vehicle.teardownMinutes * 60 * 1000;

  const energyUpdate = database
    .prepare(
      "UPDATE characters SET energy = energy - ?, heat = MIN(100, heat + ?), status = CASE WHEN status_until IS NOT NULL AND status_until <= ? THEN 'active' ELSE status END, status_until = CASE WHEN status_until IS NOT NULL AND status_until <= ? THEN NULL ELSE status_until END WHERE id = ? AND energy >= ?",
    )
    .bind(energyCost, 2, now, now, characterId, energyCost);
  const jobInsert = database
    .prepare(
      "INSERT INTO chop_jobs (id, character_id, vehicle_key, status, started_at, completes_at, estimated_payout, risk_snapshot) VALUES (?, ?, ?, 'in_progress', ?, ?, ?, ?)",
    )
    .bind(jobId, characterId, vehicle.key, now, completesAt, vehicle.basePayout, riskSnapshot);

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>([
    energyUpdate,
    jobInsert,
  ]);
  if (!result[0]?.success || result[0].meta.changes !== 1) {
    return { ok: false as const, reason: "The vehicle boost could not be committed." };
  }

  return {
    ok: true as const,
    jobId,
    vehicle,
    riskSnapshot,
    completesAt,
  };
}

export async function claimChop(characterId: string, jobId: string, now = Date.now()) {
  const database = (env as unknown as { DB: ChopDatabase }).DB;
  const job = await database
    .prepare(
      "SELECT id, character_id, vehicle_key, status, completes_at, estimated_payout, risk_snapshot FROM chop_jobs WHERE id = ? AND character_id = ?",
    )
    .bind(jobId, characterId)
    .first<{
      id: string;
      character_id: string;
      vehicle_key: string;
      status: string;
      completes_at: number;
      estimated_payout: number;
      risk_snapshot: number;
    }>();

  if (!job) return { ok: false as const, reason: "Chop job not found." };
  if (job.status !== "in_progress") return { ok: false as const, reason: "This chop has already been resolved." };
  if (now < job.completes_at) return { ok: false as const, reason: "The teardown is not finished.", retryAt: job.completes_at };

  const character = await database
    .prepare("SELECT level, xp, origin_archetype, cash, heat, status, status_until, arrest_count FROM characters WHERE id = ?")
    .bind(characterId)
    .first<{ level: number; xp: number; origin_archetype: string; cash: number; heat: number; status: string; status_until: number | null; arrest_count: number }>();
  if (!character) return { ok: false as const, reason: "Character not found." };
  const blocked = actionBlock({ status: character.status, statusUntil: character.status_until, heat: character.heat, health: 100, now, ignoreHeat: true });
  if (blocked) return { ok: false as const, reason: blocked };
  const facility = await database
    .prepare("SELECT security_level, tools_level FROM chop_shops WHERE character_id = ?")
    .bind(characterId)
    .first<{ security_level: number; tools_level: number }>();
  const securityLevel = Number(facility?.security_level ?? 1);
  const toolsLevel = Number(facility?.tools_level ?? 1);

  const vehicle = CHOP_VEHICLES.find((entry) => entry.key === job.vehicle_key);
  const mechanicBonus = character.origin_archetype === "mechanic" ? 1.1 : 1;
  const outcome = resolveChopOutcome(job.risk_snapshot, randomHeatPercent());
  let payout = 0;
  let heatGain = 0;
  let xpGain = 0;
  let dexterityGain = 0;

  if (outcome === "clean") {
    payout = Math.floor(job.estimated_payout * mechanicBonus * (toolsLevel >= 2 ? 1.1 : 1));
    heatGain = vehicle?.heatGain ? Math.max(1, Math.floor(vehicle.heatGain * 0.35)) : 3;
    xpGain = 35;
    dexterityGain = 1;
  } else if (outcome === "hot") {
    payout = Math.floor(job.estimated_payout * 0.55 * mechanicBonus);
    heatGain = vehicle?.heatGain ?? 10;
    xpGain = 18;
  } else {
    payout = 0;
    heatGain = Math.min(25, (vehicle?.heatGain ?? 10) * 2);
    xpGain = 8;
  }
  const newHeat = Math.min(100, character.heat + heatGain);
  const arrested = outcome === "busted"
    ? randomHeatPercent() < Math.max(0, getBustArrestChance(newHeat, securityLevel) - (await getPlayerBonuses(characterId)).bustReduction)
    : false;
  const bustLoss = outcome === "busted" && !arrested
    ? Math.min(25, Math.floor(character.cash * 0.05))
    : 0;
  const arrestLoss = arrested
    ? Math.min(100, Math.floor(character.cash * 0.1))
    : 0;
  const netPayout = payout - bustLoss - arrestLoss;
  const toolsPartsReward =
    outcome === "clean" &&
    toolsLevel >= 2 &&
    randomHeatPercent() < 25;
  const existingParts = toolsPartsReward
    ? await database
        .prepare(
          "SELECT COALESCE(SUM(quantity), 0) AS quantity FROM inventory_items WHERE character_id = ? AND item_key = 'cleaning_parts'",
        )
        .bind(characterId)
        .first<{ quantity: number }>()
    : null;

  const progression = applyXp(character.level, character.xp, xpGain);
  const jobUpdate = database
    .prepare("UPDATE chop_jobs SET status = 'claimed' WHERE id = ? AND status = 'in_progress'")
    .bind(jobId);
  const characterUpdate = database
    .prepare(
      "UPDATE characters SET cash = cash + ?, heat = MIN(100, heat + ?), xp = ?, level = ?, unspent_skill_points = unspent_skill_points + ?, dexterity = dexterity + ?, status = CASE WHEN ? THEN 'jail' WHEN status_until IS NOT NULL AND status_until <= ? THEN 'active' ELSE status END, status_until = CASE WHEN ? THEN ? WHEN status_until IS NOT NULL AND status_until <= ? THEN NULL ELSE status_until END, last_arrested_at = CASE WHEN ? THEN ? ELSE last_arrested_at END, arrest_count = arrest_count + ? WHERE id = ?",
    )
    .bind(
      netPayout,
      heatGain,
      progression.xp,
      progression.level,
      progression.skillPointsGained,
      dexterityGain,
      arrested ? 1 : 0,
      now,
      arrested ? 1 : 0,
      now + jailSentenceMs(newHeat, Number(character.arrest_count ?? 0)),
      now,
      arrested ? 1 : 0,
      now,
      arrested ? 1 : 0,
      characterId,
    );
  const chopUpdate = database
    .prepare(
      "UPDATE chop_shops SET total_cars_chopped = total_cars_chopped + 1 WHERE character_id = ?",
    )
    .bind(characterId);
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'chop_shop', ?, ?, ?, ?)",
    )
    .bind(
      crypto.randomUUID(),
      characterId,
      outcome === "clean" ? "Completed a clean chop." : outcome === "hot" ? "Completed a hot chop." : "The chop was busted.",
      netPayout,
      xpGain,
      now,
    );

  const statements: unknown[] = [
    jobUpdate,
    characterUpdate,
    chopUpdate,
    log,
  ];
  if (toolsPartsReward && Number(existingParts?.quantity ?? 0) < 3) {
    statements.push(
      database
        .prepare(
          "INSERT INTO inventory_items (id, character_id, item_key, category, quantity, is_equipped) VALUES (?, ?, 'cleaning_parts', 'vehicle_part', 1, 0)",
        )
        .bind(crypto.randomUUID(), characterId),
    );
  }
  if (outcome === "busted" && !arrested) {
    statements.push(
      database
        .prepare(
          "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'bust', 'The chop was busted. A fixed loss was applied.', ?, 0, ?)",
        )
        .bind(crypto.randomUUID(), characterId, -bustLoss, now),
    );
  }
  if (arrested) {
    statements.push(
      database
        .prepare(
          "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'arrest', 'Arrested after a bust. Sent to Jail.', ?, 0, ?)",
        )
        .bind(crypto.randomUUID(), characterId, -arrestLoss, now),
    );
  }

  const result = await database.batch<{ meta: { changes: number }; success: boolean }>(statements);
  if (!result[0]?.success || result[0].meta.changes !== 1) {
    return { ok: false as const, reason: "The chop outcome could not be committed." };
  }

  return { ok: true as const, outcome, payout: netPayout, heatGain, xpGain, arrested, bustLoss, arrestLoss };
}
