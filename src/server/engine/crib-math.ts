import { MAX_OG_RANK, crewSlotsForLevel, findOg, nextSlotLevel, healCost, rankPower, trainCost, type Og } from "@/server/catalog/ogs";
import { BAD_LOSS_PERCENT, BAD_MARGIN, HIT_LOSS_PERCENT, MAX_LOSS_PERCENT, RAID_SWING, type RaidOutcome } from "@/server/catalog/raids";
import { CRIB_LEVELS, DEPOSIT_FEE_RATE, SECURITY_LEVELS, findCribLevel, findSecurityLevel } from "@/server/catalog/crib";

export interface CribState {
  level: number;
  security: number;
}

export const DEFAULT_CRIB: CribState = { level: 1, security: 0 };

export const garageSize = (cribLevel: number) => findCribLevel(cribLevel)?.garage ?? CRIB_LEVELS[0].garage;
/** Crew slots open with your player level (not your crib). */
export const crewSlots = crewSlotsForLevel;
export const securityDefense = (securityLevel: number) => findSecurityLevel(securityLevel)?.defense ?? 0;

/** The bank keeps 5% of a deposit, rounded up, never less than $1. */
export function depositFee(amount: number) {
  return Math.max(1, Math.ceil(amount * DEPOSIT_FEE_RATE));
}

type MoneyCheck = { ok: true; amount: number; fee: number; credited: number } | { ok: false; reason: string };

const wholeAmount = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null);

export function checkDeposit(input: { amount: unknown; cash: number }): MoneyCheck {
  const amount = wholeAmount(input.amount);
  if (amount === null) return { ok: false, reason: "Enter a whole dollar amount." };
  if (amount > input.cash) return { ok: false, reason: "You don't have that much on hand." };
  const fee = depositFee(amount);
  if (amount <= fee) return { ok: false, reason: `Deposit more than the $${fee} fee.` };
  return { ok: true, amount, fee, credited: amount - fee };
}

export function checkWithdraw(input: { amount: unknown; bank: number }): MoneyCheck {
  const amount = wholeAmount(input.amount);
  if (amount === null) return { ok: false, reason: "Enter a whole dollar amount." };
  if (amount > input.bank) return { ok: false, reason: "You don't have that much in the bank." };
  return { ok: true, amount, fee: 0, credited: amount };
}

type Upgrade = { ok: true; cost: number; toLevel: number } | { ok: false; reason: string };

export function checkHomeUpgrade(input: { crib: CribState; level: number; cash: number }): Upgrade {
  const next = findCribLevel(input.crib.level + 1);
  if (!next) return { ok: false, reason: "Your home is fully upgraded." };
  if (input.level < next.minLevel) return { ok: false, reason: `${next.name} unlocks at Level ${next.minLevel}.` };
  if (input.cash < next.price) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost: next.price, toLevel: next.level };
}

export function checkSecurityUpgrade(input: { crib: CribState; level: number; cash: number }): Upgrade {
  const next = SECURITY_LEVELS.find((entry) => entry.level === input.crib.security + 1);
  if (!next) return { ok: false, reason: "Your security is fully upgraded." };
  if (input.level < next.minLevel) return { ok: false, reason: `${next.name} unlocks at Level ${next.minLevel}.` };
  if (input.cash < next.price) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost: next.price, toLevel: next.level };
}

export interface CrewMember {
  key: string;
  injuredUntil: number | null;
  /** Training level, 1 to 3. */
  rank: number;
}

export const isHealthy = (member: CrewMember, now: number) => member.injuredUntil === null || member.injuredUntil <= now;

/** Lookout points (cut the raid chance) and Muscle points (add Defense) from healthy crew only. */
export function crewBonuses(crew: CrewMember[], now: number) {
  let lookout = 0;
  let muscle = 0;
  for (const member of crew) {
    const og = findOg(member.key);
    if (!og || !isHealthy(member, now)) continue;
    const power = rankPower(og, member.rank);
    if (og.role === "lookout") lookout += power;
    else muscle += power;
  }
  return { lookout, muscle };
}

/** Most Heat the crew can take off a single job, and most Fight power they can add. */
export const CREW_HEAT_CUT_CAP = 2;
export const CREW_FIGHT_POWER_CAP = 4;

/**
 * What the crew does every day, outside raids. Each healthy lookout takes 1 Heat off every street
 * job; healthy muscle adds 1 Fight power per 10 muscle points. Both are capped so the crew can
 * never trivialise jobs or fights.
 */
export function crewDaily(crew: CrewMember[], now: number) {
  let lookouts = 0;
  for (const member of crew) {
    const og = findOg(member.key);
    if (og?.role === "lookout" && isHealthy(member, now)) lookouts += 1;
  }
  const { muscle } = crewBonuses(crew, now);
  return {
    heatCut: Math.min(CREW_HEAT_CUT_CAP, lookouts),
    fightPower: Math.min(CREW_FIGHT_POWER_CAP, Math.floor(muscle / 10)),
  };
}

/** Chance (percent per window) that a raid is attempted, kept to 0–35. */
export function raidChance(input: { heat: number; cashOnHand: number; lookout: number }) {
  const raw = 5 + Math.floor(input.heat / 4) + Math.floor(input.cashOnHand / 500) - input.lookout;
  return Math.max(0, Math.min(35, raw));
}

/** How strong the crew coming for you is. */
export function raidPower(input: { level: number; heat: number; cashOnHand: number }) {
  return 15 + input.level * 3 + Math.floor(input.heat / 4) + Math.floor(input.cashOnHand / 1000);
}

/** Security, healthy Muscle, and Armor gear plus whip Armor tuning. */
export function totalDefense(input: { security: number; muscle: number; armor: number }) {
  return securityDefense(input.security) + input.muscle + input.armor;
}

type CrewCheck = { ok: true; cost: number } | { ok: false; reason: string };

export function checkHire(input: { og?: Og; level: number; cash: number; crewCount: number; slots: number; alreadyHired: boolean }): CrewCheck {
  const { og, level, cash, crewCount, slots, alreadyHired } = input;
  if (!og) return { ok: false, reason: "Unknown OG." };
  if (alreadyHired) return { ok: false, reason: `${og.name} already works for you.` };
  if (level < og.minLevel) return { ok: false, reason: `${og.name} will work with you at Level ${og.minLevel}.` };
  if (crewCount >= slots) {
    const next = nextSlotLevel(level);
    return { ok: false, reason: next ? `No open crew slot. The next one opens at Level ${next}.` : "No open crew slot." };
  }
  if (cash < og.price) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost: og.price };
}

export function checkHeal(input: { og?: Og; member?: CrewMember; cash: number; now: number }): CrewCheck {
  const { og, member, cash, now } = input;
  if (!og || !member) return { ok: false, reason: "That OG isn't on your crew." };
  if (isHealthy(member, now)) return { ok: false, reason: `${og.name} isn't hurt.` };
  const cost = healCost(og);
  if (cash < cost) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost };
}

export function checkTrain(input: { og?: Og; member?: CrewMember; cash: number; now: number }): CrewCheck {
  const { og, member, cash, now } = input;
  if (!og || !member) return { ok: false, reason: "That OG isn't on your crew." };
  if (member.rank >= MAX_OG_RANK) return { ok: false, reason: `${og.name} is already fully trained.` };
  if (!isHealthy(member, now)) return { ok: false, reason: `${og.name} is hurt. Heal him first.` };
  const cost = trainCost(og, member.rank + 1);
  if (cost === null) return { ok: false, reason: `${og.name} is already fully trained.` };
  if (cash < cost) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost };
}

/** Defense minus raid power, plus a random swing of -10 to +10. `roll` is 0–99. */
export function raidMargin(defense: number, power: number, roll: number) {
  return defense - power + (Math.floor((roll * (2 * RAID_SWING + 1)) / 100) - RAID_SWING);
}

export function raidOutcome(margin: number): RaidOutcome {
  if (margin >= 0) return "held";
  return margin >= BAD_MARGIN ? "hit" : "bad";
}

/** Percent of cash on hand a raid takes. `roll` is 0–99. Zero when the raid is held. */
export function raidLossPercent(outcome: RaidOutcome, roll: number) {
  if (outcome === "held") return 0;
  const range = outcome === "hit" ? HIT_LOSS_PERCENT : BAD_LOSS_PERCENT;
  return Math.min(MAX_LOSS_PERCENT, range.min + Math.floor((roll * (range.max - range.min + 1)) / 100));
}

/** Whole dollars lost, never more than you have. */
export function raidLoss(cashOnHand: number, percent: number) {
  return Math.max(0, Math.min(cashOnHand, Math.floor((cashOnHand * percent) / 100)));
}

export interface RiskSummary {
  defense: number;
  power: number;
  chance: number;
  lookout: number;
  muscle: number;
  slots: number;
}

/** The raid numbers shown on the Crew and Raid watch views, worked out the same way everywhere. */
export function buildRiskSummary(input: {
  level: number;
  heat: number;
  cash: number;
  crib: CribState;
  crew: CrewMember[];
  /** Armor gear plus whip Armor tuning. */
  armor: number;
  now: number;
}): RiskSummary {
  const { lookout, muscle } = crewBonuses(input.crew, input.now);
  return {
    defense: totalDefense({ security: input.crib.security, muscle, armor: input.armor }),
    power: raidPower({ level: input.level, heat: input.heat, cashOnHand: input.cash }),
    chance: raidChance({ heat: input.heat, cashOnHand: input.cash, lookout }),
    lookout,
    muscle,
    slots: crewSlots(input.level),
  };
}
