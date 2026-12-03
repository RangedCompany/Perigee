import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { eq } from "drizzle-orm";
import { schemaVersion } from "../packages/database/index.js";
import { colonies, events, universes } from "../packages/database/schema.js";
import { constructionCost, constructionTime, economy, HOUR, storageCapacity } from "../packages/formulas/index.js";
import { currentRules, registry, settingsFor } from "../packages/game-data/index.js";
import { Game } from "../packages/game-engine/index.js";

const foundry = currentRules.buildings[0];

test("coûts exacts par ressource jusqu’au niveau 100", () => {
  const settings = settingsFor("standard", {});
  expect(constructionCost(foundry, 1, settings)).toEqual([60n, 15n, 0n]);
  expect(constructionCost(foundry, 2, settings)).toEqual([90n, 22n, 0n]);
  expect(constructionCost(foundry, 100, settings)).toEqual([
    (60n * 3n ** 99n) / 2n ** 99n, (15n * 3n ** 99n) / 2n ** 99n, 0n,
  ]);
});

test("coefficients et raccourcissement du chantier appliqués une seule fois", () => {
  const settings = settingsFor("custom", {
    global_speed: 10, economy_speed: 2, construction_speed: 4, production_alloy: "1.5", building_cost: "0.5",
    overrides: {foundry: {speed: "2", cost: "2", output: "1.5"}},
  });
  expect(constructionCost(foundry, 1, settings)).toEqual([60n, 15n, 0n]);
  expect(constructionTime(currentRules, foundry, 1, 1, settings)).toBe(180n);
  expect(constructionTime(registry(1), foundry, 1, 1, settings)).toBe(360n);
  const {hourly} = economy(currentRules, settings, {position: 1, temperature: -100}, {foundry: 1, array: 1}, {});
  expect(hourly.map(String)).toEqual(["2385", "420", "0"]);
});

test("déficit énergétique, température, position et rendement réglable", () => {
  const settings = settingsFor("standard", {});
  const climate = {position: 1, temperature: -100};
  const deficit = economy(registry(1), settings, climate, {foundry: 2}, {});
  expect([deficit.generated, deficit.demand, deficit.efficiency, deficit.hourly[0]].map(String))
    .toEqual(["12", "18", "2/3", "532/5"]);
  const balanced = economy(registry(1), settings, climate, {array: 1, cryopump: 1}, {cryopump: 50});
  expect([balanced.generated, balanced.demand, balanced.efficiency, balanced.hourly[2]].map(String))
    .toEqual(["48", "15/2", "1", "49/2"]);
});

test("validation des réglages", () => {
  for (const invalid of [{global_speed: 1001}, {economy_speed: 1.1}, {offline: 1},
    {positions: 0}, {unknown: 1}, {overrides: {foundry: {bad: 1}}}]) {
    expect(() => settingsFor("custom", invalid)).toThrow();
  }
  expect(() => settingsFor("standard", {economy_speed: 2})).toThrow();
  expect(() => settingsFor("standard", {}, "unknown")).toThrow();
  expect(() => settingsFor("custom", {}, "hubble")).toThrow();
});

describe("simulation et SQLite", () => {
  let directory: string;
  let path: string;
  let wall: number;
  let game: Game;
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "perigee-"));
    path = join(directory, "game.sqlite3");
    wall = 100_000;
    game = new Game(path, () => wall);
  });
  afterEach(() => {game.close(); rmSync(directory, {force: true, recursive: true});});

  const create = (settings: Record<string, unknown> = {}) =>
    game.create({name: "Banc d’essai", seed: "altair", mode: "custom", settings});
  const colony = (world: number) => game.state(world).colonies[0];
  const build = (world: number, building = "foundry", id = colony(world).id) =>
    game.state(world, "build", {colony: id, building, level: 1}).colonies[0];
  const restart = () => {game.close(); game = new Game(path, () => wall);};

  test("l’extension ajoute ses parcelles à l’échéance et le dock reste orbital", () => {
    const world = create({power_output: 10});
    const {id} = colony(world);
    const db = game.database.db;
    db.update(colonies).set({fields: 14, levels: {fabricator: 10, shipyard: 2, array: 1},
      stocks: ["2000000", "800000", "400000"]}).where(eq(colonies.id, id)).run();
    expect(() => build(world, "microfactory")).toThrow("Recherches préalables manquantes");
    db.update(universes).set({research_levels: {automation: 10, induction: 12}}).where(eq(universes.id, world)).run();
    db.update(colonies).set({fields: 13}).where(eq(colonies.id, id)).run();
    expect(build(world, "repair_dock").construction?.payload.cost).toEqual(["200", "0", "50"]);
    wall += 30_000;
    const dock = colony(world);
    expect(dock).toMatchObject({fields: 13, used_fields: 13, levels: {repair_dock: 1}});
    const foundryTime = dock.buildings.find(item => item.id === "foundry")!.duration_ms!;
    db.update(colonies).set({fields: 14}).where(eq(colonies.id, id)).run();
    const workshop = build(world, "microfactory").construction!;
    wall += workshop.due_ms - 30_000;
    expect(game.settleDue()).toEqual([world]);
    const ready = colony(world);
    expect(ready.buildings.find(item => item.id === "foundry")?.duration_ms).toBe(Math.ceil(foundryTime / 2));
    expect(ready.ship_offers.find(item => item.id === "scout")?.unit_ms).toBe(22_500);
    expect(() => build(world, "terrain_expander")).toThrow("court de parcelles");

    db.update(colonies).set({fields: 15}).where(eq(colonies.id, id)).run();
    expect(() => build(world, "terrain_expander")).toThrow("Puissance nette insuffisante");
    db.update(colonies).set({fields: 22, levels: {...ready.levels, array: 8}}).where(eq(colonies.id, id)).run();
    const extension = build(world, "terrain_expander").construction!;
    const queued = game.state(world, "build", {colony: id, building: "foundry", level: 1}).colonies[0];
    expect(queued.fields).toBe(22);
    expect(queued.queued[0].start_ms).toBe(extension.due_ms);
    game.state(world, "build", {colony: id, building: "foundry", level: 2});
    restart();
    wall += extension.due_ms - workshop.due_ms;
    expect(game.settleDue()).toEqual([world]);
    const expanded = colony(world);
    expect(expanded).toMatchObject({fields: 27, used_fields: 22, levels: {terrain_expander: 1}});
    expect(expanded.construction?.payload.building).toBe("foundry");
    expect(expanded.buildings.find(item => item.id === "terrain_expander")).toMatchObject({
      extra_fields: 6, power_required: "2000",
      demolition: {reason: "La colonie utilise les parcelles de cette extension."},
    });
  });

  test("un dock en attente revient en construction quand la puissance redevient suffisante", () => {
    const world = create();
    const {id} = colony(world);
    game.database.db.update(colonies).set({levels: {shipyard: 2, array: 3}, stocks: ["199", "0", "50"]})
      .where(eq(colonies.id, id)).run();
    expect(build(world, "repair_dock").queued[0].start_ms).toBe(120_000);
    const solar = {colony: id, building: "array"};
    const blocked = game.state(world, "production", {...solar, percent: 0}).colonies[0];
    expect(blocked.queued[0]).toMatchObject({start_ms: null, warning: "Puissance nette insuffisante."});
    expect(game.nextWake()).toBeNull();
    wall += 120_000;
    restart();
    expect(colony(world)).toMatchObject({stocks: ["200", "0", "50"], construction: null});
    const restored = game.state(world, "production", {...solar, percent: 100}).colonies[0];
    expect(restored).toMatchObject({stocks: ["0", "0", "0"], queued: [],
      construction: {payload: {building: "repair_dock", cost: ["200", "0", "50"]}}});
  });

  test.each([1, 10, 100, 1000])("échéance stable à ×%i et résolution unique", speed => {
    const world = create({global_speed: speed});
    const due = 36_000 / speed;
    expect(build(world).construction?.due_ms).toBe(due);
    expect(game.nextWake()).toBe(due);
    wall += due - 1;
    expect(colony(world).levels).toEqual({});
    wall++;
    expect(game.settleDue()).toEqual([world]);
    const completed = colony(world);
    expect(completed.levels).toEqual({foundry: 1});
    expect(completed.stocks[0]).toBe("440");
    expect(completed.hourly[0]).toBe(String(30 * speed));
    expect(completed.history[0].resolved_ms).toBe(due);
    expect(colony(world).history).toHaveLength(1);
    expect(game.nextWake()).toBeNull();
  });

  test("Hubble applique l’économie ×10 aux stocks et chantiers, indépendamment de la recherche ×20", () => {
    const world = game.create({name: "Référence Hubble", seed: "altair", preset: "hubble"});
    const state = game.state(world);
    expect(state.universe.settings).toMatchObject({
      global_speed: "1", construction_speed: "1", economy_speed: "10", research_speed: "20",
      fleet_peaceful_speed: "5", fleet_war_speed: "5", fleet_holding_speed: "5", fleet_fuel: "0.5",
    });
    expect(state.universe.rate).toBe(1);
    expect(state.colonies[0].hourly).toEqual(["300", "150", "0"]);
    expect(state.colonies[0].fields).toBe(233);
    expect(build(world).construction?.due_ms).toBe(3600);
    wall += 3600;
    expect(colony(world).levels).toEqual({foundry: 1});
  });

  test("départ classique, avertissement sans blocage et production indépendante par mine", () => {
    const world = create();
    expect(game.state(world).universe.rule_version).toBe(4);
    const initial = colony(world);
    expect(initial).toMatchObject({stocks: ["500", "500", "0"], hourly: ["30", "15", "0"],
      levels: {}, fields: 163, power: {generated: "0", demand: "0"}});
    const foundryOffer = initial.buildings.find(item => item.id === "foundry");
    expect(foundryOffer).toMatchObject({reason: null, energy_deficit: "11",
      effects: [{resource: "alloy", kind: "production", amount: "33"}]});
    build(world);
    game.state(world, "advance", {seconds: 36});
    const afterFoundry = colony(world);
    expect(afterFoundry.power.demand).toBe("11");
    expect(afterFoundry.hourly[0]).toBe("30");
    expect(afterFoundry.buildings.find(item => item.id === "foundry")?.energy_deficit).toBe("24");
    build(world, "array");
    game.state(world, "advance", {seconds: 31});
    expect(colony(world).hourly[0]).toBe("63");
    const adjusted = game.state(world, "production", {colony: initial.id, building: "foundry", percent: 50}).colonies[0];
    expect(adjusted.power.demand).toBe("11/2");
    expect(adjusted.hourly).toEqual(["46", "15", "0"]);
    build(world, "cryopump");
    game.state(world, "advance", {seconds: 54});
    expect(BigInt(colony(world).hourly[2])).toBeGreaterThan(0n);
    expect(colony(world).percentages).toEqual({foundry: 50});
  });

  test("une ancienne partie garde sa vitesse de chantier et l’échéance enregistrée", () => {
    const world = create({economy_speed: 10});
    const db = game.database.db;
    db.update(universes).set({rule_version: 1, research_version: 1, fleet_version: 1, settings: settingsFor("custom", {economy_speed: 10})})
      .where(eq(universes.id, world)).run();
    expect(build(world).construction?.due_ms).toBe(36_000);
    restart();
    wall += 3600;
    expect(colony(world).construction?.due_ms).toBe(36_000);
    expect(colony(world).hourly).toEqual(["360", "240", "80"]);
  });

  test.each([[2, "48"], [3, "45"]])("v%i conserve le devis, le débit et le remboursement après reprise", (version, silica) => {
    const world = create();
    const db = game.database.db;
    db.update(universes).set({rule_version: version, research_version: 1, fleet_version: 1}).where(eq(universes.id, world)).run();
    const initial = colony(world);
    game.state(world, "clock", {paused: true, rate: 1});
    const order = {colony: initial.id, building: "foundry"};
    game.state(world, "build", {...order, level: 1});
    const expected = ["142", silica, "0"];
    expect(colony(world).buildings.find(item => item.id === "foundry")?.cost).toEqual(expected);
    const waiting = game.state(world, "build", {...order, level: 2, cost: ["0", "0", "0"]}).colonies[0];
    expect(waiting.queued[0].cost).toEqual(expected);
    expect(() => game.state(world, "build", {...order, level: 2})).toThrow("Le niveau a changé");
    restart();
    const active = game.state(world, "advance", {seconds: 36}).colonies[0];
    expect(active.construction?.payload.cost).toEqual(expected);
    expect(active.stocks).toEqual(["263", String(470 - Number(silica)), "0"]);
    restart();
    const cancellation = {colony: initial.id, event: active.construction?.id};
    expect(game.state(world, "cancel", cancellation).colonies[0].stocks).toEqual(["405", "470", "0"]);
    expect(() => game.state(world, "cancel", cancellation)).toThrow("disponible");
    expect(colony(world).levels).toEqual({foundry: 1});
  });

  test("pause, avance, reprise et vitesse temporaire persistées", () => {
    const world = create();
    build(world);
    wall += 1000;
    game.state(world, "clock", {paused: true, rate: 50});
    wall += HOUR;
    restart();
    expect(game.state(world).universe.simulated_ms).toBe(1000);
    game.state(world, "advance", {seconds: 2});
    game.state(world, "clock", {paused: false, rate: 10});
    wall += 3300;
    expect(colony(world).history[0].resolved_ms).toBe(36_000);
  });

  test("rattrapage hors ligne borné, désactivable et appliqué une fois", () => {
    const capped = create({offline_limit_hours: 1});
    const disabled = create({offline: false});
    build(capped);
    build(disabled);
    wall += 2 * HOUR;
    restart();
    wall += 2000;
    const state = game.state(capped);
    expect(state.universe.simulated_ms).toBe(HOUR + 2000);
    expect(state.colonies[0].stocks[0]).toBe("470");
    expect(game.state(capped)).toEqual(state);
    expect(game.state(disabled).universe.simulated_ms).toBe(2000);
    expect(colony(disabled).construction).not.toBeNull();
  });

  test("prérequis, débit unique, remboursement, rejet des requêtes rejouées", () => {
    const world = create();
    expect(() => build(world, "fabricator")).toThrow("Prérequis");
    const started = build(world);
    expect(() => build(world)).toThrow("niveau a changé");
    const cancel = {colony: started.id, event: started.construction?.id};
    expect(started.stocks).toEqual(["440", "485", "0"]);
    expect(game.state(world, "cancel", cancel).colonies[0].stocks).toEqual(["500", "500", "0"]);
    expect(() => game.state(world, "cancel", cancel)).toThrow();
    expect(colony(world).history).toHaveLength(1);
  });

  test("arrondis et fractions indépendants du nombre de consultations", () => {
    const interrupted = create();
    const direct = create();
    build(interrupted);
    build(direct);
    for (let index = 0; index < 51; index++) {wall += 739; colony(interrupted);}
    expect(colony(interrupted).stocks).toEqual(colony(direct).stocks);
    const q = game.database.db.select().from(colonies).orderBy(colonies.id).all();
    expect(q[0].stocks).toEqual(q[1].stocks);
  });

  test("production modulable et saturation du stockage", () => {
    const world = create();
    build(world);
    game.state(world, "advance", {seconds: 36});
    const adjusted = game.state(world, "production", {colony: colony(world).id, building: "foundry", percent: 0});
    expect(adjusted.colonies[0].hourly).toEqual(["30", "15", "0"]);
    expect(game.state(world, "advance", {seconds: 3_600_000}).colonies[0].stocks).toEqual(["10000", "10000", "0"]);
  });

  test("console désactivable et génération reproductible", () => {
    const ids = [create({admin: false}), create({admin: false})];
    const [first, second] = ids.map(id => {const {id: _, ...data} = colony(id); return data;});
    expect(first).toEqual(second);
    expect(() => game.state(ids[0], "advance", {seconds: 1})).toThrow("désactivée");
  });

  test("chantiers simultanés et rollback lors d’une commande invalide", () => {
    const world = create();
    const first = build(world);
    const {id: _, ...data} = game.database.db.select().from(colonies).get()!;
    const second = game.database.db.insert(colonies).values({...data, name: "Bellatrix", galaxy: data.galaxy + 1,
      stocks: ["440", "240", "90"]}).returning({id: colonies.id}).get();
    build(world, "foundry", second.id);
    wall += 36_000;
    expect(() => game.state(world, "cancel", {colony: first.id, event: first.construction?.id})).toThrow();
    expect(game.database.db.select().from(events).all().map(row => row.status)).toEqual(["pending", "pending"]);
    expect(game.settleDue()).toEqual([world]);
    expect(game.state(world).colonies.map(item => item.history[0].resolved_ms)).toEqual([36_000, 36_000]);
  });

  test("copie SQLite cohérente et réouverture des échéances", async () => {
    const world = create();
    build(world);
    const archived = join(directory, "archive.sqlite3");
    await backup(game.database.sqlite, archived);
    const connection = new DatabaseSync(archived, {readOnly: true});
    try { expect(connection.prepare("PRAGMA user_version").get()?.user_version).toBe(schemaVersion); }
    finally { connection.close(); }
    const restored = new Game(archived, () => wall);
    try {expect(restored.state(world).colonies[0].construction?.payload.cost).toEqual(["60", "15", "0"]);}
    finally {restored.close();}
  });

  test("migration 001 conserve les fractions et ancre la production à l’ancien temps simulé", () => {
    const previous = join(directory, "ancien.sqlite3");
    const sqlite = new DatabaseSync(previous);
    try {
      sqlite.exec(readFileSync("packages/database/migrations/001_initial.sql", "utf8"));
      sqlite.exec("PRAGMA user_version=1");
      sqlite.prepare(`INSERT INTO universe(id,name,seed,rule_version,mode,settings,simulated_ms,wall_ms)
        VALUES(1,'Archives','altair',1,'standard',?,36000,?)`).run(JSON.stringify(settingsFor("standard", {})), wall);
      sqlite.prepare(`INSERT INTO colony(id,universe_id,name,galaxy,system,position,temperature,diameter,fields,levels,stocks,percentages)
        VALUES(1,1,'Aster',1,1,1,0,10000,150,'{}','["881/2","240","90"]','{}')`).run();
    } finally { sqlite.close(); }
    const migrated = new Game(previous, () => wall);
    try {
      expect(migrated.state(1).colonies[0].stocks[0]).toBe("440");
      expect(migrated.state(1).research).toEqual({version: 1, levels: {}, planned_levels: {},
        active: null, queued: [], history: [], total: ["0", "0", "0"]});
      expect(migrated.state(1).fleet).toEqual({version: 1, limit: 2, active: [], history: [], raids: [], raid_history: []});
      expect(migrated.state(1).colonies[0].ships).toEqual({});
      expect(migrated.database.db.select().from(colonies).get()?.stocks[0]).toBe("881/2");
      expect(migrated.database.db.select().from(colonies).get()?.last_ms).toBe(36_000);
      wall += 50_000;
      expect(migrated.state(1).colonies[0].stocks[0]).toBe("441");
    } finally { migrated.close(); }
  });

  test("recherche d’univers, débit unique, annulation et règlement hors ligne", () => {
    const world = create({research_speed: 4, economy_speed: 10});
    const {id} = colony(world);
    const command = {colony: id, technology: "optics", level: 1};
    expect(() => game.state(world, "research", command)).toThrow(/Laboratoire/);
    expect(game.state(world).research.levels).toEqual({});
    game.database.db.update(colonies).set({stocks: ["500", "500", "200"]}).where(eq(colonies.id, id)).run();
    const lab = build(world, "institute").construction!;
    wall += lab.due_ms;
    const before = colony(world).stocks;
    const study = game.state(world, "research", command);
    expect(study.research.active).toMatchObject({technology: "optics", cost: ["200", "100", "0"]});
    const active = study.research.active!;
    expect(active.due_ms - active.start_ms).toBe(150_000);
    expect(study.colonies[0].stocks).toEqual(before.map((stock, index) => String(BigInt(stock) - BigInt(active.cost[index]))));
    expect(() => game.state(world, "research", command)).toThrow(/niveau a changé/);
    const cancel = {colony: id, event: active.id};
    expect(game.state(world, "cancelResearch", cancel).colonies[0].stocks).toEqual(before);
    expect(() => game.state(world, "cancelResearch", cancel)).toThrow(/plus disponible/);
    const restarted = game.state(world, "research", command).research.active!;
    expect(restarted.id).not.toBe(active.id);
    expect(game.nextWake()).toBe(150_000);
    wall += 150_000;
    restart();
    const finished = game.state(world);
    expect(finished.research.levels).toEqual({optics: 1});
    expect(finished.research.active).toBeNull();
    expect(finished.research.history.map(job => job.status)).toEqual(["completed", "cancelled"]);
    expect(finished.colonies[0].research_offers.find(item => item.id === "optics")?.cost).toEqual(["400", "200", "0"]);
    expect(() => game.state(world, "research", command)).toThrow(/niveau a changé/);
    expect(game.state(world).research.history).toEqual(finished.research.history);
  });

  test("les niveaux de recherche prévus débloquent les dépendances et la file reprend hors ligne", () => {
    const world = create({research_speed: 1000});
    const id = colony(world).id;
    game.database.db.update(colonies).set({levels: {institute: 3}, stocks: ["5000", "5000", "5000"]}).where(eq(colonies.id, id)).run();
    const add = (technology: string, level: number) => game.state(world, "research", {colony: id, technology, level});
    const remove = (event: number) => game.state(world, "cancelQueuedResearch", {colony: id, event});
    const active = add("optics", 1);
    expect(() => add("ions", 1)).toThrow(/Prérequis incomplets/);
    add("optics", 2);
    const planned = add("ions", 1);
    expect(planned.research.levels).toEqual({});
    expect(planned.research.planned_levels).toEqual({optics: 2, ions: 1});
    expect(planned.research.queued.map(({technology, level}) => [technology, level])).toEqual([["optics", 2], ["ions", 1]]);
    expect(planned.research.total).toEqual(["1600", "600", "100"]);
    expect(planned.colonies[0].stocks).toEqual(active.colonies[0].stocks);
    const [optics, ions] = planned.research.queued;
    expect(remove(optics.id).research.queued[0]).toMatchObject({technology: "ions", start_ms: null, warning: "Prérequis incomplets."});
    expect(() => remove(optics.id)).toThrow(/plus en attente/);
    expect(remove(ions.id).colonies[0].stocks).toEqual(active.colonies[0].stocks);
    add("optics", 2);
    add("ions", 1);
    restart();
    wall += 3_400;
    expect(game.settleDue()).toEqual([world]);
    const after = game.state(world);
    expect(after.research.levels).toEqual({optics: 2, ions: 1});
    expect(after.research.active).toBeNull();
    expect(after.research.queued).toHaveLength(0);
    expect(after.research.history.map(({technology, level, resolved_ms}) => [technology, level, resolved_ms]))
      .toEqual([["ions", 1, 3400], ["optics", 2, 2000], ["optics", 1, 1000]]);
    expect(after.colonies[0].stocks).toEqual(["3400", "4400", "4900"]);
  });

  test("attend le financement de la tête de file, réveille le Worker et ne débite qu’au départ", () => {
    const world = create();
    const id = colony(world).id;
    game.database.db.update(colonies).set({levels: {institute: 1}, stocks: ["199", "300", "0"]}).where(eq(colonies.id, id)).run();
    const order = game.state(world, "research", {colony: id, technology: "optics", level: 1});
    expect(order.research.active).toBeNull();
    expect(order.research.queued[0]).toMatchObject({start_ms: 120_000, cost: ["200", "100", "0"]});
    expect(order.colonies[0].stocks).toEqual(["199", "300", "0"]);
    const absent = game.state(world, "cancelQueuedResearch", {colony: id, event: order.research.queued[0].id});
    expect(absent.colonies[0].stocks).toEqual(order.colonies[0].stocks);
    game.state(world, "research", {colony: id, technology: "optics", level: 1});
    expect(game.nextWake()).toBe(120_000);
    restart();
    wall += 120_000;
    expect(game.settleDue()).toEqual([world]);
    const started = game.state(world);
    expect(started.research.active?.start_ms).toBe(120_000);
    expect(started.research.queued).toHaveLength(0);
    expect(started.colonies[0].stocks).toEqual(["0", "200", "0"]);
    expect(game.settleDue()).toEqual([]);
  });

  test("la file de recherche accepte dix ordres au total, puis recalcule les niveaux après un retrait", () => {
    const world = create({storage: 100});
    const id = colony(world).id;
    game.database.db.update(colonies).set({levels: {institute: 1}, stocks: ["500000", "500000", "0"]}).where(eq(colonies.id, id)).run();
    const add = (level: number) => game.state(world, "research", {colony: id, technology: "optics", level});
    for (let level = 1; level <= 10; level++) add(level);
    expect(() => add(11)).toThrow(/file de recherche est pleine/);
    const active = game.state(world).research.active!;
    const after = game.state(world, "cancelResearch", {colony: id, event: active.id});
    expect(after.research.active).toMatchObject({level: 1, cost: active.cost});
    expect(after.research.queued.map(job => job.level)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(after.colonies[0].stocks).toEqual(["499800", "499900", "0"]);
  });

  test("deux têtes de file financées au même instant ne débitent pas deux fois les mêmes réserves", () => {
    const world = create({overrides: {foundry: {cost: "3.34"}}});
    const id = colony(world).id;
    game.database.db.update(colonies).set({levels: {institute: 1}, stocks: ["199", "500", "0"]}).where(eq(colonies.id, id)).run();
    const study = game.state(world, "research", {colony: id, technology: "optics", level: 1});
    expect(study.research.queued[0].start_ms).toBe(120_000);
    expect(build(world).queued[0].start_ms).toBe(120_000);
    wall += 120_000;
    const after = game.state(world);
    expect(after.colonies[0].construction?.payload.cost[0]).toBe("200");
    expect(after.research.active).toBeNull();
    expect(after.research.queued[0].start_ms).toBeGreaterThan(120_000);
    expect(after.colonies[0].stocks[0]).toBe("0");
  });

  test("le relais compte les instituts admissibles et le bonus économique débute à l’échéance", () => {
    const world = create();
    const home = colony(world);
    const db = game.database.db;
    db.update(universes).set({research_levels: {relay: 2, ions: 3, induction: 5}}).where(eq(universes.id, world)).run();
    db.update(colonies).set({levels: {institute: 5}, stocks: ["5000", "5000", "5000"]}).where(eq(colonies.id, home.id)).run();
    const [{id: satellite}] = db.insert(colonies).values([9, 6, 4].map((level, index) => ({
      universe_id: world, name: "Annexe", galaxy: home.galaxy, system: home.system,
      position: (home.position + index) % 15 + 1, temperature: 0, diameter: 10_000, fields: 150,
      levels: {institute: level, foundry: 1, array: 1}, stocks: ["0", "0", "0"], percentages: {},
    }))).returning({id: colonies.id}).all();
    const state = game.state(world);
    expect(state.colonies[0].research_offers.find(item => item.id === "catalysis")).toMatchObject({lab_level: 20, reason: null});
    const originRate = state.colonies.find(item => item.id === satellite)!.resource_details[0].per_hour;
    const active = game.state(world, "research", {colony: home.id, technology: "catalysis", level: 1}).research.active!;
    wall += active.due_ms;
    expect(game.settleDue()).toEqual([world]);
    let remote = game.state(world).colonies.find(item => item.id === satellite)!;
    expect(remote.stocks[0]).toBe(String(BigInt(originRate) * BigInt(active.due_ms) / BigInt(HOUR)));
    expect(remote.resource_details[0].per_hour).toBe("6333/100");
    wall += HOUR;
    remote = game.state(world).colonies.find(item => item.id === satellite)!;
    expect(remote.stocks[0]).toBe(String((BigInt(originRate) * BigInt(active.due_ms) * 100n + 6333n * BigInt(HOUR))
      / (100n * BigInt(HOUR))));
    expect(game.settleDue()).toEqual([]);
  });

  test("la gravimétrie vérifie les niveaux et la puissance nette sans débiter les stocks", () => {
    const world = create({power_output: 1000});
    const {id} = colony(world);
    const db = game.database.db;
    db.update(colonies).set({levels: {institute: 10, array: 1}}).where(eq(colonies.id, id)).run();
    const command = {colony: id, technology: "gravimetry", level: 1};
    expect(() => game.state(world, "research", command)).toThrow(/Prérequis/);
    db.update(universes).set({research_levels: {manifold: 5, induction: 8}}).where(eq(universes.id, world)).run();
    expect(() => game.state(world, "research", command)).toThrow(/Puissance nette/);
    db.update(colonies).set({levels: {institute: 10, array: 8}}).where(eq(colonies.id, id)).run();
    const stocks = colony(world).stocks;
    const started = game.state(world, "research", command);
    expect(started.colonies[0].stocks).toEqual(stocks);
    expect(started.research.active?.due_ms).toBe(1000);
    wall += 1000;
    const next = colony(world).research_offers.find(item => item.id === "gravimetry");
    expect(next).toMatchObject({level: 2, power: "900000", reason: "Puissance nette insuffisante."});
  });

  test("un chantier démarré à l’échéance d’une recherche utilise le prix mis à jour", () => {
    const world = create({research_speed: 350, construction_speed: 9});
    const {id} = colony(world);
    const db = game.database.db;
    db.update(universes).set({research_levels: {optics: 2}}).where(eq(universes.id, world)).run();
    db.update(colonies).set({levels: {institute: 3}, stocks: ["5000", "5000", "5000"]}).where(eq(colonies.id, id)).run();
    const active = game.state(world, "research", {colony: id, technology: "ions", level: 1}).research.active!;
    const construction = build(world).construction!;
    expect(active.due_ms).toBe(construction.due_ms);
    expect(active.id).toBeLessThan(construction.id);
    const queued = game.state(world, "demolish", {colony: id, building: "foundry", level: 0}).colonies[0].queued[0];
    expect(queued.cost).toEqual(["40", "10", "0"]);
    wall += 4000;
    expect(game.settleDue()).toEqual([world]);
    const after = game.state(world);
    expect(after.research.levels.ions).toBe(1);
    expect(after.colonies[0].history[0].resolved_ms).toBe(active.due_ms);
    expect(after.colonies[0].construction).toMatchObject({start_ms: active.due_ms, payload: {cost: ["38", "9", "0"]}});
  });

  test("le réveil d’un chantier ne met pas à jour 3 000 colonies sans événement", () => {
    const world = create({systems: 9999});
    const initial = build(world);
    const db = game.database.db;
    db.transaction(() => {
      for (let offset = 0; offset < 3000; offset += 500) {
        db.insert(colonies).values(Array.from({length: 500}, (_, index) => ({
          universe_id: world, name: "Colonie témoin", galaxy: initial.galaxy === 1 ? 2 : 1,
          system: 6000 + offset + index, position: 1,
          temperature: 0, diameter: 10_000, fields: 150, levels: {}, stocks: ["440", "240", "90"], percentages: {},
        }))).run();
      }
    });
    wall += 36_000;
    expect(game.settleDue()).toEqual([world]);
    const changed = game.database.sqlite.prepare("SELECT id,last_ms FROM colony WHERE last_ms > 0").all();
    expect(changed.map(({id, last_ms}) => [Number(id), Number(last_ms)])).toEqual([[initial.id, 36_000]]);
  });

  test("file de dix, coût cumulé, retrait et recalcul des niveaux", () => {
    const world = create();
    const id = colony(world).id;
    for (let level = 1; level <= 10; level++) game.state(world, "build", {colony: id, building: "foundry", level});
    const full = colony(world);
    expect(full.queued).toHaveLength(9);
    const total = Array.from({length: 10}, (_, index) =>
      constructionCost(foundry, index + 1, settingsFor("standard", {}))[0]).reduce((a, b) => a + b, 0n);
    expect(full.construction_total[0]).toBe(String(total));
    expect(full.buildings[0].reason).toMatch(/pleine/);
    expect(() => game.state(world, "build", {colony: id, building: "foundry", level: 11})).toThrow("pleine");
    const updated = game.state(world, "cancelQueued", {colony: id, event: full.queued[0].id}).colonies[0];
    expect(updated.queued[0].level).toBe(2);
    expect(updated.stocks).toEqual(full.stocks);
    expect(updated.construction_total[0]).toBe(String(total - constructionCost(foundry, 10, settingsFor("standard", {}))[0]));
  });

  test("projection exacte, alerte de pénurie et reprise automatique hors ligne", () => {
    const world = create();
    const id = colony(world).id;
    for (let level = 1; level <= 5; level++) game.state(world, "build", {colony: id, building: "foundry", level});
    const waiting = colony(world);
    expect(waiting.construction_total).toEqual(["790", "195", "0"]);
    expect(waiting.queued.map(job => job.start_ms)).toEqual([36_000, 81_000, 137_250, 34_800_000]);
    expect(waiting.queued[0].warning).toBeNull();
    expect(waiting.queued[3].warning).toMatch(/insuffisantes/);
    wall += 207_563;
    expect(game.settleDue()).toEqual([world]);
    expect(colony(world).levels.foundry).toBe(4);
    expect(colony(world).construction).toBeNull();
    expect(game.nextWake()).toBe(34_800_000 - 207_563);
    wall += 34_800_000 - 207_563;
    restart();
    game.checkpoint();
    expect(colony(world).construction?.payload).toMatchObject({level: 5, cost: ["303", "75", "0"]});
    expect(colony(world).stocks[0]).toBe("0");
    expect(colony(world).queued).toHaveLength(0);
  });

  test("galaxie bornée et position de la planète active", () => {
    const world = create({galaxies: 3, systems: 40, positions: 12});
    const home = colony(world);
    expect(game.galaxy(world, home.galaxy, home.system)).toMatchObject({
      positions: 12, colonies: [{id: home.id, name: home.name, position: home.position}],
    });
    const other = home.galaxy === 3 ? 1 : 3;
    expect(game.galaxy(world, other, 40)).toEqual({galaxy: other, system: 40, positions: 12, colonies: [], rivals: []});
    expect(() => game.galaxy(world, 4, 1)).toThrow("Galaxie");
    expect(() => game.galaxy(world, 1, 41)).toThrow("Système");
  });

  test("détails des réserves exacts et bastions spécialisés", () => {
    const world = create();
    const initial = colony(world);
    expect(initial.resource_details[0]).toEqual({per_hour: "30", per_minute: "1/2", full_in_ms: 1_140_000_000});
    expect(initial.resource_details[2]).toEqual({per_hour: "0", per_minute: "0", full_in_ms: null});
    const db = game.database.db;
    db.update(colonies).set({stocks: ["10000", "1000", "0"]}).where(eq(colonies.id, initial.id)).run();
    expect(colony(world).resource_details[0].full_in_ms).toBe(0);
    build(world, "alloy_vault");
    game.state(world, "advance", {seconds: 58});
    expect(colony(world).capacity).toEqual(["20000", "10000", "10000"]);
    expect(colony(world).buildings.find(item => item.id === "alloy_vault")?.cost).toEqual(["2000", "0", "0"]);
  });

  test("bastion finançable à tous les niveaux, même avec des coefficients personnalisés", () => {
    const settings = settingsFor("custom", {building_cost: 1000, storage: "0.001"});
    const vault = currentRules.buildings.find(building => building.id === "alloy_vault")!;
    for (let level = 0; level < vault.maxLevel; level++) {
      const capacity = storageCapacity(currentRules, settings, {alloy_vault: level})[0];
      expect(capacity).toBeGreaterThanOrEqual(constructionCost(vault, level + 1, settings)[0]);
    }
    expect(storageCapacity(currentRules, settingsFor("standard", {}),
      {alloy_vault: 5, silica_vault: 5, volatile_vault: 5})).toEqual([255000n, 255000n, 255000n]);
  });

  test("explication d’un plafond trop bas et prise en compte du bastion déjà planifié", () => {
    const world = create();
    const id = colony(world).id;
    game.database.db.update(colonies).set({stocks: ["3000", "5000", "0"], levels: {array: 13}})
      .where(eq(colonies.id, id)).run();
    const offer = () => colony(world).buildings.find(item => item.id === "array")!;
    expect(offer().reason).toMatch(/Stockage insuffisant en alliage/);
    expect(() => game.state(world, "build", {colony: id, building: "array", level: 14})).toThrow("Stockage insuffisant");
    build(world, "alloy_vault");
    expect(offer().reason).toBeNull();
    expect(game.state(world, "build", {colony: id, building: "array", level: 14}).colonies[0].queued).toHaveLength(1);
  });

  test("fusion nourrie, épuisement du stock et production intégrée par phase", () => {
    const world = create();
    const id = colony(world).id;
    expect(() => build(world, "fusion")).toThrow("Prérequis");
    const db = game.database.db;
    db.update(colonies).set({stocks: ["500", "500", "1"], levels: {fusion: 1, foundry: 1}})
      .where(eq(colonies.id, id)).run();
    const running = colony(world);
    expect(running.power.generated).toBe("31");
    expect(running.resource_details[2].per_hour).toBe("-11");
    expect(running.resource_details[2].full_in_ms).toBeNull();
    game.state(world, "advance", {seconds: 3600});
    const exhausted = colony(world);
    expect(exhausted.stocks).toEqual(["533", "515", "0"]);
    expect(exhausted.hourly).toEqual(["30", "15", "0"]);
    expect(exhausted.power.generated).toBe("0");
    expect(db.select().from(colonies).get()?.stocks[0]).toBe("533");
  });

  test("fusion à vide alimentée par une mine active et pénurie prévue pour la file", () => {
    const world = create();
    const site = colony(world);
    const steady = economy(currentRules, settingsFor("standard", {}), {position: 1, temperature: 30},
      {fusion: 1, cryopump: 1}, {cryopump: 25}, false);
    expect(steady.generated.toString()).toBe("1023/100");
    expect(steady.hourly[2].toString()).toBe("0");
    game.database.db.update(colonies).set({stocks: ["499", "500", "100"], levels: {fusion: 1}})
      .where(eq(colonies.id, site.id)).run();
    const scheduled = game.state(world, "demolish", {colony: site.id, building: "fusion", level: 0}).colonies[0];
    expect(scheduled.construction).toBeNull();
    expect(scheduled.queued[0].start_ms).toBeNull();
    const adjusted = game.state(world, "production", {colony: site.id, building: "fusion", percent: 0}).colonies[0];
    expect(adjusted.queued[0].start_ms).toBe(120_000);
    game.state(world, "advance", {seconds: 120});
    expect(colony(world).construction?.payload.operation).toBe("demolish");
  });

  test("démolition dans la file, remboursement et conservation d’un stock au-delà du nouveau plafond", () => {
    const world = create();
    const id = colony(world).id;
    const db = game.database.db;
    db.update(colonies).set({stocks: ["12500", "500", "10"], levels: {alloy_vault: 1, vault: 1}})
      .where(eq(colonies.id, id)).run();
    expect(colony(world).capacity).toEqual(["22500", "11800", "11200"]);
    expect(() => game.state(world, "build", {colony: id, building: "vault", level: 2})).toThrow("spécialisés");
    const input = {colony: id, building: "vault", level: 0};
    const demolition = game.state(world, "demolish", input).colonies[0];
    expect(demolition.construction?.payload).toMatchObject({operation: "demolish", cost: ["91", "37", "10"]});
    const refunded = game.state(world, "cancel", {colony: id, event: demolition.construction?.id}).colonies[0];
    expect(refunded.stocks).toEqual(["12500", "500", "10"]);
    game.state(world, "demolish", input);
    game.state(world, "demolish", {colony: id, building: "alloy_vault", level: 0});
    expect(colony(world).queued[0].operation).toBe("demolish");
    const finished = game.state(world, "advance", {seconds: 116}).colonies[0];
    expect(finished.capacity).toEqual(["10000", "10000", "10000"]);
    expect(finished.levels).toEqual({});
    expect(BigInt(finished.stocks[0])).toBeGreaterThan(10_000n);
  });
});
