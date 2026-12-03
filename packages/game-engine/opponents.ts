import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { Database } from "../database/index.js";
import { colonies, events, opponents, type universes } from "../database/schema.js";
import { fabricationTime, produceStocks } from "../formulas/index.js";
import { Fraction } from "../formulas/fraction.js";
import { flightMetrics } from "../game-data/fleet.js";
import type { Registry } from "../game-data/index.js";
import { opponentV1 } from "../game-data/opponents.js";
import { researchRegistry } from "../game-data/research.js";
import { MAX_MS, type Coordinates, type OrbitalRaid, type SpyReport } from "../shared/index.js";
import { quote } from "./construction.js";
import { studyQuote } from "./research.js";

type World = typeof universes.$inferSelect;
type Opponent = typeof opponents.$inferSelect;
type Site = Omit<Opponent, "stocks"> & {stocks: Fraction[]; percentages: Record<string, number>;
  fields: number; research: {version: number; levels: Record<string, number>}};

function siteFor(row: Opponent, world: World, rules: Registry): Site {
  return {...row, stocks: row.stocks.map(Fraction.parse), percentages: {}, fields: rules.base_fields + world.settings.extra_fields,
    research: {version: world.research_version, levels: row.research_levels}};
}

function produce(site: Site, world: World, rules: Registry, at: number) {
  if (at <= site.last_ms) return;
  site.stocks = produceStocks(rules, world.settings, site, site.levels, site.percentages, site.stocks, at - site.last_ms);
  site.last_ms = at;
}

export function createOpponents(db: Database, universe: number, seed: string, rules: Registry, settings: World["settings"],
  home: Coordinates) {
  const count = settings.galaxies * settings.systems;
  const center = (home.galaxy - 1) * settings.systems + home.system - 1;
  const occupied = new Set([center * settings.positions + home.position - 1]);
  const capacity = count * settings.positions;
  const {factions, profiles} = opponentV1;
  for (let index = 0; index < settings.bot_count; index++) {
    const sample = createHash("sha256").update(`${seed}/opponent/1/${index}`).digest();
    const step = index % count;
    const offset = step % 2 ? Math.ceil(step / 2) : -step / 2;
    const sector = (center + offset + count) % count;
    let slot = sector * settings.positions + sample[0] % settings.positions;
    while (occupied.has(slot)) slot = (slot + 1) % capacity;
    occupied.add(slot);
    const systemIndex = Math.floor(slot / settings.positions);
    const galaxy = Math.floor(systemIndex / settings.systems) + 1;
    const system = systemIndex % settings.systems + 1;
    const position = slot % settings.positions + 1;
    const temperature = 105 - Math.floor(210 * (position - 1) / Math.max(1, settings.positions - 1)) + sample[1] % 19 - 9;
    const faction = factions[sample[2] % factions.length];
    db.insert(opponents).values({universe_id: universe, galaxy, system, position, temperature,
      faction: faction.name, name: `${faction.outpost} ${index + 1}`, stocks: rules.starting_stock.map(String),
      attack_ms: settings.bot_attacks ? profiles[settings.bot_difficulty].raidInterval + index * 60_000 : null,
      next_ms: 1000 + index * 250}).run();
  }
}

export function opponentAt(db: Database, universe: number, target: Coordinates) {
  return db.select().from(opponents).where(and(eq(opponents.universe_id, universe), eq(opponents.galaxy, target.galaxy),
    eq(opponents.system, target.system), eq(opponents.position, target.position))).get();
}

export function opponentIntel(db: Database, world: World, rules: Registry, row: Opponent, at: number): SpyReport {
  const site = siteFor(row, world, rules);
  produce(site, world, rules, at);
  const [alloy, silica, volatiles] = site.stocks.map(value => String(value.floor() / 10n * 10n));
  return {target: {position: row.position, name: row.name, faction: row.faction}, stocks: [alloy, silica, volatiles],
    ...(world.research_levels.survey > 0 ? {installations: row.levels} : {})};
}

function orderRaid(db: Database, world: World, site: Site, at: number) {
  const profile = opponentV1.profiles[world.settings.bot_difficulty];
  if (!site.cutters || db.get(sql`SELECT id FROM event WHERE universe_id = ${world.id}
    AND kind IN ('orbitalRaid', 'rivalReturn') AND status = 'pending' AND json_extract(payload, '$.opponent') = ${site.id}`)) {
    return false;
  }
  const {cutter} = opponentV1;
  const count = Math.min(site.cutters, profile.force);
  const settings = {...world.settings, fleet_peaceful_speed: world.settings.fleet_war_speed};
  const targets = db.select({id: colonies.id, galaxy: colonies.galaxy, system: colonies.system, position: colonies.position})
    .from(colonies).where(eq(colonies.universe_id, world.id)).all();
  const launches = targets.map(colony => ({colony, route: flightMetrics(site, colony, [cutter], {[cutter.id]: count},
    site.research_levels, settings)!})).sort((a, b) => a.route.distance - b.route.distance || a.colony.id - b.colony.id);
  const nearest = launches[0];
  if (!nearest) return false;
  const {colony, route} = nearest;
  const fuel = new Fraction(route.fuel * 2n);
  if (site.stocks[2].lessThan(fuel) || route.leg * 2n > BigInt(MAX_MS - at)) return false;
  site.stocks[2] = site.stocks[2].subtract(fuel);
  site.cutters -= count;
  const leg = Number(route.leg);
  const source = {galaxy: site.galaxy, system: site.system, position: site.position};
  const payload: OrbitalRaid = {opponent: site.id, source, faction: site.faction, cutters: count,
    leg_ms: leg, destroyed_satellites: null};
  db.insert(events).values({universe_id: world.id, colony_id: colony.id, due_ms: at + leg, kind: "orbitalRaid", payload}).run();
  return true;
}

export function advanceOpponent(db: Database, world: World, rules: Registry, row: Opponent) {
  const at = row.next_ms!;
  const site = siteFor(row, world, rules);
  const profile = opponentV1.profiles[world.settings.bot_difficulty];
  produce(site, world, rules, at);
  if (site.project && site.project.due_ms <= at) {
    const {item, level, kind} = site.project;
    if (kind === "building") site.levels[item] = level;
    else if (kind === "research") site.research_levels[item] = level;
    else site.cutters += 1;
    site.project = null;
  }
  let launched = false;
  if (site.attack_ms !== null && site.attack_ms <= at) {
    launched = orderRaid(db, world, site, at);
    const nextAttack = at + (launched ? profile.raidInterval : profile.idle);
    site.attack_ms = nextAttack <= MAX_MS ? nextAttack : null;
  }
  const yard = site.levels.shipyard ?? 0;
  const {cutter} = opponentV1;
  const buildCutter = world.settings.bot_attacks && yard >= cutter.yard && site.cutters < profile.force;
  const researchId = ["combustion", "automation"].find(id => !site.research_levels[id] && site.levels.institute);
  const goal = opponentV1.development.find(([id, level]) => (site.levels[id] ?? 0) < level);
  if (!site.project) {
    if (buildCutter) {
      const cost = cutter.baseCosts.map(value => new Fraction(value));
      const duration = fabricationTime(rules, world.settings, cutter.seconds, yard);
      if (duration <= BigInt(MAX_MS - at) && cost.every((price, index) => !site.stocks[index].lessThan(price))) {
        site.stocks = site.stocks.map((stock, index) => stock.subtract(cost[index]));
        site.project = {kind: "cutter", item: cutter.id, level: 1, due_ms: at + Number(duration)};
      }
    }
    if (!site.project && researchId) {
      const tech = researchRegistry(world.research_version).technologies.find(item => item.id === researchId)!;
      const {offer, start, due} = studyQuote({...world, research_levels: site.research_levels}, rules, site, [], tech, at);
      if (start === at && due !== null) {
        site.stocks = site.stocks.map((stock, index) => stock.subtract(Fraction.parse(offer.cost[index])));
        site.project = {kind: "research", item: researchId, level: offer.level, due_ms: due};
      }
    }
    if (!site.project && goal) {
      const building = rules.buildings.find(item => item.id === goal[0])!;
      const offer = quote(rules, world.settings, site, {time: at, levels: site.levels, stocks: site.stocks}, building);
      if (!offer.reason && offer.cost.every((price, index) => !site.stocks[index].lessThan(new Fraction(price)))) {
        site.stocks = site.stocks.map((stock, index) => stock.subtract(new Fraction(offer.cost[index])));
        site.project = {kind: "building", item: building.id, level: offer.level, due_ms: at + Number(offer.duration)};
      }
    }
  }
  const projectAt = site.project?.due_ms ?? (buildCutter || researchId || goal ? at + profile.idle : Infinity);
  const next = Math.min(projectAt, site.attack_ms ?? Infinity);
  db.update(opponents).set({stocks: site.stocks.map(String), levels: site.levels, research_levels: site.research_levels,
    cutters: site.cutters, last_ms: site.last_ms, project: site.project,
    next_ms: next <= MAX_MS ? next : null, attack_ms: site.attack_ms}).where(eq(opponents.id, site.id)).run();
  return launched;
}
