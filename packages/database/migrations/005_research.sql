ALTER TABLE universe ADD COLUMN research_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE universe ADD COLUMN research_levels TEXT NOT NULL DEFAULT '{}';
CREATE UNIQUE INDEX one_research_per_universe ON event (universe_id)
    WHERE status = 'pending' AND kind = 'research';
