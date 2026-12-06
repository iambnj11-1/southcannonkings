-- Raids. The clock is checked lazily when the character loads, like Energy regen.
-- 0 means "not started yet": the first load starts the clock without rolling, so nothing is retroactive.
ALTER TABLE characters ADD COLUMN last_raid_check_at INTEGER NOT NULL DEFAULT 0;

CREATE TABLE raid_reports (
  id TEXT PRIMARY KEY,           -- 'raid:<character>:<window time>', so one window can only resolve once
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  occurred_at INTEGER NOT NULL,
  outcome TEXT NOT NULL,         -- 'held' | 'hit' | 'bad'
  cash_lost INTEGER NOT NULL DEFAULT 0,
  car_damage INTEGER NOT NULL DEFAULT 0,
  og_key TEXT,
  defense INTEGER NOT NULL,
  power INTEGER NOT NULL,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_raid_reports_character ON raid_reports(character_id, seen);
