-- Energy regenerates lazily: the clock starts at energy_synced_at (0 = not started yet).
ALTER TABLE characters ADD COLUMN energy_synced_at INTEGER NOT NULL DEFAULT 0;

-- One row per gear slot. The tier owned is the tier equipped.
CREATE TABLE IF NOT EXISTS character_gear (
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  slot TEXT NOT NULL,
  tier INTEGER NOT NULL,
  PRIMARY KEY (character_id, slot)
);
