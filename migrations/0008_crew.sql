-- Crew: OGs a character has hired. An injured OG gives nothing until injured_until passes or they are healed.
CREATE TABLE character_ogs (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  og_key TEXT NOT NULL,
  injured_until INTEGER,
  hired_at INTEGER NOT NULL,
  UNIQUE(character_id, og_key)
);
CREATE INDEX idx_character_ogs_character ON character_ogs(character_id);
