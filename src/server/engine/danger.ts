/**
 * The danger rules, as plain functions (safe to import anywhere): when you may not act, how Heat cools off,
 * what bail costs, and how a hit lands.
 */

/** At this Heat the cops are on you: no jobs, fights, thefts or chop work until it cools. */
export const LOCKOUT_HEAT = 85;
/** From here a risky action warns you about the arrest odds. */
export const RISKY_HEAT = 70;
/** Heat falls 1 point per this long, for as long as you are not adding to it. */
export const HEAT_DECAY_MS = 6 * 60 * 1000;

export interface ActorState {
  status: unknown;
  statusUntil: unknown;
  heat: number;
  health: number;
  now: number;
  /** The most health this action could cost you. If you have no more than that, it is blocked. */
  maxDamage?: number;
  /** Actions that only add risk to a lockout (not a rest or a shop) can skip the Heat rule. */
  ignoreHeat?: boolean;
}

/** Why you cannot take a risky action right now, or null when you can. */
export function actionBlock({ status, statusUntil, heat, health, now, maxDamage = 0, ignoreHeat = false }: ActorState): string | null {
  if (status === "dead") return "You are dead.";
  if (status === "jail" && Number(statusUntil ?? 0) > now) return "You are in Jail.";
  if (!ignoreHeat && heat >= LOCKOUT_HEAT) return "Too hot to move. Lay low until the Heat cools.";
  if (maxDamage > 0 && health <= maxDamage) return "Too hurt. That could kill you. Rest first.";
  return null;
}

/** True when the arrest odds are high enough that an action should ask you to confirm. */
export const isRisky = (heat: number) => heat >= RISKY_HEAT && heat < LOCKOUT_HEAT;

/**
 * Heat after cooling off. `syncedAt` of 0 only starts the clock, so nothing is retroactive. The clock moves
 * by whole steps only, so a partial step is never lost.
 */
export function projectHeat(heat: number, syncedAt: number, now: number) {
  if (heat <= 0 || !syncedAt) return { heat: Math.max(0, heat), syncedAt: now };
  const steps = Math.max(0, Math.floor((now - syncedAt) / HEAT_DECAY_MS));
  if (steps === 0) return { heat, syncedAt };
  const next = Math.max(0, heat - steps);
  return { heat: next, syncedAt: next === 0 ? now : syncedAt + steps * HEAT_DECAY_MS };
}

/**
 * How long an arrest lands you in Jail: 5 minutes, plus 1 for every 5 points of Heat, plus 2 for each earlier
 * arrest (up to 5 of them). Never more than 40 minutes.
 */
export function jailSentenceMs(heat: number, priorArrests: number) {
  const minutes = 5 + Math.round(Math.max(0, heat) / 5) + 2 * Math.min(5, Math.max(0, priorArrests));
  return Math.min(40, minutes) * 60 * 1000;
}

/** Time left until Heat drops below the lockout, or 0 when it already has. */
export function lockoutRemainingMs(heat: number, syncedAt: number, now: number) {
  if (heat < LOCKOUT_HEAT) return 0;
  const toDrop = heat - LOCKOUT_HEAT + 1;
  const sinceStep = syncedAt ? Math.max(0, now - syncedAt) % HEAT_DECAY_MS : 0;
  return toDrop * HEAT_DECAY_MS - sinceStep;
}

/** What it costs to walk out of Jail now. Never less than $50. */
export function bailCost(remainingMs: number, level: number) {
  if (remainingMs <= 0) return 0;
  return Math.max(50, Math.ceil(remainingMs / 60000) * (10 + level * 5));
}

/** Health left after a hit, and whether it killed. */
export function takeHit(health: number, damage: number) {
  const left = Math.max(0, health - damage);
  return { health: left, died: left === 0 };
}
