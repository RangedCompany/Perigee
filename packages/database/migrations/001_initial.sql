CREATE TABLE universe (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    seed TEXT NOT NULL,
    rule_version INTEGER NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('standard', 'custom')),
    settings TEXT NOT NULL,
    simulated_ms INTEGER NOT NULL DEFAULT 0,
    wall_ms INTEGER NOT NULL,
    rate INTEGER NOT NULL DEFAULT 1,
    paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0, 1))
);

CREATE TABLE colony (
    id INTEGER PRIMARY KEY,
    universe_id INTEGER NOT NULL REFERENCES universe(id),
    name TEXT NOT NULL,
    galaxy INTEGER NOT NULL,
    system INTEGER NOT NULL,
    position INTEGER NOT NULL,
    temperature INTEGER NOT NULL,
    diameter INTEGER NOT NULL,
    fields INTEGER NOT NULL,
    levels TEXT NOT NULL,
    stocks TEXT NOT NULL,
    percentages TEXT NOT NULL,
    UNIQUE (universe_id, galaxy, system, position)
);

CREATE TABLE event (
    id INTEGER PRIMARY KEY,
    universe_id INTEGER NOT NULL REFERENCES universe(id),
    colony_id INTEGER NOT NULL REFERENCES colony(id),
    due_ms INTEGER NOT NULL,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    resolved_ms INTEGER
);

CREATE INDEX event_schedule ON event (universe_id, due_ms, id) WHERE status = 'pending';
CREATE UNIQUE INDEX one_construction_per_colony ON event (colony_id)
    WHERE status = 'pending' AND kind = 'construction';
