ALTER TABLE universe ADD COLUMN fleet_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE colony ADD COLUMN ships TEXT NOT NULL DEFAULT '{}';
ALTER TABLE event ADD COLUMN command_id TEXT;
CREATE UNIQUE INDEX unique_event_command ON event (universe_id, command_id) WHERE command_id IS NOT NULL;
CREATE INDEX pending_ship_orders ON event (colony_id, due_ms, id)
    WHERE status = 'pending' AND kind = 'shipyard';
