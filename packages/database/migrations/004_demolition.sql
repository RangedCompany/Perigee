ALTER TABLE construction_queue ADD COLUMN operation TEXT NOT NULL DEFAULT 'build'
    CHECK (operation IN ('build', 'demolish'));
