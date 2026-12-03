CREATE TABLE opponent (
    id INTEGER PRIMARY KEY,
    universe_id INTEGER NOT NULL REFERENCES universe(id),
    name TEXT NOT NULL,
    faction TEXT NOT NULL,
    galaxy INTEGER NOT NULL,
    system INTEGER NOT NULL,
    position INTEGER NOT NULL,
    temperature INTEGER NOT NULL,
    last_ms INTEGER NOT NULL DEFAULT 0,
    next_ms INTEGER,
    attack_ms INTEGER,
    levels TEXT NOT NULL DEFAULT '{}',
    research_levels TEXT NOT NULL DEFAULT '{}',
    stocks TEXT NOT NULL,
    cutters INTEGER NOT NULL DEFAULT 0,
    project TEXT,
    UNIQUE (universe_id, galaxy, system, position)
);
CREATE INDEX opponent_schedule ON opponent (universe_id, next_ms, id) WHERE next_ms IS NOT NULL;
