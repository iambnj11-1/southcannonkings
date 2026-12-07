-- Danger rules: Heat cools off on its own (lazily, like Energy), raids can wound you and kill crew, and the
-- fallen are remembered on the Memorial.
ALTER TABLE characters ADD COLUMN heat_synced_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE raid_reports ADD COLUMN og_died INTEGER NOT NULL DEFAULT 0;
ALTER TABLE raid_reports ADD COLUMN player_damage INTEGER NOT NULL DEFAULT 0;
ALTER TABLE raid_reports ADD COLUMN player_died INTEGER NOT NULL DEFAULT 0;

CREATE TABLE memorial (
  id TEXT PRIMARY KEY,           -- 'death:<character>' or 'og:<character>:<og>:<time>', so a death is recorded once
  character_id TEXT NOT NULL,
  kind TEXT NOT NULL,            -- 'player' | 'og'
  name TEXT NOT NULL,
  og_key TEXT,
  role TEXT,
  level INTEGER,
  cause TEXT NOT NULL,
  died_at INTEGER NOT NULL
);
CREATE INDEX idx_memorial_died ON memorial(died_at);
