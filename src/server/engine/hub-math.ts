import { findProperty } from "@/server/catalog/properties";
import { findCribLevel } from "@/server/catalog/crib";
import type { GridKey } from "@/server/catalog/hub";
import { RAID_MIN_LEVEL, RAID_WINDOW_MS } from "@/server/catalog/raids";
import { SAFE_HOUSE_REST_COOLDOWN_MS } from "@/server/catalog/recovery";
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
  /** Your player level, which decides how many crew slots are open. */
  level: number;
  security: number;
  crew: CrewMember[];
  /** Name of the ride you are driving, or null when the garage has none. */
  ride: string | null;
  now: number;
}): { crib: RoomStatus; garage: RoomStatus; squad: RoomStatus } {
  const crib = findCribLevel(input.cribLevel);
  const slots = crewSlots(input.level);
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

export interface Objective {
  title: string;
  detail: string;
  action: string;
  href: string;
}

/**
 * The single "what to do next" hint. It follows the early Chop Shop upgrade path, so a new player
 * always has one clear next step.
 */
export function nextObjective(input: { cash: number; securityLevel: number; busy: boolean }): Objective {
  const { cash, securityLevel, busy } = input;
  if (busy) {
    return { title: "Wait for the teardown", detail: "Return when the bay timer hits zero.", action: "Chop Shop", href: "/chop-shop" };
  }
  if (securityLevel < 2 && cash < 650) {
    return { title: "Earn toward Security 2", detail: `$${650 - cash} more unlocks lower Chop Shop risk.`, action: "Take a job", href: "/jobs" };
  }
  if (securityLevel < 2) {
    return { title: "Upgrade your Chop Shop", detail: "Security 2 cuts risk and bust Heat.", action: "Upgrade", href: "/chop-shop" };
  }
  if (cash < 900) {
    return { title: "Earn toward Tools 2", detail: `$${900 - cash} more unlocks better Chop payouts.`, action: "Take a job", href: "/jobs" };
  }
  return { title: "Improve Chop Shop Tools", detail: "Tools 2 adds payout and rare-part chances.", action: "Upgrade", href: "/chop-shop" };
}

/** A finished teardown is waiting to be claimed, so that beats any other hint. */
export function withBayDone(objective: Objective, bay: ChopBay): Objective {
  if (bay.kind !== "done") return objective;
  return { title: "Claim your teardown", detail: `${bay.vehicle} is done. Collect the payout.`, action: "Claim", href: "/chop-shop" };
}

/** Whether the Safe House rest is ready, and how long (in milliseconds) until it is. */
export function restStatus(lastRestedAt: number | null, now: number) {
  const remaining = lastRestedAt ? Math.max(0, lastRestedAt + SAFE_HOUSE_REST_COOLDOWN_MS - now) : 0;
  return { ready: remaining === 0, remaining };
}

export type ChopBay =
  | { kind: "open" }
  | { kind: "running"; vehicle: string; remaining: number }
  | { kind: "done"; vehicle: string };

/** The chop bay's state for the garage chip. A finished teardown stays "done" until you claim it. */
export function chopBay(active: { vehicle: string; completesAt: number } | null, now: number): ChopBay {
  if (!active) return { kind: "open" };
  const remaining = active.completesAt - now;
  return remaining > 0 ? { kind: "running", vehicle: active.vehicle, remaining } : { kind: "done", vehicle: active.vehicle };
}

/** The Heat band shown with the Heat number. */
export function heatBand(heat: number) {
  return heat >= 85 ? "Locked Target" : heat >= 70 ? "Critical" : heat >= 50 ? "Hot" : heat >= 30 ? "Watched" : "Clear";
}

/**
 * The one-line status under each picture on the hub. Timers only show once the browser's clock is known
 * (`now`), so the first paint matches the server.
 */
export function placeLines(input: {
  crib: RoomStatus;
  garage: RoomStatus;
  chop: { vehicle: string; completesAt: number } | null;
  lastRestedAt: number | null;
  perHour: number;
  skillPoints: number;
  heat: number;
  now: number | null;
}): Record<GridKey, string> {
  const { now } = input;
  const rest = restStatus(input.lastRestedAt, now ?? 0);
  const bay = chopBay(input.chop, now ?? 0);
  return {
    hq: "Street jobs",
    eastside: "Fight rivals",
    airfield: "Coming soon",
    lounge: input.perHour > 0 ? `$${input.perHour.toLocaleString()} / hr` : "Night business",
    chop:
      now === null
        ? "Chop bay"
        : bay.kind === "open"
          ? "Bay open"
          : bay.kind === "running"
            ? `${bay.vehicle} · ${formatCountdown(bay.remaining)}`
            : `${bay.vehicle} · Claim`,
    crib: now === null ? input.crib.line : `${input.crib.line} · ${rest.ready ? "Rest ready" : `Rest in ${formatCountdown(rest.remaining)}`}`,
    garage: input.garage.line,
    armory: "Weapons and armor",
    gym: input.skillPoints > 0 ? `${input.skillPoints} skill point${input.skillPoints === 1 ? "" : "s"} to spend` : "Train and skills",
    heat: `Heat ${input.heat}%`,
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
