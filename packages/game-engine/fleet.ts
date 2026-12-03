import { createHash } from "node:crypto";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import type { Database } from "../database/index.js";
import { colonies, events, opponents, type universes } from "../database/schema.js";
import { Fraction } from "../formulas/fraction.js";
import { economy, fabricationTime, type EconomySite } from "../formulas/index.js";
import { fleetRegistry, flightMetrics, missionNames, satelliteEnergy, shipyard, solarSatellite } from "../game-data/fleet.js";
import type { Registry } from "../game-data/index.js";
import { GameError, integer, MAX_MS, record, type Coordinates, type FleetFlight, type FleetMission,
  type FleetMovement, type OrbitalRaidView, type ShipOffer, type ShipOrder } from "../shared/index.js";
import { opponentAt, opponentIntel } from "./opponents.js";

type World = typeof universes.$inferSelect;
type Event = typeof events.$inferSelect;
export type FleetSite = Omit<typeof colonies.$inferSelect, "stocks"> & Pick<EconomySite, "research"> & {stocks: Fraction[]};
export type FleetAction = "buildShips" | "cancelShips" | "launchFleet" | "recallFleet";

function shipOrder({id, due_ms, payload}: Event): ShipOrder {
  if (!("ship" in payload)) throw new Error("Lot de vaisseaux invalide.");
  return {...payload, id, due_ms};
}

function movement({id, colony_id, due_ms, payload, status, resolved_ms}: Event): FleetMovement {
  if (!("mission" in payload)) throw new Error("Mouvement de flotte invalide.");
  return {...payload, id, colony_id, due_ms, status, resolved_ms};
}

function orders(db: Database, colony: number) {
  return db.select().from(events).where(and(eq(events.colony_id, colony), eq(events.kind, "shipyard"),
    eq(events.status, "pending"))).orderBy(events.due_ms, events.id).all().map(shipOrder);
}

function slotLimit(world: World) {
  const {baseSlots, maxSlots} = fleetRegistry(world.fleet_version);
  return Math.min(maxSlots, baseSlots + (world.research_levels.automation ?? 0));
}

function activeFlights(db: Database, universe: number) {
  return db.select().from(events).where(and(eq(events.universe_id, universe), eq(events.kind, "fleet"),
    eq(events.status, "pending"))).orderBy(events.due_ms, events.id).all().map(movement);
}

function raidView({id, colony_id, due_ms, payload}: Event): OrbitalRaidView {
  if (!("opponent" in payload)) throw new Error("Événement d’attaque orbitale invalide.");
  return {...payload, id, colony_id, due_ms};
}

export function fleetView(db: Database, world: World) {
  const history = db.select().from(events).where(and(eq(events.universe_id, world.id), eq(events.kind, "fleet"),
    ne(events.status, "pending"))).orderBy(desc(events.resolved_ms), desc(events.id)).limit(12).all().map(movement);
  const raids = db.select().from(events).where(and(eq(events.universe_id, world.id), eq(events.kind, "orbitalRaid"),
    eq(events.status, "pending"))).orderBy(events.due_ms, events.id).all().map(raidView);
  const raid_history = db.select().from(events).where(and(eq(events.universe_id, world.id), eq(events.kind, "orbitalRaid"),
    eq(events.status, "completed"))).orderBy(desc(events.resolved_ms), desc(events.id)).limit(12).all().map(raidView);
  return {version: world.fleet_version, limit: slotLimit(world), active: activeFlights(db, world.id), history, raids, raid_history};
}

export function shipyardView(db: Database, world: World, rules: Registry, site: FleetSite) {
  const ship_orders = orders(db, site.id);
  const {ships, queueLimit} = fleetRegistry(world.fleet_version);
  const yard = site.levels.shipyard ?? 0;
  const settings = world.settings;
  const ship_offers = ships.map((ship): ShipOffer => {
    const time = fabricationTime(rules, settings, ship.seconds, yard, site.levels.microfactory);
    const cost = ship.baseCosts.map(String);
    const start = ship_orders.at(-1)?.due_ms ?? world.simulated_ms;
    let reason: string | null = null;
    if (yard < ship.yard) reason = `${shipyard.name} niveau ${ship.yard} requis.`;
    else if (Object.entries(ship.requires).some(([id, level]) => (world.research_levels[id] ?? 0) < level)) {
      reason = "Recherches préalables manquantes.";
    } else if (ship_orders.length >= queueLimit) reason = "La file de fabrication est pleine.";
    else if (cost.some((value, index) => site.stocks[index].lessThan(Fraction.parse(value)))) reason = "Réserves insuffisantes.";
    else if (time > BigInt(MAX_MS - start)) reason = "L’échéance dépasse la plage de l’horloge.";
    const unit_power = ship.kind === "orbital" ? String(new Fraction(satelliteEnergy(site.temperature, rules.version >= 4))
      .multiply(Fraction.parse(settings.power_output))) : null;
    return {...ship, unit_ms: time <= BigInt(MAX_MS) ? Number(time) : null, unit_power, cost, reason};
  });
  return {ship_orders, ship_offers};
}

function changeShips(site: FleetSite, ships: Record<string, number>, direction = 1n) {
  for (const [id, quantity] of Object.entries(ships)) {
    const total = BigInt(site.ships[id] ?? "0") + BigInt(quantity) * direction;
    if (total) site.ships[id] = String(total);
    else delete site.ships[id];
  }
}

function finish(db: Database, event: Event, status: "completed" | "cancelled", at: number, payload = event.payload) {
  db.update(events).set({status, resolved_ms: at, payload}).where(eq(events.id, event.id)).run();
}

function occupied(sites: Map<number, FleetSite>, destination: Coordinates) {
  return [...sites.values()].find(site => site.galaxy === destination.galaxy
    && site.system === destination.system && site.position === destination.position);
}

function launch(db: Database, world: World, site: FleetSite, sites: Map<number, FleetSite>,
  data: Record<string, unknown>, command_id: string) {
  if (typeof data.mission !== "string" || !Object.hasOwn(missionNames, data.mission)) throw new GameError("Mission inconnue.");
  const mission = data.mission as FleetMission;
  if (activeFlights(db, world.id).length >= slotLimit(world)) throw new GameError("Tous les créneaux de flotte sont occupés.");
  const target = record(data.destination);
  const destination = {
    galaxy: integer(target.galaxy, 1, world.settings.galaxies, "Galaxie"),
    system: integer(target.system, 1, world.settings.systems, "Système"),
    position: integer(target.position, 1, world.settings.positions, "Position"),
  };
  const targetSite = occupied(sites, destination);
  const rivalTarget = opponentAt(db, world.id, destination);
  if (targetSite?.id === site.id) throw new GameError("Choisissez une destination différente du départ.");
  if ((mission === "transport" || mission === "deploy") && !targetSite) throw new GameError("Choisissez une de vos colonies.");
  if (mission === "settle" && (targetSite || rivalTarget)) throw new GameError("Cette position est déjà occupée.");
  if (mission === "spy" && !rivalTarget) throw new GameError("Choisissez une colonie rivale pour l’espionnage.");
  const catalogue = fleetRegistry(world.fleet_version);
  const ships = Object.fromEntries(Object.entries(record(data.ships)).map(([id, value]) => {
    const model = catalogue.ships.find(ship => ship.id === id);
    if (!model) throw new GameError("Vaisseau inconnu.");
    if (model.kind === "orbital") throw new GameError("Les satellites restent en orbite autour de leur colonie.");
    const count = integer(value, 1, catalogue.batchLimit, "Nombre de vaisseaux");
    if (BigInt(count) > BigInt(site.ships[id] ?? "0")) throw new GameError("Vaisseaux à quai insuffisants.");
    return [id, count];
  }));
  const metrics = flightMetrics(site, destination, catalogue.ships, ships, world.research_levels, world.settings);
  if (!metrics) throw new GameError("Sélectionnez des vaisseaux.");
  if (mission === "survey" && !ships.scout) throw new GameError("La reconnaissance exige un éclaireur orbital.");
  if (mission === "spy" && !ships.scout) throw new GameError("L’espionnage exige un éclaireur orbital.");
  if (mission === "settle" && ships.settler !== 1) throw new GameError("La colonisation exige un vaisseau de colonisation.");
  if (!Array.isArray(data.cargo) || data.cargo.length !== 3) throw new GameError("Manifeste de fret invalide.");
  const cargo = data.cargo.map(value => {
    if (typeof value !== "string" || !/^\d{1,30}$/.test(value)) throw new GameError("Quantité de fret invalide.");
    return BigInt(value);
  });
  const total = cargo.reduce((sum, value) => sum + value, 0n);
  if (total > metrics.capacity) throw new GameError("La soute est trop petite pour ce fret.");
  if (mission !== "transport" && mission !== "deploy" && total) throw new GameError("Cette mission ne charge pas de fret.");
  if (mission === "transport" && !total) throw new GameError("Le transport exige du fret.");
  const fuel = metrics.fuel * 2n;
  const cost = cargo.map((value, index) => new Fraction(value + (index === 2 ? fuel : 0n)));
  if (cost.some((value, index) => site.stocks[index].lessThan(value))) throw new GameError("Réserves insuffisantes pour le fret et le carburant.");
  const start = world.simulated_ms;
  if (metrics.leg * 2n > BigInt(MAX_MS - start)) throw new GameError("Le retour dépasse la plage de l’horloge.");
  const leg = Number(metrics.leg);
  site.stocks = site.stocks.map((stock, index) => stock.subtract(cost[index]));
  changeShips(site, ships, -1n);
  db.insert(events).values({universe_id: world.id, colony_id: site.id, due_ms: start + leg, kind: "fleet", command_id,
    payload: {mission, destination, ships, cargo: cargo.map(String), fuel: String(fuel), leg_ms: leg,
      start_ms: start, phase: "outbound", result: null}}).run();
}

export function fleetAction(db: Database, world: World, rules: Registry, site: FleetSite, sites: Map<number, FleetSite>,
  action: FleetAction, data: Record<string, unknown>) {
  const now = world.simulated_ms;
  if (action === "recallFleet" || action === "cancelShips") {
    const eventId = integer(data.event, 1, MAX_MS, "Ordre");
    const event = db.select().from(events).where(and(eq(events.id, eventId), eq(events.colony_id, site.id),
      eq(events.status, "pending"), eq(events.kind, action === "recallFleet" ? "fleet" : "shipyard"))).get();
    if (!event) throw new GameError("Cet ordre n’est plus disponible.");
    if (action === "recallFleet") {
      const {payload} = event;
      if (!("mission" in payload) || payload.phase !== "outbound") throw new GameError("Cette flotte est déjà en retour.");
      const due_ms = now + Math.max(1000, now - payload.start_ms);
      db.update(events).set({due_ms, payload: {...payload, phase: "returning", result: "Flotte rappelée."}})
        .where(eq(events.id, event.id)).run();
      return;
    }
    const batch = shipOrder(event);
    site.stocks = site.stocks.map((stock, index) => stock.add(Fraction.parse(batch.cost[index])));
    finish(db, event, "cancelled", now);
    let start = Math.max(now, batch.start_ms);
    for (const next of orders(db, site.id).filter(order => order.start_ms >= batch.due_ms)) {
      const {id, due_ms: _, ...payload} = next;
      const due_ms = start + payload.duration_ms;
      db.update(events).set({due_ms, payload: {...payload, start_ms: start}}).where(eq(events.id, id)).run();
      start = due_ms;
    }
    return;
  }
  const command = data.command;
  if (typeof command !== "string" || !/^[\w-]{1,80}$/.test(command)) throw new GameError("Identifiant de commande invalide.");
  const prior = db.select({id: events.id}).from(events)
    .where(and(eq(events.universe_id, world.id), eq(events.command_id, command))).get();
  if (prior) return;
  if (action === "launchFleet") {
    launch(db, world, site, sites, data, command);
    return;
  }
  const {ship_offers, ship_orders} = shipyardView(db, world, rules, site);
  const offer = ship_offers.find(item => item.id === data.ship);
  if (!offer) throw new GameError("Vaisseau inconnu.");
  if (offer.reason || offer.unit_ms === null) throw new GameError(offer.reason ?? "Durée de fabrication invalide.");
  const quantity = integer(data.quantity, 1, fleetRegistry(world.fleet_version).batchLimit, "Quantité");
  const cost = offer.cost.map(value => new Fraction(BigInt(value) * BigInt(quantity)));
  if (cost.some((value, index) => site.stocks[index].lessThan(value))) throw new GameError("Réserves insuffisantes pour ce lot.");
  const start = ship_orders.at(-1)?.due_ms ?? now;
  const duration = BigInt(offer.unit_ms) * BigInt(quantity);
  if (duration > BigInt(MAX_MS - start)) throw new GameError("L’échéance dépasse la plage de l’horloge.");
  site.stocks = site.stocks.map((stock, index) => stock.subtract(cost[index]));
  db.insert(events).values({universe_id: world.id, colony_id: site.id, kind: "shipyard", command_id: command,
    due_ms: start + Number(duration), payload: {ship: offer.id, quantity, cost: cost.map(String),
      duration_ms: Number(duration), start_ms: start}}).run();
}

function settleColony(db: Database, world: World, rules: Registry, origin: FleetSite, destination: Coordinates, at: number) {
  const {galaxy, system, position} = destination;
  const digest = createHash("sha256").update(`${world.seed}/${galaxy}/${system}/${position}`).digest();
  const temperature = 105 - Math.floor(210 * (position - 1) / Math.max(1, world.settings.positions - 1)) + digest[0] % 19 - 9;
  const name = `Avant-poste ${galaxy}.${system}.${position}`;
  const row = db.insert(colonies).values({...destination, name, universe_id: world.id, temperature,
    diameter: Math.floor(rules.homeDiameter * (85 + digest[1] % 31) / 100),
    fields: rules.base_fields + world.settings.extra_fields, last_ms: at, levels: {},
    stocks: ["150", "75", "0"], percentages: {}}).returning().get();
  return {...row, stocks: row.stocks.map(Fraction.parse), research: origin.research};
}

export function resolveFleetEvent(db: Database, world: World, rules: Registry, sites: Map<number, FleetSite>, event: Event) {
  const origin = sites.get(event.colony_id)!;
  const {payload, due_ms} = event;
  if ("ship" in payload) {
    changeShips(origin, {[payload.ship]: payload.quantity});
    finish(db, event, "completed", due_ms);
    return;
  }
  if ("opponent" in payload) {
    if (event.kind === "rivalReturn") {
      db.update(opponents).set({cutters: sql`${opponents.cutters} + ${payload.cutters}`}).where(eq(opponents.id, payload.opponent)).run();
      finish(db, event, "completed", due_ms);
      return;
    }
    const satellites = BigInt(origin.ships[solarSatellite.id] ?? "0");
    const strength = BigInt(payload.cutters);
    const destroyed = satellites < strength ? satellites : strength;
    if (destroyed) changeShips(origin, {[solarSatellite.id]: Number(destroyed)}, -1n);
    finish(db, event, "completed", due_ms, {...payload, destroyed_satellites: String(destroyed)});
    db.insert(events).values({universe_id: world.id, colony_id: origin.id, kind: "rivalReturn",
      due_ms: due_ms + payload.leg_ms, payload}).run();
    return;
  }
  if (!("mission" in payload)) throw new Error("Événement de flotte invalide.");
  if (payload.phase === "returning") {
    changeShips(origin, payload.ships);
    origin.stocks = origin.stocks.map((stock, index) => stock.add(Fraction.parse(payload.cargo[index])));
    finish(db, event, "completed", due_ms);
    return;
  }
  const flight: FleetFlight = {...payload, phase: "returning"};
  const target = occupied(sites, flight.destination);
  const opponent = !target ? opponentAt(db, world.id, flight.destination) : undefined;
  if (flight.mission === "survey") {
    const occupant = target?.name ?? opponent?.faction;
    flight.result = occupant ? `Reconnaissance terminée · Position occupée par ${occupant}.`
      : "Reconnaissance terminée · Position libre.";
  } else if (flight.mission === "spy") {
    if (opponent) flight.intel = opponentIntel(db, world, rules, opponent, due_ms);
    flight.result = opponent ? `Rapport d’espionnage · ${opponent.faction}.` : "Observation interrompue · Cible indisponible.";
  } else if (flight.mission === "settle") {
    if (target || opponent) flight.result = "Colonisation interrompue · Position déjà occupée.";
    else {
      const newColony = settleColony(db, world, rules, origin, flight.destination, due_ms);
      sites.set(newColony.id, newColony);
      flight.ships = {...flight.ships};
      delete flight.ships.settler;
      flight.result = `${newColony.name} fondé.`;
      if (!Object.keys(flight.ships).length) {
        origin.stocks[2] = origin.stocks[2].add(new Fraction(BigInt(flight.fuel) / 2n));
        finish(db, event, "completed", due_ms, {...flight, phase: "outbound"});
        return;
      }
    }
  } else if (target) {
    const {capacity} = economy(rules, world.settings, target, target.levels, target.percentages);
    const delivered = flight.cargo.map((value, index) => {
      const room = new Fraction(capacity[index]).subtract(target.stocks[index]).floor();
      return room <= 0n ? 0n : room < BigInt(value) ? room : BigInt(value);
    });
    const remainder = flight.cargo.map((value, index) => BigInt(value) - delivered[index]);
    if (flight.mission === "deploy" && remainder.some(Boolean)) {
      flight.result = "Stationnement interrompu · Stockage insuffisant à destination.";
    } else {
      target.stocks = target.stocks.map((stock, index) => stock.add(new Fraction(delivered[index])));
      flight.cargo = remainder.map(String);
      if (flight.mission === "deploy") {
        changeShips(target, flight.ships);
        origin.stocks[2] = origin.stocks[2].add(new Fraction(BigInt(flight.fuel) / 2n));
        finish(db, event, "completed", due_ms, {...flight, phase: "outbound", result: `Flotte stationnée sur ${target.name}.`});
        return;
      }
      flight.result = remainder.some(Boolean) ? "Livraison limitée par le stockage · Fret restant en retour."
        : `Fret livré à ${target.name}.`;
    }
  } else flight.result = "Destination indisponible · Retour au départ.";
  db.update(events).set({due_ms: due_ms + flight.leg_ms, payload: flight}).where(eq(events.id, event.id)).run();
}
