-- The Crib: one home per character. Level sets garage and crew space; security adds raid Defense.
CREATE TABLE cribs (
  character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  level INTEGER NOT NULL DEFAULT 1,
  security INTEGER NOT NULL DEFAULT 0
);
INSERT INTO cribs (character_id) SELECT id FROM characters;
