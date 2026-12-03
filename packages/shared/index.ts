export const MAX_MS = Number.MAX_SAFE_INTEGER;
export const ACTIONS = ["build", "demolish", "cancel", "cancelQueued", "production", "research", "cancelResearch", "cancelQueuedResearch",
  "buildShips", "cancelShips", "launchFleet", "recallFleet", "clock", "advance"] as const;
export const CONSTRUCTION_LIMIT = 10;
export const RESEARCH_LIMIT = 10;
export type ConstructionOperation = "build" | "demolish";
export type Action = typeof ACTIONS[number];
export type Mode = "standard" | "custom";
export type Triple<T> = [T, T, T];
export type Overrides = Record<string, Partial<Record<"cost" | "speed" | "output", string>>>;
export const factorKeys = [
  "global_speed", "economy_speed", "construction_speed", "production_alloy",
  "production_silica", "production_volatiles", "power_output", "power_demand",
  "building_cost", "storage",
  "research_speed", "fleet_peaceful_speed", "fleet_war_speed", "fleet_holding_speed", "fleet_fuel",
] as const;
export type FactorKey = typeof factorKeys[number];
export const botDifficulties = {easy: "Facile", normal: "Normale", hard: "Difficile"} as const;
export type BotDifficulty = keyof typeof botDifficulties;
export const BOT_LIMIT = 32;
export type Settings = Record<FactorKey, string> & {
  galaxies: number; systems: number; positions: number; extra_fields: number;
  offline: boolean; offline_limit_hours: number | null; admin: boolean; overrides: Overrides;
  bot_count: number; bot_difficulty: BotDifficulty; bot_attacks: boolean;
};
export type LevelCost = {
  costFormula: "exponential" | "level_scaled_exponential";
  costMultiplier: string | readonly string[];
  maxLevel: number;
};
export type CostDefinition = {
  baseCosts: readonly (number | bigint)[];
  roundingMode: "floor" | "ceil";
} & (LevelCost | {costFormula: "fixed"});

export type Building = CostDefinition & LevelCost & {
  id: string;
  name: string;
  english_name: string;
  role: string;
  description: string;
  kind: "production" | "energy" | "storage" | "facility";
  baseCosts: Triple<number>;
  seconds: number;
  output: Triple<number>;
  demand: number;
  power: number;
  volatileFuel?: boolean;
  capacity: Triple<number>;
  storageResource?: 0 | 1 | 2;
  requires: Record<string, number>;
  researchRequires?: Record<string, number>;
  basePowerRequired?: number;
  orbital?: boolean;
  legacy?: boolean;
};
export interface BuildingEffect {
  kind: "production" | "storage" | "power" | "consumption";
  resource: "alloy" | "silica" | "volatiles" | "energy";
  amount: string;
}
export type Offer = Pick<Building, "id" | "name" | "role" | "description" | "kind" | "requires" | "legacy"> & {
  next_level: number; cost: string[]; duration_ms: number | null;
  research_requirements: {name: string; level: number}[]; power_required: string;
  extra_fields: number;
  reason: string | null; hourly_after: string[]; can_set_output: boolean;
  effects: BuildingEffect[]; energy_deficit: string | null;
  funding_warning: boolean;
  demolition: {level: number; cost: string[]; duration_ms: number | null; reason: string | null} | null;
};
export interface WorldSummary { id: number; name: string; seed: string; mode: Mode }
export interface World extends WorldSummary {
  rule_version: number; settings: Settings; simulated_ms: number; paused: boolean; rate: number;
}
export interface Job {
  id: number; due_ms: number; payload: {building: string; level: number; cost: string[]; operation?: ConstructionOperation};
  status: "pending" | "completed" | "cancelled"; resolved_ms: number | null;
}
export type Technology = LevelCost & {
  id: string; name: string; group: "industry" | "navigation" | "logistics" | "defense";
  instituteLevel: number; requires: Record<string, number>;
  baseCosts: Triple<number>; basePower: number; roundingMode: "floor"; costMultiplier: string;
  role: string; description: string; outlook?: string;
};
export type ResearchOffer = Pick<Technology, "id" | "name" | "role" | "group" | "description" | "outlook" |
  "requires" | "instituteLevel" | "costMultiplier" | "maxLevel"> & {
  level: number; cost: string[]; power: string; duration_ms: number | null;
  lab_level: number; reason: string | null; funding_warning: string | null;
};
export type ResearchJob = {
  id: number; colony_id: number; due_ms: number; start_ms: number; technology: string;
  level: number; cost: string[]; status: Job["status"]; resolved_ms: number | null;
};
export type ResearchPayload = Pick<ResearchJob, "technology" | "level" | "start_ms" | "cost">;
export type QueuedResearch = Omit<ResearchPayload, "start_ms"> & {
  id: number; colony_id: number; start_ms: number | null; due_ms: number | null; warning: string | null;
};
export type Coordinates = {galaxy: number; system: number; position: number};
export type Ship = {
  id: string; name: string; role: string; description: string; baseCosts: Triple<number>;
  yard: number; requires: Record<string, number>; seconds: number;
} & ({kind: "mobile"; propulsion: "combustion" | "impulse"; speed: number; fuel: number; cargo: number}
  | {kind: "orbital"});
export type ShipOffer = Ship & {cost: string[]; unit_ms: number | null; reason: string | null; unit_power: string | null};
export type ShipBatch = {
  ship: string; quantity: number; cost: string[]; start_ms: number; duration_ms: number;
};
export type ShipOrder = ShipBatch & Pick<Job, "id" | "due_ms">;
export type FleetMission = "survey" | "spy" | "transport" | "deploy" | "settle";
export type RivalColony = {position: number; name: string; faction: string};
export type SpyReport = {target: RivalColony; stocks: Triple<string>; installations?: Record<string, number>};
export type FleetFlight = {
  mission: FleetMission; destination: Coordinates; ships: Record<string, number>; cargo: string[]; fuel: string;
  start_ms: number; leg_ms: number; phase: "outbound" | "returning"; result: string | null;
  intel?: SpyReport;
};
export type FleetMovement = FleetFlight & Pick<Job, "id" | "due_ms" | "status" | "resolved_ms"> & {colony_id: number};
export type OrbitalRaid = {opponent: number; source: Coordinates; faction: string; cutters: number;
  leg_ms: number; destroyed_satellites: string | null};
export type OrbitalRaidView = OrbitalRaid & Pick<Job, "id" | "due_ms"> & {colony_id: number};
export type OpponentProject = {kind: "building" | "research" | "cutter"; item: string; level: number; due_ms: number};
export interface QueuedJob {
  id: number; building: string; level: number; cost: string[]; operation: ConstructionOperation;
  start_ms: number | null; due_ms: number | null; warning: string | null;
}
export interface GalaxySystem {
  galaxy: number; system: number; positions: number;
  colonies: {id: number; name: string; position: number}[];
  rivals: RivalColony[];
}
export interface Colony {
  id: number; name: string; galaxy: number; system: number; position: number; temperature: number;
  diameter: number; fields: number; used_fields: number; levels: Record<string, number>; percentages: Record<string, number>;
  stocks: string[]; hourly: string[]; capacity: string[];
  resource_details: {per_hour: string; per_minute: string; full_in_ms: number | null}[];
  power: {generated: string; demand: string; efficiency: number};
  buildings: Offer[]; construction: (Job & {start_ms: number}) | null;
  queued: QueuedJob[]; construction_total: string[]; history: Job[];
  research_offers: ResearchOffer[];
  ship_offers: ShipOffer[]; ship_orders: ShipOrder[]; ships: Record<string, string>;
}
export interface Snapshot {
  universe: World; colonies: Colony[];
  research: {version: number; levels: Record<string, number>; planned_levels: Record<string, number>;
    active: ResearchJob | null; queued: QueuedResearch[]; total: string[]; history: ResearchJob[]};
  fleet: {version: number; limit: number; active: FleetMovement[]; history: FleetMovement[];
    raids: OrbitalRaidView[]; raid_history: OrbitalRaidView[]};
}
export interface Asset {
  id: string; name: string; file: string; optimized: string; thumbnail: string;
  width: number; height: number; transparent: boolean;
  status: "Missing" | "Placeholder" | "Requested" | "Generated" | "Integrated" | "Validated";
}

export class GameError extends Error {}

export function integer(value: unknown, min: number, max: number, label: string) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new GameError(`${label} doit être compris entre ${min} et ${max}.`);
  }
  return value;
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new GameError("Un objet JSON est attendu.");
  return value as Record<string, unknown>;
}
