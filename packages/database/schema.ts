import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { ConstructionOperation, FleetFlight, Job, Mode, OpponentProject, OrbitalRaid, ResearchPayload, Settings, ShipBatch } from "../shared/index.js";

export const universes = sqliteTable("universe", {
  id: integer().primaryKey(),
  name: text().notNull(),
  seed: text().notNull(),
  mode: text().$type<Mode>().notNull(),
  rule_version: integer().notNull(),
  settings: text({mode: "json"}).$type<Settings>().notNull(),
  simulated_ms: integer().notNull().default(0),
  wall_ms: integer().notNull(),
  rate: integer().notNull().default(1),
  paused: integer({mode: "boolean"}).notNull().default(false),
  research_version: integer().notNull().default(1),
  research_wake_ms: integer(),
  research_levels: text({mode: "json"}).$type<Record<string, number>>().notNull().default({}),
  fleet_version: integer().notNull().default(1),
});

export const colonies = sqliteTable("colony", {
  id: integer().primaryKey(),
  universe_id: integer().notNull().references(() => universes.id),
  name: text().notNull(),
  galaxy: integer().notNull(),
  system: integer().notNull(),
  position: integer().notNull(),
  temperature: integer().notNull(),
  diameter: integer().notNull(),
  fields: integer().notNull(),
  last_ms: integer().notNull().default(0),
  construction_wake_ms: integer(),
  levels: text({mode: "json"}).$type<Record<string, number>>().notNull(),
  stocks: text({mode: "json"}).$type<string[]>().notNull(),
  percentages: text({mode: "json"}).$type<Record<string, number>>().notNull(),
  ships: text({mode: "json"}).$type<Record<string, string>>().notNull().default({}),
});

export const constructionQueue = sqliteTable("construction_queue", {
  id: integer().primaryKey({autoIncrement: true}),
  colony_id: integer().notNull().references(() => colonies.id),
  building: text().notNull(),
  operation: text().$type<ConstructionOperation>().notNull().default("build"),
});

export const researchQueue = sqliteTable("research_queue", {
  id: integer().primaryKey({autoIncrement: true}),
  universe_id: integer().notNull().references(() => universes.id),
  colony_id: integer().notNull().references(() => colonies.id),
  technology: text().notNull(),
});

export const opponents = sqliteTable("opponent", {
  id: integer().primaryKey(), universe_id: integer().notNull().references(() => universes.id),
  name: text().notNull(), faction: text().notNull(),
  galaxy: integer().notNull(), system: integer().notNull(), position: integer().notNull(), temperature: integer().notNull(),
  last_ms: integer().notNull().default(0), next_ms: integer(), attack_ms: integer(),
  levels: text({mode: "json"}).$type<Record<string, number>>().notNull().default({}),
  research_levels: text({mode: "json"}).$type<Record<string, number>>().notNull().default({}),
  stocks: text({mode: "json"}).$type<string[]>().notNull(),
  cutters: integer().notNull().default(0),
  project: text({mode: "json"}).$type<OpponentProject>(),
});

export const events = sqliteTable("event", {
  id: integer().primaryKey(),
  universe_id: integer().notNull().references(() => universes.id),
  colony_id: integer().notNull().references(() => colonies.id),
  due_ms: integer().notNull(),
  kind: text().notNull(),
  payload: text({mode: "json"}).$type<Job["payload"] | ResearchPayload | ShipBatch | FleetFlight | OrbitalRaid>().notNull(),
  command_id: text(),
  status: text().$type<Job["status"]>().notNull().default("pending"),
  resolved_ms: integer(),
});
