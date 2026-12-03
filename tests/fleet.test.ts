import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { colonies, events, opponents, universes } from "../packages/database/schema.js";
import { fleetV1, flightMetrics, satelliteEnergy, solarSatellite } from "../packages/game-data/fleet.js";
import { settingsFor } from "../packages/game-data/index.js";
import { Game } from "../packages/game-engine/index.js";
import type { FleetMission } from "../packages/shared/index.js";

let directory: string;
let path: string;
let wall: number;
let game: Game;
let world: number;
let home: number;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "perigee-fleet-"));
  path = join(directory, "game.sqlite3");
  wall = 50_000;
  game = new Game(path, () => wall);
  world = game.create({name: "Navigation", seed: "aster-fleet", mode: "custom",
    settings: {galaxies: 1, systems: 1, positions: 4, admin: true}});
  home = game.state(world).colonies[0].id;
});

afterEach(() => {
  game.close();
  rmSync(directory, {recursive: true, force: true});
});

const state = () => game.state(world);
const advance = (seconds: number) => game.state(world, "advance", {seconds});
function fitHome(values: Partial<typeof colonies.$inferInsert>) {
  game.database.db.update(colonies).set(values).where(eq(colonies.id, home)).run();
}
function nextPosition() {
  return {galaxy: 1, system: 1, position: state().colonies[0].position % 4 + 1};
}
function launch(command: string, mission: FleetMission, ships: Record<string, number>, cargo = ["0", "0", "0"]) {
  return game.state(world, "launchFleet", {command, colony: home, mission, destination: nextPosition(), ships, cargo});
}

test("la vitesse du vaisseau le plus lent, les coefficients et la soute déterminent le vol", () => {
  const settings = settingsFor("custom", {global_speed: 2, fleet_peaceful_speed: 3, fleet_war_speed: 100, fleet_fuel: "0.5"});
  const from = {galaxy: 1, system: 1, position: 1};
  const to = {...from, position: 2};
  expect(flightMetrics(from, to, fleetV1.ships, {scout: 2, freighter: 1}, {combustion: 2}, settings))
    .toEqual({distance: 12, leg: 12_500n, fuel: 2n, capacity: 1580n});
});

test("les lots prépayés se décalent après annulation et une commande rejouée ne débite rien après reprise", () => {
  const first = {colony: home, command: "lot-1", ship: "scout", quantity: 2};
  expect(() => game.state(world, "buildShips", first)).toThrow("Chantier spatial niveau 1");
  fitHome({levels: {shipyard: 1, institute: 1}, stocks: ["2000", "2000", "200"]});
  const built = game.state(world, "buildShips", first);
  expect(built.colonies[0].stocks).toEqual(["1760", "1890", "200"]);
  const second = {...first, command: "lot-2", quantity: 1};
  expect(game.state(world, "buildShips", second).colonies[0].ship_orders.map(order => order.due_ms)).toEqual([180_000, 270_000]);
  game.state(world, "research", {colony: home, technology: "optics", level: 1});
  game.state(world, "build", {colony: home, building: "array", level: 1});
  const cancelled = game.state(world, "cancelShips", {colony: home, event: built.colonies[0].ship_orders[0].id});
  expect(cancelled.colonies[0].ship_orders.map(order => [order.start_ms, order.due_ms])).toEqual([[0, 90_000]]);
  expect(cancelled.colonies[0].construction).not.toBeNull();
  expect(cancelled.research.active).not.toBeNull();
  expect(() => game.state(world, "cancelShips", {colony: home, event: built.colonies[0].ship_orders[0].id})).toThrow("disponible");
  game.close();
  wall += 90_000;
  game = new Game(path, () => wall);
  expect(game.settleDue()).toEqual([world]);
  const after = state();
  expect(after.colonies[0].ships).toEqual({scout: "1"});
  expect(game.state(world, "buildShips", second)).toEqual(after);
  expect(game.settleDue()).toEqual([]);
});

test("le rappel conserve le créneau jusqu’au retour et restitue exactement les vaisseaux", () => {
  fitHome({ships: {scout: "2"}, stocks: ["500", "500", "100"]});
  expect(() => launch("invalide", "survey", {scout: 3})).toThrow("à quai");
  expect(state().colonies[0].stocks).toEqual(["500", "500", "100"]);
  const first = launch("aller-1", "survey", {scout: 1});
  expect(first.colonies[0].stocks[2]).toBe("98");
  expect(launch("aller-1", "survey", {scout: 1})).toEqual(first);
  launch("aller-2", "survey", {scout: 1});
  expect(() => launch("aller-3", "survey", {scout: 1})).toThrow("créneaux");
  advance(10);
  const event = first.fleet.active[0].id;
  const recalled = game.state(world, "recallFleet", {colony: home, event});
  expect(recalled.fleet.active[0]).toMatchObject({id: event, due_ms: 20_000, phase: "returning"});
  expect(() => game.state(world, "recallFleet", {colony: home, event})).toThrow("déjà en retour");
  expect(advance(10).colonies[0].ships).toEqual({scout: "1"});
  const ended = advance(240);
  expect(ended.colonies[0].ships).toEqual({scout: "2"});
  expect(ended.fleet.active).toEqual([]);
  expect(ended.fleet.history.map(flight => flight.result)).toEqual([
    "Reconnaissance terminée · Position libre.", "Flotte rappelée.",
  ]);
  expect(state()).toEqual(ended);
});

test("une livraison à échéance commune fonde une seule colonie, puis le fret respecte la place disponible", () => {
  fitHome({ships: {settler: "2", freighter: "2"}, stocks: ["500", "500", "1000"]});
  game.database.db.update(universes).set({research_levels: {automation: 2}}).where(eq(universes.id, world)).run();
  const destination = nextPosition();
  const first = launch("site-1", "settle", {settler: 1}).fleet.active[0];
  const both = launch("site-2", "settle", {settler: 1});
  const second = both.fleet.active[1];
  expect(both.fleet.limit).toBe(4);
  expect(first.due_ms).toBe(second.due_ms);
  const settled = advance(Math.ceil(first.due_ms / 1000));
  const outpost = settled.colonies[1];
  expect(outpost).toMatchObject(destination);
  expect(settled.fleet.history[0].id).toBe(first.id);
  expect(settled.fleet.active[0]).toMatchObject({id: second.id, phase: "returning"});
  const arrived = advance(Math.ceil((second.due_ms * 2 - settled.universe.simulated_ms) / 1000));
  expect(arrived.colonies).toHaveLength(2);
  expect(arrived.colonies[0].ships).toEqual({settler: "1", freighter: "2"});
  game.database.db.update(colonies).set({stocks: ["9997", "0", "0"]}).where(eq(colonies.id, outpost.id)).run();
  const delivery = launch("fret", "transport", {freighter: 1}, ["10", "0", "0"]).fleet.active[0];
  game.close();
  wall += delivery.leg_ms;
  game = new Game(path, () => wall);
  expect(game.settleDue()).toEqual([world]);
  expect(state().fleet.active[0]).toMatchObject({phase: "returning", cargo: ["8", "0", "0"]});
  const returned = advance(Math.ceil(delivery.leg_ms / 1000));
  expect(returned.fleet.history[0].result).toContain("Fret restant en retour");
  expect(returned.colonies[0].ships.freighter).toBe("2");
  const deployed = launch("station", "deploy", {freighter: 1}, ["0", "30", "0"]).fleet.active[0];
  const done = advance(Math.ceil(deployed.leg_ms / 1000));
  expect(done.colonies[1].ships.freighter).toBe("1");
  expect(done.colonies[1].stocks[1]).toBe("31");
  expect(done.fleet.active).toHaveLength(0);
});

test("une erreur SQLite pendant le règlement annule les écritures et permet une reprise", () => {
  fitHome({ships: {settler: "1"}, stocks: ["500", "500", "1000"]});
  const flight = launch("site", "settle", {settler: 1}).fleet.active[0];
  const db = game.database;
  db.sqlite.exec(`CREATE TRIGGER refuse_event BEFORE UPDATE ON event
    WHEN NEW.id = ${flight.id} BEGIN SELECT RAISE(ABORT, 'écriture interrompue'); END;`);
  expect(() => advance(Math.ceil(flight.leg_ms / 1000))).toThrow(/update "event"/);
  expect(db.db.select().from(colonies).all()).toHaveLength(1);
  expect(db.db.select().from(events).where(eq(events.id, flight.id)).get()?.status).toBe("pending");
  db.sqlite.exec("DROP TRIGGER refuse_event;");
  expect(advance(Math.ceil(flight.leg_ms / 1000)).colonies).toHaveLength(2);
});

test("une colonie rivale est reproductible et un espionnage livre un rapport sauvegardé", () => {
  world = game.create({name: "Observation", seed: "secteur-rival", mode: "custom",
    settings: {galaxies: 1, systems: 2, positions: 8, bot_count: 2, bot_attacks: false}});
  const colony = state().colonies[0];
  home = colony.id;
  const system = colony.system % 2 + 1;
  const [rival] = game.galaxy(world, 1, system).rivals;
  const destination = {galaxy: 1, system, position: rival.position};
  fitHome({ships: {scout: "1", settler: "1", freighter: "1"}, stocks: ["500", "500", "100"]});
  const order = {colony: home, command: "espionnage", mission: "spy", destination, ships: {scout: 1}, cargo: ["0", "0", "0"]};
  expect(() => game.state(world, "launchFleet", {...order, mission: "settle", ships: {settler: 1}})).toThrow(/occupée/);
  expect(() => game.state(world, "launchFleet", {...order, destination: {...destination, position: rival.position % 8 + 1}}))
    .toThrow(/colonie rivale/);
  expect(() => game.state(world, "launchFleet", {...order, ships: {freighter: 1}})).toThrow(/éclaireur/);
  expect(state().colonies[0].stocks[2]).toBe("100");
  const flight = game.state(world, "launchFleet", order).fleet.active[0];
  expect(flight.intel).toBeUndefined();
  game.database.db.update(universes).set({research_levels: {survey: 1}}).where(eq(universes.id, world)).run();
  const observed = advance(Math.ceil(flight.leg_ms / 1000)).fleet.active[0];
  expect(observed.phase).toBe("returning");
  expect(observed.intel).toMatchObject({target: rival, stocks: [expect.any(String), expect.any(String), expect.any(String)],
    installations: {foundry: expect.any(Number)}});
  game.close();
  wall += flight.leg_ms;
  game = new Game(path, () => wall);
  expect(game.settleDue()).toEqual([world]);
  expect(game.galaxy(world, 1, system).rivals).toEqual([rival]);
  expect(state().fleet.history[0].intel).toEqual(observed.intel);
  expect(state().colonies[0].ships.scout).toBe("1");
});

test("les rivaux se développent et attaquent sans espionnage, puis les pertes orbitales survivent à la reprise", () => {
  world = game.create({name: "Frontière", seed: "attaque-orbitale", mode: "custom",
    settings: {galaxies: 1, systems: 2, positions: 8, bot_count: 1, bot_difficulty: "hard",
      economy_speed: 100, construction_speed: 10, fleet_war_speed: 10}});
  const colony = state().colonies[0];
  home = colony.id;
  expect(state().universe.settings).toMatchObject({bot_count: 1, bot_difficulty: "hard", bot_attacks: true});
  const initial = game.database.db.select().from(opponents).where(eq(opponents.universe_id, world)).get()!;
  expect(initial.levels).toEqual({});
  expect(initial.project).toBeNull();
  fitHome({levels: {shipyard: 1, foundry: 1}, stocks: ["5000", "8000", "5000"]});
  const built = game.state(world, "buildShips", {colony: home, command: "panneaux", ship: solarSatellite.id, quantity: 4});
  expect(built.colonies[0].ship_orders[0].cost).toEqual(["0", "8000", "2000"]);
  expect(built.colonies[0].power.generated).toBe("0");
  const powered = advance(1).colonies[0];
  const unit = satelliteEnergy(powered.temperature, true);
  expect(powered.ships[solarSatellite.id]).toBe("4");
  expect(powered.power.generated).toBe(String(unit * 4));
  expect(() => game.state(world, "launchFleet", {colony: home, command: "satellites-en-vol", mission: "survey",
    destination: {galaxy: 1, system: initial.system, position: initial.position}, ships: {[solarSatellite.id]: 1},
    cargo: ["0", "0", "0"]})).toThrow(/restent en orbite/);
  const launched = advance(7200);
  const enemy = game.database.db.select().from(opponents).where(eq(opponents.id, initial.id)).get()!;
  expect(enemy.levels).toMatchObject({foundry: expect.any(Number), shipyard: expect.any(Number)});
  expect(enemy.research_levels.combustion).toBeGreaterThan(0);
  expect(launched.fleet.active).toHaveLength(0);
  const raid = launched.fleet.raids[0];
  expect(raid).toMatchObject({opponent: enemy.id, colony_id: home, cutters: 3});
  game.close();
  wall += raid.due_ms - launched.universe.simulated_ms;
  game = new Game(path, () => wall);
  expect(game.settleDue()).toEqual([world]);
  const attacked = state();
  expect(attacked.fleet.raids).toEqual([]);
  expect(attacked.fleet.raid_history[0]).toMatchObject({id: raid.id, destroyed_satellites: "3"});
  expect(attacked.colonies[0].ships[solarSatellite.id]).toBe("1");
  expect(attacked.colonies[0].power.generated).toBe(String(unit));
  expect(attacked.colonies[0].levels).toEqual(powered.levels);
  expect(game.settleDue()).toEqual([]);
});
