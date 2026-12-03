ALTER TABLE universe ADD COLUMN research_wake_ms INTEGER;
CREATE TABLE research_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    universe_id INTEGER NOT NULL REFERENCES universe(id),
    colony_id INTEGER NOT NULL REFERENCES colony(id),
    technology TEXT NOT NULL
);
CREATE INDEX research_queue_order ON research_queue (universe_id, id);
