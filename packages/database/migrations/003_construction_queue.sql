CREATE TABLE construction_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    colony_id INTEGER NOT NULL REFERENCES colony(id),
    building TEXT NOT NULL
);
CREATE INDEX construction_queue_order ON construction_queue (colony_id, id);
ALTER TABLE colony ADD COLUMN construction_wake_ms INTEGER;
CREATE INDEX construction_wake ON colony (universe_id, construction_wake_ms) WHERE construction_wake_ms IS NOT NULL;
