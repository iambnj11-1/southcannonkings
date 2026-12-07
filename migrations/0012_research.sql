-- Lab research: one row per project a character has started. A project is finished once completes_at has passed.
CREATE TABLE research (
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  project_key TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completes_at INTEGER NOT NULL,
  PRIMARY KEY (character_id, project_key)
);
