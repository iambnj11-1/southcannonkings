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
