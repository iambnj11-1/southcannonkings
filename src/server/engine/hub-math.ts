import { findProperty } from "@/server/catalog/properties";
import { findCribLevel } from "@/server/catalog/crib";
import { RAID_MIN_LEVEL, RAID_WINDOW_MS } from "@/server/catalog/raids";
import { crewSlots, isHealthy, type CrewMember } from "@/server/engine/crib-math";
import { hourlyIncome, type OwnedProperty } from "@/server/engine/turf-math";

/** Pure helpers for the Mission Control screen. Safe to import from the browser. */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Day 1 is the day you started. Never below 1, even if the clock looks wrong. */
export function hubDay(createdAt: number, now: number) {
  if (!Number.isFinite(createdAt) || createdAt <= 0 || now < createdAt) return 1;
  return Math.floor((now - createdAt) / DAY_MS) + 1;
}

/** Total property income per hour across everything you own. */
export function incomePerHour(owned: Record<string, OwnedProperty>) {
  let total = 0;
  for (const [key, entry] of Object.entries(owned)) {
    const property = findProperty(key);
    if (property) total += hourlyIncome(property, entry.upgradeLevel) * entry.quantity;
  }
  return total;
}

export type RaidClock =
  /** Under the raid level: no raids yet. */
  | { kind: "grace"; level: number }
  /** The raid clock has not started yet. */
  | { kind: "starting" }
  /** The next raid check lands at `at` (a time in milliseconds). */
  | { kind: "countdown"; at: number };

/**
 * When the next raid check is due. Raids are checked in 3-hour windows counted from the last check,
 * and the check happens the next time anything loads, so this is the earliest a raid can land.
 */
export function raidClock(input: { level: number; lastCheckAt: number; now: number }): RaidClock {
  if (input.level < RAID_MIN_LEVEL) return { kind: "grace", level: RAID_MIN_LEVEL };
  if (!Number.isFinite(input.lastCheckAt) || input.lastCheckAt <= 0) return { kind: "starting" };
  return { kind: "countdown", at: Math.max(input.now, input.lastCheckAt + RAID_WINDOW_MS) };
}

export interface RoomStatus {
  title: string;
  line: string;
}

/** The one-line status shown on each lit room. */
export function roomStatus(input: {
  cribLevel: number;
  security: number;
  crew: CrewMember[];
  /** Name of the ride you are driving, or null when the garage has none. */
  ride: string | null;
  now: number;
}): { crib: RoomStatus; garage: RoomStatus; squad: RoomStatus } {
  const crib = findCribLevel(input.cribLevel);
  const slots = crewSlots(input.cribLevel);
  const hurt = input.crew.filter((member) => !isHealthy(member, input.now)).length;
  const squadLine = `${input.crew.length}/${slots} crew${hurt > 0 ? ` · ${hurt} hurt` : ""}`;
  return {
    crib: {
      title: crib?.name ?? "The Crib",
      line: input.security > 0 ? `Security ${input.security}` : "No security yet",
    },
    garage: { title: "Garage", line: input.ride ? `Riding: ${input.ride}` : "No ride" },
    squad: { title: "Squad", line: squadLine },
  };
}

/** `h:mm:ss` for long waits, `m:ss` for short ones. Never negative. */
export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}
