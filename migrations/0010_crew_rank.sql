-- Crew training: every OG starts at rank 1 and can be trained up to rank 3.
ALTER TABLE character_ogs ADD COLUMN og_rank INTEGER NOT NULL DEFAULT 1;
