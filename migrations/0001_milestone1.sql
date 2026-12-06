CREATE TABLE characters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  nickname TEXT,
  origin_archetype TEXT NOT NULL,
  avatar_config TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  unspent_skill_points INTEGER NOT NULL DEFAULT 0,
  reputation INTEGER NOT NULL DEFAULT 0,
  cash INTEGER NOT NULL DEFAULT 500,
  bank_cash INTEGER NOT NULL DEFAULT 0,
  health INTEGER NOT NULL DEFAULT 100,
  max_health INTEGER NOT NULL DEFAULT 100,
  energy INTEGER NOT NULL DEFAULT 100,
  max_energy INTEGER NOT NULL DEFAULT 100,
  heat INTEGER NOT NULL DEFAULT 0,
  strength INTEGER NOT NULL DEFAULT 5,
  dexterity INTEGER NOT NULL DEFAULT 5,
  endurance INTEGER NOT NULL DEFAULT 5,
  intelligence INTEGER NOT NULL DEFAULT 5,
  charisma INTEGER NOT NULL DEFAULT 5,
  street_smarts INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'active',
  status_until INTEGER,
  last_rested_at INTEGER,
  last_synced_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE chop_shops (
  character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  bay_level INTEGER NOT NULL DEFAULT 1,
  tools_level INTEGER NOT NULL DEFAULT 1,
  security_level INTEGER NOT NULL DEFAULT 1,
  total_cars_chopped INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE chop_jobs (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  vehicle_key TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  completes_at INTEGER NOT NULL,
  estimated_payout INTEGER NOT NULL,
  risk_snapshot INTEGER NOT NULL
);

CREATE TABLE inventory_items (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  category TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  is_equipped INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE character_properties (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  property_key TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  upgrade_level INTEGER NOT NULL DEFAULT 1,
  UNIQUE(character_id, property_key)
);

CREATE TABLE story_records (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  choice_key TEXT NOT NULL,
  outcome_summary TEXT NOT NULL,
  resolved_at INTEGER NOT NULL,
  UNIQUE(character_id, event_key)
);

CREATE TABLE activity_logs (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  cash_delta INTEGER NOT NULL DEFAULT 0,
  xp_delta INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX idx_chop_jobs_character ON chop_jobs(character_id);
CREATE INDEX idx_inventory_character ON inventory_items(character_id);
CREATE INDEX idx_character_properties_character ON character_properties(character_id);
CREATE INDEX idx_story_records_character ON story_records(character_id);
CREATE INDEX idx_activity_logs_character ON activity_logs(character_id);
