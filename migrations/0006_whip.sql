-- Real cars: each row is one car in a character's garage. Exactly one is active (the whip).
CREATE TABLE character_cars (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  model_key TEXT NOT NULL,
  condition INTEGER NOT NULL,
  engine INTEGER NOT NULL DEFAULT 0,
  tires INTEGER NOT NULL DEFAULT 0,
  paint INTEGER NOT NULL DEFAULT 0,
  armor INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0,
  acquired_at INTEGER NOT NULL
);
CREATE INDEX idx_character_cars_character ON character_cars(character_id);

-- Everyone starts with a car. Players who bought a Vehicle in Gear keep what they paid for.
INSERT INTO character_cars (id, character_id, model_key, condition, is_active, acquired_at)
SELECT 'starter-' || c.id, c.id,
  CASE g.tier WHEN 3 THEN 'tuned_muscle' WHEN 2 THEN 'cannon_coupe' ELSE 'old_school_delta_88' END,
  CASE WHEN g.tier >= 2 THEN 100 ELSE 80 END,
  1, c.created_at
FROM characters c
LEFT JOIN character_gear g ON g.character_id = c.id AND g.slot = 'vehicle';
