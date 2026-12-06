import { findOg, healCost, type Og } from "@/server/catalog/ogs";
import { BAD_LOSS_PERCENT, BAD_MARGIN, HIT_LOSS_PERCENT, MAX_LOSS_PERCENT, RAID_SWING, type RaidOutcome } from "@/server/catalog/raids";
import { CRIB_LEVELS, DEPOSIT_FEE_RATE, SECURITY_LEVELS, findCribLevel, findSecurityLevel } from "@/server/catalog/crib";

export interface CribState {
  level: number;
  security: number;
}

export const DEFAULT_CRIB: CribState = { level: 1, security: 0 };

export const garageSize = (cribLevel: number) => findCribLevel(cribLevel)?.garage ?? CRIB_LEVELS[0].garage;
export const crewSlots = (cribLevel: number) => findCribLevel(cribLevel)?.crewSlots ?? CRIB_LEVELS[0].crewSlots;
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
}

export const isHealthy = (member: CrewMember, now: number) => member.injuredUntil === null || member.injuredUntil <= now;

/** Lookout points (cut the raid chance) and Muscle points (add Defense) from healthy crew only. */
export function crewBonuses(crew: CrewMember[], now: number) {
  let lookout = 0;
  let muscle = 0;
  for (const member of crew) {
    const og = findOg(member.key);
    if (!og || !isHealthy(member, now)) continue;
    if (og.role === "lookout") lookout += og.power;
    else muscle += og.power;
  }
  return { lookout, muscle };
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
  if (crewCount >= slots) return { ok: false, reason: "Your crib has no room for more crew. Upgrade your home." };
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
