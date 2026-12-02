ALTER TABLE colony ADD COLUMN last_ms INTEGER NOT NULL DEFAULT 0;
UPDATE colony SET last_ms = (SELECT simulated_ms FROM universe WHERE universe.id = colony.universe_id);
CREATE INDEX colony_world ON colony (universe_id, id);
