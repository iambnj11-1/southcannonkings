/** One raid roll per full window since the last check. */
export const RAID_WINDOW_MS = 3 * 60 * 60 * 1000;
/** A long absence can only stack this many rolls. */
export const RAID_MAX_ROLLS = 3;
/** No cash on hand worth taking, no raid. */
export const RAID_MIN_CASH = 250;
/** New players get a grace period; Lil' Dre, the first lookout, also unlocks at Level 3. */
export const RAID_MIN_LEVEL = 3;

/** A hit takes 10 to 20% of cash on hand. A bad night takes 25 to 40%. Never more than 40%. */
export const HIT_LOSS_PERCENT = { min: 10, max: 20 };
export const BAD_LOSS_PERCENT = { min: 25, max: 40 };
export const MAX_LOSS_PERCENT = 40;

/** A bad night also dings your active car (never below this condition) and hurts one OG. */
export const RAID_CAR_DAMAGE = 15;
export const RAID_CAR_MIN_CONDITION = 10;

/** The random swing on each raid is -10 to +10 on the Defense margin. */
export const RAID_SWING = 10;
/** Margin below this is a bad night; from here up to 0 is a hit; 0 or more is held. */
export const BAD_MARGIN = -15;

export type RaidOutcome = "held" | "hit" | "bad";

/** A bad night also wounds you. At or below this much health, a bad night kills you. */
export const RAID_PLAYER_DAMAGE = 15;
