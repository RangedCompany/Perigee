import { createHash } from "node:crypto";
import { and, asc, desc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import { openDatabase } from "../database/index.js";
import { colonies, events, universes } from "../database/schema.js";
import { accrue, constructionCost, constructionTime, economy, HOUR } from "../formulas/index.js";
import { Fraction } from "../formulas/fraction.js";
import { currentRules, registry, settingsFor, type Registry } from "../game-data/index.js";
import { GameError, integer, MAX_MS, record, type Action, type Building, type BuildingEffect, type Colony, type Offer,
  type Snapshot } from "../shared/index.js";

type World = typeof universes.$inferSelect;
type EventRow = typeof events.$inferSelect;
type ColonyRow = Omit<typeof colonies.$inferSelect, "stocks"> & { stocks: Fraction[] };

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
        wall_ms: this.clock()}).returning({id: universes.id}).get();
      db.insert(colonies).values({
        universe_id: inserted.id, name: "Aster", galaxy, system, position, temperature, diameter, fields,
        levels: {}, stocks: currentRules.starting_stock.map(String), percentages: {},
      }).run();
      return inserted.id;
    }, {behavior: "immediate"});
  }

  state(id: number, action?: Action, value: unknown = {}, onSettled?: () => void): Snapshot {
    const result = this.progress(id, ({world, colonies, rules, completed}) => {
      const {wall_ms: _, ...universe} = world;
      const state = {universe, colonies: [...colonies.values()].map(colony => this.colonyView(world, colony, rules))};
      return {state, completed};
    }, action, value);
    if (result.completed) onSettled?.();
    return result.state;
  }

  checkpoint() {
    for (const {id} of this.list()) this.progress(id, () => undefined, undefined, {}, false);
  }

  nextWake() {
    const earliest = this.database.db.select({
      at: sql<bigint | null>`min(${universes.wall_ms} +
        ((${events.due_ms} - ${universes.simulated_ms}) + ${universes.rate} - 1) / ${universes.rate})`,
    }).from(events).innerJoin(universes, eq(universes.id, events.universe_id))
      .where(and(eq(events.status, "pending"), eq(universes.paused, false))).get()?.at;
    if (earliest == null) return null;
    const remaining = BigInt(earliest) - BigInt(this.clock());
    return remaining > 2_147_483_647n ? 2_147_483_647 : Math.max(5, Number(remaining));
  }

  settleDue() {
    const db = this.database.db;
    const now = this.clock();
    const due = db.selectDistinct({id: universes.id}).from(events)
      .innerJoin(universes, eq(universes.id, events.universe_id))
      .where(and(eq(events.status, "pending"), eq(universes.paused, false),
        sql`${events.due_ms} <= ${universes.simulated_ms} + max(0, ${now} - ${universes.wall_ms}) * ${universes.rate}`))
      .all();
    return due.filter(({id}) => this.progress(id, result => result.completed, undefined, {}, false)).map(({id}) => id);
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
      const pending = db.select().from(events).where(eligible).orderBy(asc(events.due_ms), asc(events.id)).all();
      const rows = new Map<number, ColonyRow>();
      const relevant = includeAll ? eq(colonies.universe_id, id) :
        inArray(colonies.id, db.select({id: events.colony_id}).from(events).where(eligible));
      const records = pending.length || includeAll
        ? db.select().from(colonies).where(relevant).orderBy(colonies.id).all() : [];
      for (const row of records) rows.set(row.id, {...row, stocks: row.stocks.map(Fraction.parse)});
      this.advance(world, rows, rules, target, pending);
      world.wall_ms = wall;
      world.simulated_ms = target;
      if (action === "clock") {
        if (typeof data.paused !== "boolean") throw new GameError("État de pause invalide.");
        world.paused = data.paused;
        world.rate = integer(data.rate, 1, 1000, "Accélération");
      }
      if (action === "build" || action === "cancel" || action === "production") {
        const colony = rows.get(integer(data.colony, 1, MAX_MS, "Colonie"));
        if (!colony) throw new GameError("Colonie introuvable.");
        this.colonyAction(world, colony, rules, action, data);
      }
      const {wall_ms, simulated_ms, paused, rate} = world;
      db.update(universes).set({wall_ms, simulated_ms, paused, rate}).where(eq(universes.id, id)).run();
      for (const colony of rows.values()) {
        db.update(colonies).set({levels: colony.levels, stocks: colony.stocks.map(String),
          percentages: colony.percentages, last_ms: colony.last_ms}).where(eq(colonies.id, colony.id)).run();
      }
      return {value: project({world, colonies: rows, rules, completed: pending.length > 0})};
    }, {behavior: "immediate"}).value;
  }

  private advance(world: World, rows: Map<number, ColonyRow>, rules: Registry, target: number, pending: EventRow[]) {
    const db = this.database.db;
    function produce(colony: ColonyRow, until: number) {
      const elapsed = until - colony.last_ms;
      if (elapsed <= 0) return;
      const {hourly, capacity} = economy(rules, world.settings, colony, colony.levels, colony.percentages);
      colony.stocks = accrue(colony.stocks, hourly, capacity, elapsed);
      colony.last_ms = until;
    }
    for (const event of pending) {
      const colony = rows.get(event.colony_id);
      if (!colony || event.kind !== "construction") throw new Error("Événement de simulation inconnu.");
      produce(colony, event.due_ms);
      colony.levels[event.payload.building] = event.payload.level;
      db.update(events).set({status: "completed", resolved_ms: event.due_ms}).where(eq(events.id, event.id)).run();
    }
    for (const colony of rows.values()) produce(colony, target);
  }

  private pending(id: number) {
    return this.database.db.select().from(events).where(and(eq(events.colony_id, id),
      eq(events.status, "pending"), eq(events.kind, "construction"))).get();
  }

  private colonyAction(world: World, colony: ColonyRow, rules: Registry, action: "build" | "cancel" | "production",
    data: Record<string, unknown>) {
    const pending = this.pending(colony.id);
    const db = this.database.db;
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
    const offer = this.offer(world, colony, rules, building, pending);
    if (data.level !== offer.next_level) throw new GameError("Le niveau a changé. Actualisez la fiche.");
    if (offer.reason || offer.duration_ms === null) throw new GameError(offer.reason ?? "Échéance invalide.");
    colony.stocks = colony.stocks.map((stock, index) => stock.subtract(Fraction.parse(offer.cost[index])));
    db.insert(events).values({
      universe_id: world.id, colony_id: colony.id, due_ms: world.simulated_ms + offer.duration_ms,
      kind: "construction", payload: {building: building.id, level: offer.next_level, cost: offer.cost},
    }).run();
  }

  private offer(world: World, colony: ColonyRow, rules: Registry, building: Building, pending?: EventRow) {
    const level = (colony.levels[building.id] ?? 0) + 1;
    const cost = constructionCost(building, level, world.settings);
    const duration = constructionTime(rules, building, level, colony.levels.fabricator ?? 0, world.settings);
    const outOfRange = duration > BigInt(MAX_MS - world.simulated_ms);
    let reason: string | null = null;
    if (pending) reason = "Un chantier occupe déjà le créneau.";
    else if (level > rules.max_level) reason = "Niveau maximal atteint.";
    else if (Object.values(colony.levels).reduce((sum, value) => sum + value, 0) >= colony.fields) {
      reason = "La colonie est à court de parcelles.";
    } else if (Object.entries(building.requires).some(([key, required]) => (colony.levels[key] ?? 0) < required)) {
      reason = "Prérequis incomplets.";
    } else if (outOfRange) reason = "L’échéance dépasse la plage de l’horloge.";
    else if (cost.some((value, index) => colony.stocks[index].lessThan(new Fraction(value)))) {
      reason = "Réserves insuffisantes.";
    }
    return {next_level: level, cost: cost.map(String), duration_ms: outOfRange ? null : Number(duration), reason};
  }

  private colonyView(world: World, colony: ColonyRow, rules: Registry): Colony {
    const pending = this.pending(colony.id);
    const history = this.database.db.select().from(events)
      .where(and(eq(events.colony_id, colony.id), ne(events.status, "pending")))
      .orderBy(desc(events.resolved_ms), desc(events.id)).limit(10).all();
    const {hourly, nominal, capacity, generated, demand, efficiency} = economy(
      rules, world.settings, colony, colony.levels, colony.percentages);
    const buildings: Offer[] = rules.buildings.map(entry => {
      const levels = {...colony.levels, [entry.id]: (colony.levels[entry.id] ?? 0) + 1};
      const after = economy(rules, world.settings, colony, levels, colony.percentages);
      const effects: BuildingEffect[] = [];
      const addEffect = (kind: BuildingEffect["kind"], resource: BuildingEffect["resource"], amount: bigint) => {
        if (amount > 0n) effects.push({kind, resource, amount: String(amount)});
      };
      rules.resources.forEach((resource, index) => {
        addEffect("production", resource, after.nominal[index].floor() - nominal[index].floor());
        addEffect("storage", resource, after.capacity[index] - capacity[index]);
      });
      addEffect("power", "energy", after.generated.floor() - generated.floor());
      const gap = after.demand.subtract(after.generated);
      const oldGap = demand.subtract(generated);
      return {...entry, ...this.offer(world, colony, rules, entry, pending),
        hourly_after: after.hourly.map(value => String(value.floor())),
        effects, energy_deficit: gap.numerator > 0n && oldGap.lessThan(gap) ? String(gap) : null,
        can_set_output: Boolean(entry.power || entry.output.some(Boolean))};
    });
    const {universe_id: _, last_ms: _clock, ...details} = colony;
    return {...details, hourly: hourly.map(value => String(value.floor())), capacity: capacity.map(String),
      stocks: colony.stocks.map(value => String(value.floor())), buildings, construction: pending ?? null, history,
      power: {generated: String(generated), demand: String(demand), efficiency: Number(efficiency.multiply(new Fraction(100)).floor())}};
  }
}
