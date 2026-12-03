import { createHash } from "node:crypto";
import { and, desc, eq, inArray, lte, ne, or, sql } from "drizzle-orm";
import { openDatabase } from "../database/index.js";
import { colonies, constructionQueue, events, opponents, universes } from "../database/schema.js";
import { constructionTime, economy, HOUR, produceStocks, type EconomySite } from "../formulas/index.js";
import { Fraction } from "../formulas/fraction.js";
import { currentRules, registry, settingsFor, type Registry } from "../game-data/index.js";
import { researchV2, researchRegistry } from "../game-data/research.js";
import { fleetV2 } from "../game-data/fleet.js";
import { CONSTRUCTION_LIMIT, GameError, integer, MAX_MS, record, type Action, type BuildingEffect, type Colony, type Job, type Offer,
  type Snapshot } from "../shared/index.js";
import { enoughConstructionPower, extraFields, funding, projectJob, quote, usedFields, type Cursor } from "./construction.js";
import { activeResearch, queuedResearch, researchAction, researchHistory, researchPlan, updateResearchWake } from "./research.js";
import { fleetAction, fleetView, resolveFleetEvent, shipyardView } from "./fleet.js";
import { advanceOpponent, createOpponents } from "./opponents.js";

type World = typeof universes.$inferSelect;
type EventRow = typeof events.$inferSelect;
type Construction = EventRow & Job;
type ColonyRow = Omit<typeof colonies.$inferSelect, "stocks"> & Pick<EconomySite, "research"> & { stocks: Fraction[] };
const schedule = sql`(SELECT universe_id, due_ms FROM event WHERE status = 'pending'
  UNION ALL SELECT universe_id, construction_wake_ms FROM colony WHERE construction_wake_ms IS NOT NULL
  UNION ALL SELECT id, research_wake_ms FROM universe WHERE research_wake_ms IS NOT NULL
  UNION ALL SELECT universe_id, next_ms FROM opponent WHERE next_ms IS NOT NULL)`;

function constructionEvent(row: EventRow): Construction {
  if (!("building" in row.payload)) throw new Error("Événement de construction invalide.");
  return {...row, payload: row.payload};
}

function trimmed(value: unknown, length: number, label: string) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > length) {
    throw new GameError(`${label} doit contenir de 1 à ${length} caractères.`);
  }
  return value.trim();
}

export class Game {
  readonly database: ReturnType<typeof openDatabase>;
  private readonly boot: number;

  constructor(path: string, private readonly clock = () => Math.floor(performance.timeOrigin + performance.now())) {
    this.boot = clock();
    this.database = openDatabase(path);
  }

  close() {
    this.database.sqlite.close();
  }

  list() {
    return this.database.db.select({id: universes.id, name: universes.name,
      seed: universes.seed, mode: universes.mode}).from(universes).orderBy(universes.id).all();
  }

  galaxy(id: number, galaxy: number, system: number) {
    const db = this.database.db;
    const world = db.select().from(universes).where(eq(universes.id, id)).get();
    if (!world) throw new GameError("Univers introuvable.");
    integer(galaxy, 1, world.settings.galaxies, "Galaxie");
    integer(system, 1, world.settings.systems, "Système");
    const occupied = db.select({id: colonies.id, name: colonies.name, position: colonies.position}).from(colonies)
      .where(and(eq(colonies.universe_id, id), eq(colonies.galaxy, galaxy), eq(colonies.system, system)))
      .orderBy(colonies.position).all();
    const rivals = db.select({name: opponents.name, faction: opponents.faction, position: opponents.position}).from(opponents)
      .where(and(eq(opponents.universe_id, id), eq(opponents.galaxy, galaxy), eq(opponents.system, system)))
      .orderBy(opponents.position).all();
    return {galaxy, system, positions: world.settings.positions, colonies: occupied, rivals};
  }

  create(value: unknown) {
    const data = record(value);
    const seed = trimmed(data.seed, 100, "La graine");
    const name = trimmed(data.name, 60, "Le nom");
    const mode = data.mode ?? "standard";
    if (mode !== "standard" && mode !== "custom") throw new GameError("Profil inconnu.");
    const settings = settingsFor(mode, data.settings === undefined ? {} : data.settings, data.preset);
    const digest = createHash("sha256").update(seed).digest();
    const galaxy = digest.readUInt16BE(0) % settings.galaxies + 1;
    const system = digest.readUInt16BE(2) % settings.systems + 1;
    const position = digest.readUInt16BE(4) % settings.positions + 1;
    const temperature = 105 - Math.floor(210 * (position - 1) / Math.max(1, settings.positions - 1)) + digest[6] % 19 - 9;
    const diameter = currentRules.homeDiameter;
    const fields = currentRules.base_fields + settings.extra_fields;
    const db = this.database.db;
    return db.transaction(() => {
      const inserted = db.insert(universes).values({name, seed, mode, settings, rule_version: currentRules.version,
        research_version: researchV2.version, fleet_version: fleetV2.version, wall_ms: this.clock()}).returning({id: universes.id}).get();
      db.insert(colonies).values({
        universe_id: inserted.id, name: "Aster", galaxy, system, position, temperature, diameter, fields,
        levels: {}, stocks: currentRules.starting_stock.map(String), percentages: {},
      }).run();
      createOpponents(db, inserted.id, seed, currentRules, settings, {galaxy, system, position});
      return inserted.id;
    }, {behavior: "immediate"});
  }

  state(id: number, action?: Action, value: unknown = {}, onSettled?: () => void): Snapshot {
    const result = this.progress(id, ({world, colonies, rules, completed}) => {
      const {wall_ms: _, research_version: version, research_levels: levels, research_wake_ms: _wake, fleet_version: _fleet, ...universe} = world;
      const db = this.database.db;
      const sites = [...colonies.values()];
      const {offers, ...plan} = researchPlan(db, world, rules, sites);
      const state = {universe, research: {version, levels, ...plan, history: researchHistory(db, id)}, fleet: fleetView(db, world),
        colonies: sites.map(colony => ({...this.colonyView(world, colony, rules),
          ...shipyardView(db, world, rules, colony), research_offers: offers(colony.id)}))};
      return {state, completed};
    }, action, value);
    if (result.completed) onSettled?.();
    return result.state;
  }

  checkpoint() {
    for (const {id} of this.list()) this.progress(id, () => undefined, undefined, {}, false);
  }

  nextWake() {
    const earliest = this.database.db.get<{at: number | bigint | null}>(sql`SELECT
      min(u.wall_ms + ((s.due_ms - u.simulated_ms) + u.rate - 1) / u.rate) AS at
      FROM ${schedule} s JOIN universe u ON u.id = s.universe_id WHERE u.paused = 0`)?.at;
    if (earliest == null) return null;
    const remaining = BigInt(earliest) - BigInt(this.clock());
    return remaining > 2_147_483_647n ? 2_147_483_647 : Math.max(5, Number(remaining));
  }

  settleDue() {
    const db = this.database.db;
    const now = this.clock();
    const due = db.all<{id: number}>(sql`SELECT DISTINCT u.id FROM ${schedule} s
      JOIN universe u ON u.id = s.universe_id WHERE u.paused = 0
      AND s.due_ms <= u.simulated_ms + max(0, ${now} - u.wall_ms) * u.rate`);
    return due.map(({id}) => Number(id))
      .filter(id => this.progress(id, result => result.completed, undefined, {}, false));
  }

  private progress<T>(id: number, project: (result: {
    world: World; colonies: Map<number, ColonyRow>; rules: Registry; completed: boolean;
  }) => T, action?: Action, value: unknown = {}, includeAll = true) {
    const db = this.database.db;
    return db.transaction(() => {
      const world = db.select().from(universes).where(eq(universes.id, id)).get();
      if (!world) throw new GameError("Univers introuvable.");
      const rules = registry(world.rule_version);
      world.settings = {...rules.settings, ...world.settings};
      const wall = Math.max(this.clock(), world.wall_ms);
      const offline = world.settings.offline ? Math.min(Math.max(0, this.boot - world.wall_ms),
        (world.settings.offline_limit_hours ?? Infinity) * HOUR) : 0;
      const online = Math.max(0, wall - Math.max(this.boot, world.wall_ms));
      let target = world.simulated_ms;
      if (!world.paused) target = Math.min(MAX_MS, target + (offline + online) * world.rate);
      const data = record(value);
      if (action === "advance" || action === "clock") {
        if (!world.settings.admin) throw new GameError("La console est désactivée pour cet univers.");
        if (action === "advance") {
          target = Math.min(MAX_MS, target + integer(data.seconds, 1, 31_536_000, "Secondes") * 1000);
        }
      }
      const eligible = and(eq(events.universe_id, id), eq(events.status, "pending"), lte(events.due_ms, target));
      const dueOpponents = and(eq(opponents.universe_id, id), lte(opponents.next_ms, target));
      const sharedEvents = and(eligible, inArray(events.kind, ["research", "fleet"]));
      const fullCatchup = includeAll || queuedResearch(db, id).length > 0
        || Boolean(db.select({id: events.id}).from(events).where(sharedEvents).get())
        || (world.settings.bot_count > 0 && Boolean(db.select({id: opponents.id}).from(opponents).where(dueOpponents).get()));
      const rows = new Map<number, ColonyRow>();
      const relevant = and(eq(colonies.universe_id, id), fullCatchup ? undefined : or(
        lte(colonies.construction_wake_ms, target),
        inArray(colonies.id, db.select({id: events.colony_id}).from(events).where(eligible))));
      const records = db.select().from(colonies).where(relevant).orderBy(colonies.id).all();
      const research = {version: world.research_version, levels: world.research_levels};
      for (const row of records) rows.set(row.id, {...row, stocks: row.stocks.map(Fraction.parse), research});
      let completed = false;
      const refreshResearch = (at: number, startReady = false) => {
        const head = queuedResearch(db, id)[0];
        if (!head || activeResearch(db, id)) {
          world.research_wake_ms = null;
          return;
        }
        const origin = rows.get(head.colony_id)!;
        this.produceColony(world, origin, rules, at);
        if (updateResearchWake(db, world, rules, origin, [...rows.values()], head, at, startReady)) {
          this.advanceColony(world, origin, rules, at, 0);
          completed = true;
        }
      };
      for (;;) {
        const event = db.select().from(events).where(eligible).orderBy(events.due_ms, events.id).get();
        let next: {colony: ColonyRow; at: number} | undefined;
        for (const colony of rows.values()) {
          const at = colony.construction_wake_ms;
          if (at !== null && at <= target && (!next || at < next.at)) next = {colony, at};
        }
        const researchAt = world.research_wake_ms ?? Infinity;
        const rival = world.settings.bot_count > 0 ? db.select().from(opponents).where(dueOpponents)
          .orderBy(opponents.next_ms, opponents.id).get() : undefined;
        if (rival?.next_ms != null && rival.next_ms <= Math.min(next?.at ?? Infinity, researchAt)
            && (!event || rival.next_ms < event.due_ms)) {
          if (advanceOpponent(db, world, rules, rival)) completed = true;
          continue;
        }
        if (next && next.at <= researchAt && (!event || next.at < event.due_ms)) {
          if (this.advanceColony(world, next.colony, rules, next.at)) completed = true;
          refreshResearch(next.at);
          continue;
        }
        if (researchAt <= target && (!event || researchAt < event.due_ms)) {
          refreshResearch(researchAt, true);
          continue;
        }
        if (!event) break;
        if (event.kind === "construction") {
          this.advanceColony(world, rows.get(event.colony_id)!, rules, event.due_ms, event.id + 1);
        } else if (event.kind === "shipyard" || event.kind === "orbitalRaid" || event.kind === "rivalReturn") {
          const colony = rows.get(event.colony_id)!;
          this.produceColony(world, colony, rules, event.due_ms);
          resolveFleetEvent(db, world, rules, rows, event);
          this.advanceColony(world, colony, rules, event.due_ms, 0);
        } else {
          for (const colony of rows.values()) this.produceColony(world, colony, rules, event.due_ms);
          if ("technology" in event.payload) {
            world.research_levels[event.payload.technology] = event.payload.level;
            db.update(events).set({status: "completed", resolved_ms: event.due_ms}).where(eq(events.id, event.id)).run();
          } else resolveFleetEvent(db, world, rules, rows, event);
          // Recalculate funding after a change to stocks or production. Starts at this time wait for due events.
          for (const colony of rows.values()) this.advanceColony(world, colony, rules, event.due_ms, 0);
        }
        refreshResearch(event.due_ms);
        completed = true;
      }
      for (const colony of rows.values()) this.produceColony(world, colony, rules, target);
      world.wall_ms = wall;
      world.simulated_ms = target;
      if (action === "clock") {
        if (typeof data.paused !== "boolean") throw new GameError("État de pause invalide.");
        world.paused = data.paused;
        world.rate = integer(data.rate, 1, 1000, "Accélération");
      }
      if (action === "build" || action === "demolish" || action === "cancel" || action === "cancelQueued" || action === "production") {
        const colony = rows.get(integer(data.colony, 1, MAX_MS, "Colonie"));
        if (!colony) throw new GameError("Colonie introuvable.");
        this.colonyAction(world, colony, rules, action, data);
        if (this.advanceColony(world, colony, rules, target)) completed = true;
      }
      if (action === "research" || action === "cancelResearch" || action === "cancelQueuedResearch") {
        const colony = rows.get(integer(data.colony, 1, MAX_MS, "Colonie"));
        if (!colony) throw new GameError("Colonie introuvable.");
        researchAction(db, world, rules, colony, [...rows.values()], action, data);
        if (this.advanceColony(world, colony, rules, target)) completed = true;
      }
      if (action === "buildShips" || action === "cancelShips" || action === "launchFleet" || action === "recallFleet") {
        const colony = rows.get(integer(data.colony, 1, MAX_MS, "Colonie"));
        if (!colony) throw new GameError("Colonie introuvable.");
        fleetAction(db, world, rules, colony, rows, action, data);
        if (this.advanceColony(world, colony, rules, target)) completed = true;
      }
      if (action) refreshResearch(target, true);
      const {wall_ms, simulated_ms, paused, rate, research_levels, research_wake_ms} = world;
      db.update(universes).set({wall_ms, simulated_ms, paused, rate, research_levels, research_wake_ms}).where(eq(universes.id, id)).run();
      for (const colony of rows.values()) {
        db.update(colonies).set({levels: colony.levels, stocks: colony.stocks.map(String),
          percentages: colony.percentages, last_ms: colony.last_ms, ships: colony.ships,
          construction_wake_ms: colony.construction_wake_ms}).where(eq(colonies.id, colony.id)).run();
      }
      return {value: project({world, colonies: rows, rules, completed})};
    }, {behavior: "immediate"}).value;
  }

  private produceColony(world: World, colony: ColonyRow, rules: Registry, until: number) {
    const elapsed = until - colony.last_ms;
    if (elapsed <= 0) return;
    colony.stocks = produceStocks(rules, world.settings, colony, colony.levels, colony.percentages, colony.stocks, elapsed);
    colony.last_ms = until;
  }

  private advanceColony(world: World, colony: ColonyRow, rules: Registry, target: number, beforeEvent = Infinity) {
    const db = this.database.db;
    let active = this.pending(colony.id);
    let changed = false;
    colony.construction_wake_ms = null;
    for (;;) {
      if (active) {
        if (active.due_ms > target || (active.due_ms === target && active.id >= beforeEvent)) break;
        this.produceColony(world, colony, rules, active.due_ms);
        if (active.payload.level > 0) colony.levels[active.payload.building] = active.payload.level;
        else delete colony.levels[active.payload.building];
        db.update(events).set({status: "completed", resolved_ms: active.due_ms}).where(eq(events.id, active.id)).run();
        changed = true;
        active = undefined;
      }
      const head = this.queued(colony.id)[0];
      if (!head) break;
      const building = rules.buildings.find(entry => entry.id === head.building)!;
      const cursor = {time: colony.last_ms, levels: colony.levels, stocks: colony.stocks};
      const {cost, level, duration, power, reason} = quote(rules, world.settings, colony, cursor, building, head.operation);
      if (reason) break;
      const wait = funding(rules, world.settings, colony, cursor, cost);
      if (wait === null || BigInt(colony.last_ms) + wait + duration > BigInt(MAX_MS)) break;
      const start = colony.last_ms + Number(wait);
      if (start > target || (start === target && beforeEvent !== Infinity)) {
        colony.construction_wake_ms = start;
        break;
      }
      this.produceColony(world, colony, rules, start);
      if (!enoughConstructionPower(rules, world.settings, colony, {...cursor, stocks: colony.stocks}, power)) break;
      colony.stocks = colony.stocks.map((stock, index) => stock.subtract(new Fraction(cost[index])));
      active = constructionEvent(db.insert(events).values({
        universe_id: world.id, colony_id: colony.id, due_ms: start + Number(duration),
        kind: "construction", payload: {building: building.id, level, cost: cost.map(String), operation: head.operation},
      }).returning().get());
      db.delete(constructionQueue).where(eq(constructionQueue.id, head.id)).run();
      changed = true;
    }
    this.produceColony(world, colony, rules, target);
    return changed;
  }

  private pending(id: number) {
    const active = this.database.db.select().from(events).where(and(eq(events.colony_id, id),
      eq(events.status, "pending"), eq(events.kind, "construction"))).get();
    return active && constructionEvent(active);
  }

  private queued(id: number) {
    return this.database.db.select().from(constructionQueue).where(eq(constructionQueue.colony_id, id))
      .orderBy(constructionQueue.id).all();
  }

  private plan(world: World, colony: ColonyRow, rules: Registry, active?: Construction) {
    const cursor: Cursor = {time: world.simulated_ms, levels: {...colony.levels}, stocks: colony.stocks};
    if (active) {
      cursor.stocks = produceStocks(rules, world.settings, colony, cursor.levels, colony.percentages,
        cursor.stocks, active.due_ms - world.simulated_ms);
      cursor.time = active.due_ms;
      cursor.levels[active.payload.building] = active.payload.level;
    }
    const queued = this.queued(colony.id).map(({id, building, operation}) => ({
      id, building, operation,
      ...projectJob(rules, world.settings, colony, cursor, rules.buildings.find(entry => entry.id === building)!, operation),
    }));
    return {cursor, queued};
  }

  private colonyAction(world: World, colony: ColonyRow, rules: Registry,
    action: "build" | "demolish" | "cancel" | "cancelQueued" | "production",
    data: Record<string, unknown>) {
    const pending = this.pending(colony.id);
    const db = this.database.db;
    if (action === "cancelQueued") {
      const id = integer(data.event, 1, MAX_MS, "Chantier");
      const result = db.delete(constructionQueue).where(and(eq(constructionQueue.id, id),
        eq(constructionQueue.colony_id, colony.id))).run();
      if (!result.changes) throw new GameError("Ce chantier n’est plus en attente.");
      return;
    }
    if (action === "cancel") {
      if (!pending || pending.id !== integer(data.event, 1, MAX_MS, "Chantier")) {
        throw new GameError("Ce chantier n’est plus disponible.");
      }
      colony.stocks = colony.stocks.map((stock, index) => stock.add(Fraction.parse(pending.payload.cost[index])));
      db.update(events).set({status: "cancelled", resolved_ms: world.simulated_ms}).where(eq(events.id, pending.id)).run();
      return;
    }
    const building = rules.buildings.find(entry => entry.id === data.building);
    if (!building) throw new GameError("Bâtiment inconnu.");
    if (action === "production") {
      if ((!building.power && !building.output.some(Boolean)) || !colony.levels[building.id]) {
        throw new GameError("Ce bâtiment ne peut pas moduler sa production.");
      }
      colony.percentages[building.id] = integer(data.percent, 0, 100, "Rendement");
      return;
    }
    const {cursor, queued} = this.plan(world, colony, rules, pending);
    if (queued.length + Number(Boolean(pending)) >= CONSTRUCTION_LIMIT) throw new GameError("La file est pleine.");
    if (action === "build" && building.legacy) throw new GameError("Ce dépôt a été remplacé par trois bâtiments spécialisés.");
    const offer = quote(rules, world.settings, colony, cursor, building, action);
    if (data.level !== offer.level) throw new GameError("Le niveau a changé. Actualisez la fiche.");
    if (offer.reason) throw new GameError(offer.reason);
    db.insert(constructionQueue).values({colony_id: colony.id, building: building.id, operation: action}).run();
  }

  private colonyView(world: World, colony: ColonyRow, rules: Registry): Omit<Colony, "research_offers" | "ship_offers" | "ship_orders"> {
    const pending = this.pending(colony.id);
    const {cursor, queued} = this.plan(world, colony, rules, pending);
    const history = this.database.db.select().from(events)
      .where(and(eq(events.colony_id, colony.id), ne(events.status, "pending"), eq(events.kind, "construction")))
      .orderBy(desc(events.resolved_ms), desc(events.id)).limit(10).all().map(constructionEvent);
    const {hourly, capacity, generated, demand, efficiency} = economy(
      rules, world.settings, colony, colony.levels, colony.percentages, colony.stocks[2].numerator > 0n);
    const resource_details = hourly.map((rate, index) => {
      const missing = new Fraction(capacity[index]).subtract(colony.stocks[index]);
      const fill = missing.numerator <= 0n ? 0n : rate.numerator <= 0n ? null :
        missing.multiply(new Fraction(HOUR)).divide(rate).ceil();
      return {per_hour: String(rate), per_minute: String(rate.divide(new Fraction(60))),
        full_in_ms: fill !== null && fill <= BigInt(MAX_MS) ? Number(fill) : null};
    });
    const baseline = economy(rules, world.settings, colony, cursor.levels, colony.percentages);
    const full = queued.length + Number(Boolean(pending)) >= CONSTRUCTION_LIMIT;
    const {technologies} = researchRegistry(world.research_version);
    const buildings: Offer[] = rules.buildings.map(entry => {
      const offer = quote(rules, world.settings, colony, cursor, entry);
      const forecast = projectJob(rules, world.settings, colony, {...cursor}, entry, "build");
      const removal = cursor.levels[entry.id] > 0
        ? quote(rules, world.settings, colony, cursor, entry, "demolish") : null;
      const levels = {...cursor.levels, [entry.id]: offer.level};
      const after = economy(rules, world.settings, colony, levels, colony.percentages);
      const effects: BuildingEffect[] = [];
      const addEffect = (kind: BuildingEffect["kind"], resource: BuildingEffect["resource"], amount: bigint) => {
        if (amount > 0n) effects.push({kind, resource, amount: String(amount)});
      };
      rules.resources.forEach((resource, index) => {
        addEffect("production", resource, after.nominal[index].floor() - baseline.nominal[index].floor());
        addEffect("storage", resource, after.capacity[index] - baseline.capacity[index]);
      });
      addEffect("power", "energy", after.generated.floor() - baseline.generated.floor());
      addEffect("consumption", "volatiles", after.nominalFuel.floor() - baseline.nominalFuel.floor());
      const gap = after.demand.subtract(after.generated);
      const oldGap = baseline.demand.subtract(baseline.generated);
      const reason = full ? "La file est pleine." : entry.legacy ? "Dépôt polyvalent hérité." : offer.reason;
      return {...entry, next_level: offer.level, cost: offer.cost.map(String),
        research_requirements: Object.entries(entry.researchRequires ?? {}).map(([id, level]) =>
          ({name: technologies.find(item => item.id === id)!.name, level})),
        power_required: String(offer.power),
        extra_fields: entry.id === "terrain_expander" && offer.level <= entry.maxLevel
          ? extraFields(offer.level) - extraFields(offer.level - 1) : 0,
        duration_ms: offer.duration > BigInt(MAX_MS) ? null : Number(offer.duration), reason,
        funding_warning: !reason && forecast.warning !== null,
        demolition: removal && {level: removal.level, cost: removal.cost.map(String),
          duration_ms: removal.duration > BigInt(MAX_MS) ? null : Number(removal.duration),
          reason: full ? "La file est pleine." : removal.reason},
        hourly_after: after.hourly.map(value => String(value.floor())),
        effects, energy_deficit: gap.numerator > 0n && oldGap.lessThan(gap) ? String(gap) : null,
        can_set_output: Boolean(entry.power || entry.output.some(Boolean))};
    });
    const {universe_id: _, last_ms: _clock, construction_wake_ms: _wake, research: _research, ...details} = colony;
    let construction: Colony["construction"] = null;
    if (pending) {
      const {building, operation, level} = pending.payload;
      const entry = rules.buildings.find(item => item.id === building)!;
      const pricedLevel = level + Number(operation === "demolish");
      const duration = constructionTime(rules, entry, pricedLevel, colony.levels.fabricator ?? 0, world.settings, colony.levels.microfactory);
      construction = {...pending, start_ms: pending.due_ms - Number(duration)};
    }
    const costs = [pending?.payload.cost, ...queued.map(job => job.cost)];
    const construction_total = rules.resources.map((_, index) =>
      String(costs.reduce((sum, cost) => sum + BigInt(cost?.[index] ?? "0"), 0n)));
    return {...details, fields: colony.fields + extraFields(colony.levels.terrain_expander ?? 0),
      used_fields: usedFields(rules, colony.levels), hourly: hourly.map(value => String(value.floor())), capacity: capacity.map(String),
      stocks: colony.stocks.map(value => String(value.floor())), buildings, construction, history,
      queued, construction_total, resource_details,
      power: {generated: String(generated), demand: String(demand), efficiency: Number(efficiency.multiply(new Fraction(100)).floor())}};
  }
}
