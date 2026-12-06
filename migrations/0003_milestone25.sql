ALTER TABLE characters ADD COLUMN last_arrested_at INTEGER;
ALTER TABLE characters ADD COLUMN arrest_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX idx_chop_jobs_status_character ON chop_jobs(status, character_id);
CREATE INDEX idx_activity_category_character ON activity_logs(category, character_id);
