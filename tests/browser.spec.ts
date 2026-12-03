import { expect, test } from "@playwright/test";
import type { GalaxySystem, Snapshot } from "../packages/shared/index.js";

test("fabrique un éclaireur, rappelle une flotte puis espionne depuis la galaxie", async ({page, request}, testInfo) => {
  const created = await request.post("/api/universes", {data: {name: "Banc de flotte", seed: "fleet-e2e", mode: "custom",
    settings: {economy_speed: "100", admin: true, galaxies: 1, systems: 2, positions: 8, bot_count: 2, bot_attacks: false}}});
  expect(created.status()).toBe(201);
  const {id} = await created.json();
  const path = `/api/universes/${id}`;
  const initial: Snapshot = await (await request.get(path)).json();
  const home = initial.colonies[0];
  const action = async (name: string, data: Record<string, unknown>) => {
    const response = await request.post(`${path}/${name}`, {data});
    expect(response.ok(), await response.text()).toBeTruthy();
  };
  await action("clock", {paused: true, rate: 1});
  await action("build", {colony: home.id, building: "array", level: 1});
  await action("build", {colony: home.id, building: "foundry", level: 1});
  await action("build", {colony: home.id, building: "cryopump", level: 1});
  await action("advance", {seconds: 7200});
  await action("build", {colony: home.id, building: "fabricator", level: 1});
  await action("advance", {seconds: 2});
  await page.addInitScript(world => localStorage.setItem("perigee-universe", String(world)), id);
  await page.goto("/#installations");
  const operations = page.getByRole("navigation", {name: "Raccourcis orbitaux"});
  const idleFleet = operations.getByRole("link", {name: "Aucun mouvement de flotte"});
  await expect(idleFleet).toBeVisible();
  await expect(operations).toBeVisible();
  const reserves = await page.getByRole("banner", {name: "Réserves de la colonie"}).boundingBox();
  const shortcuts = await operations.boundingBox();
  expect(shortcuts?.y).toBe((reserves?.y ?? 0) + (reserves?.height ?? 0));
  await operations.getByRole("link", {name: "Historique des chantiers"}).click();
  await expect(page).toHaveURL(/#journal$/);
  await page.getByRole("link", {name: "Installations", exact: true}).click();
  await page.getByRole("button", {name: /Chantier spatial · niveau/}).click();
  const detail = page.getByRole("article").filter({has: page.getByRole("heading", {name: "Chantier spatial"})});
  await expect(detail.locator("img")).toHaveJSProperty("complete", true);
  expect(await detail.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", {name: "Construire Chantier spatial niveau 1"}).click();
  await expect(page.getByText("Niveau 1 en construction")).toBeVisible();
  await action("advance", {seconds: 2});
  await page.getByRole("link", {name: "Chantier spatial", exact: true}).click();
  await expect(page.getByText("Relève les sites orbitaux")).toBeVisible();
  await expect(page.locator(".fleet-catalog img")).toHaveJSProperty("complete", true);
  await page.getByRole("button", {name: "Fabriquer le lot"}).click();
  await expect(page.getByText("1 × Éclaireur orbital")).toBeVisible();
  await page.screenshot({path: testInfo.outputPath("chantier-spatial.png")});
  await action("advance", {seconds: 2});
  await expect(page.getByText("Aucun lot en fabrication.")).toBeVisible();
  await page.getByRole("button", {name: /Satellite solaire/}).click();
  await expect(page.getByText("d’énergie par satellite", {exact: false})).toBeVisible();
  await expect(page.locator(".fleet-catalog img")).toHaveAttribute("src", "/media/assets/ships/solar_satellite.webp");
  await expect.poll(() => page.locator(".fleet-catalog img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", {name: "Fabriquer le lot"}).click();
  await expect(page.getByText("1 × Satellite solaire")).toBeVisible();
  await action("advance", {seconds: 2});
  await expect(page.getByText("1 en orbite", {exact: false})).toBeVisible();
  await operations.getByRole("link", {name: "Carte des systèmes"}).click();
  const position = home.position % 8 + 1;
  await page.getByRole("button", {name: `Tracer une route vers la position ${position}`}).click();
  await expect(page.getByLabel("Position", {exact: true})).toHaveValue(String(position));
  await page.getByLabel("Éclaireur orbital", {exact: true}).fill("1");
  await expect(page.getByText("Volatils à réserver")).toBeVisible();
  await page.getByRole("button", {name: "Lancer la flotte"}).click();
  await expect(page.getByText("1 / 2 créneaux occupés")).toBeVisible();
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  const activeFleet = operations.getByRole("link", {name: "1 mouvement de flotte"});
  await expect(activeFleet).toBeVisible();
  await activeFleet.click();
  await expect(activeFleet).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({path: testInfo.outputPath("flotte-mobile.png"), fullPage: true});
  await page.getByRole("button", {name: "Rappeler"}).click();
  await expect(page.getByText("Flotte rappelée.")).toBeVisible();
  await action("advance", {seconds: 1});
  await page.reload();
  await expect(page.getByText("0 / 2 créneaux occupés")).toBeVisible();
  await expect(idleFleet).toBeVisible();
  await expect(page.getByText("Flotte rappelée.")).toBeVisible();
  await expect(page.getByLabel("Éclaireur orbital", {exact: true})).toBeEnabled();

  await operations.getByRole("link", {name: "Carte des systèmes"}).click();
  const system = home.system % 2 + 1;
  const observed: GalaxySystem = await (await request.get(`${path}/galaxy/1/${system}`)).json();
  const rival = observed.rivals[0];
  await page.getByLabel("Système", {exact: true}).fill(String(system));
  await page.getByRole("button", {name: "Aller", exact: true}).click();
  await expect(page.getByText(rival.faction, {exact: true})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({path: testInfo.outputPath("galaxie-rivale.png"), fullPage: true});
  await page.getByRole("button", {name: `Espionner la position ${rival.position}`}).click();
  await expect(page.getByLabel("Mission")).toHaveValue("spy");
  await expect(page.getByLabel("Position", {exact: true})).toHaveValue(String(rival.position));
  await expect(page.getByLabel("Éclaireur orbital", {exact: true})).toHaveValue("1");
  await page.getByRole("button", {name: "Lancer la flotte"}).click();
  await expect(activeFleet).toBeVisible();
  const inFlight: Snapshot = await (await request.get(path)).json();
  await action("advance", {seconds: Math.ceil(inFlight.fleet.active[0].leg_ms * 2 / 1000)});
  await expect(page.getByText(`Rapport d’espionnage · ${rival.faction}.`)).toBeVisible();
  await page.reload();
  await page.getByText("Détails du rapport", {exact: true}).click();
  await expect(page.getByRole("list", {name: "Réserves estimées"})).toBeVisible();
});

test("crée un univers, annule un chantier, construit et retrouve le journal", async ({page}, testInfo) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (!request.url().startsWith("http://127.0.0.1:18765/")) external.push(request.url());
  });
  await page.goto("/#setup");
  await page.getByLabel("Nom", {exact: true}).fill("Banc orbital");
  await page.getByLabel("Graine", {exact: true}).fill("altair");
  await page.getByRole("button", {name: "Créer l’univers"}).click();
  await expect(page.getByRole("heading", {name: "Aster", exact: true})).toBeVisible();
  await page.screenshot({path: testInfo.outputPath("vue-orbitale.png")});
  await page.getByRole("link", {name: "Console"}).click();
  await page.getByLabel("Pause", {exact: true}).check();
  await page.getByRole("button", {name: "Appliquer"}).click();
  await expect(page.getByText("En pause", {exact: false})).toBeVisible();

  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  const foundryTile = page.getByRole("button", {name: /Fonderie d’alliages · niveau/});
  await expect(page.locator(".building-landscape img")).toHaveJSProperty("complete", true);
  expect(await page.locator(".building-landscape img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await foundryTile.press("Enter");
  await expect(foundryTile).toHaveAttribute("aria-pressed", "true");
  const first = page.getByRole("button", {name: "Construire Fonderie d’alliages niveau 1"});
  const foundry = page.getByRole("article").filter({has: page.getByRole("heading", {name: "Fonderie d’alliages"})});
  await expect(foundry.locator("img")).toHaveAttribute("src", "/media/assets/buildings/foundry.webp");
  await expect(foundry.getByRole("heading")).toBeFocused();
  const gains = foundry.getByRole("list", {name: "Gains au prochain niveau"});
  await expect(gains.getByRole("listitem")).toHaveCount(1);
  await expect(gains.getByText("+33", {exact: true})).toBeVisible();
  await expect(gains.locator(".resource-icon.alloy")).toBeVisible();
  await expect(foundry.getByTitle("Énergie après travaux")).toContainText("−11");
  await expect(page.getByRole("heading", {name: "Atelier de construction"})).toHaveCount(0);
  await page.screenshot({path: testInfo.outputPath("ressources.png")});
  await page.keyboard.press("Escape");
  await expect(foundryTile).toBeFocused();
  await expect(foundry).toHaveCount(0);
  await page.getByRole("link", {name: "Installations", exact: true}).click();
  const workshop = page.getByRole("button", {name: /Atelier de construction · niveau/});
  await workshop.click();
  await expect(page.getByRole("heading", {name: "Atelier de construction"})).toBeVisible();
  await expect(page.getByRole("article").locator("img")).toHaveAttribute("src", "/media/assets/facilities/fabricator.webp");
  await expect(page.getByRole("button", {name: "Atelier de microfabrication · niveau 0"}))
    .toHaveAccessibleDescription(/Accélère les chantiers et la fabrication/);
  const expansion = page.getByRole("button", {name: "Complexe d’extension du terrain · niveau 0"});
  await expansion.click();
  await expect(page.getByText("+5 parcelles au prochain niveau")).toBeVisible();
  await expect(page.getByText("d’énergie nette requise", {exact: false})).toBeVisible();
  await expect(page.getByRole("button", {name: "Construire Complexe d’extension du terrain niveau 1"})).toBeDisabled();
  await workshop.click();
  await page.getByRole("button", {name: "Fermer la fiche"}).click();
  await expect(workshop).toBeFocused();
  await expect(page.getByRole("heading", {name: "Fonderie d’alliages"})).toHaveCount(0);
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  const reserves = page.getByRole("banner", {name: "Réserves de la colonie"});
  const stocks = reserves.locator(".reserve-details > div > strong");
  await expect(stocks).toHaveText(["500", "500", "0"]);
  await foundryTile.click();
  await first.click();
  await expect(page.getByText("Niveau 1 en construction")).toBeVisible();
  await expect(stocks.first()).toHaveText("440");
  await page.getByRole("button", {name: "Annuler"}).click();
  await expect(stocks).toHaveText(["500", "500", "0"]);
  await first.click();
  await expect(page.getByText("Niveau 1 en construction")).toBeVisible();

  await page.getByRole("link", {name: "Console"}).click();
  await page.getByLabel("Avance simulée (secondes)").fill("36");
  await page.getByRole("button", {name: "Avancer"}).click();
  await expect(page.getByText(/T\+00:00:(?:3[6-9]|[45][0-9]).*En pause/)).toBeVisible();
  await page.getByRole("link", {name: "Journal"}).click();
  await expect(page.getByText(/Terminé · T\+/)).toBeVisible();
  await expect(page.getByText(/Annulé · T\+/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Terminé · T\+/)).toBeVisible();
  await page.getByRole("link", {name: "Rendements", exact: true}).click();
  await foundryTile.click();
  const slider = page.getByRole("slider");
  await slider.focus();
  await slider.press("Home");
  await page.getByRole("button", {name: "Appliquer"}).click();
  await expect(slider).toHaveValue("0");
  await expect(page.getByRole("button", {name: "Appliquer"})).toBeDisabled();
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  await foundryTile.click();
  await expect(page.getByRole("slider")).toHaveCount(0);
  await expect(foundry.getByTitle("Énergie après travaux")).toHaveCount(0);
  await page.setViewportSize({width: 390, height: 844});
  const portrait = await foundry.locator(".building-portrait").boundingBox();
  const title = await foundry.getByRole("heading").boundingBox();
  expect(portrait!.y + portrait!.height).toBeLessThan(title!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test("détail des réserves au survol et démolition depuis la fiche", async ({page, request}) => {
  const {id} = await (await request.post("/api/universes", {
    data: {name: "Démolition", seed: "stocks"},
  })).json();
  const address = `/api/universes/${id}`;
  const paused = await (await request.post(`${address}/clock`, {data: {paused: true, rate: 1}})).json();
  await page.goto("/#industry");
  await page.getByLabel("Univers", {exact: true}).selectOption(String(id));
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  const reserves = page.getByRole("banner", {name: "Réserves de la colonie"});
  const alloy = reserves.locator('[aria-describedby="reserve-alloy"]');
  await alloy.hover();
  const detail = page.getByRole("tooltip");
  await expect(detail).toContainText("Production / h");
  await expect(detail.getByText("Production / min", {exact: true}).locator("..").locator("dd")).toHaveText("1");
  await expect(detail).toContainText("Capacité maximale");
  await expect(detail).toContainText("Plein dans");
  const vaults = page.getByRole("region", {name: "Stockage"});
  await expect(vaults.getByRole("button", {name: "Entrepôt d’alliage · niveau 0"})).toBeVisible();
  await expect(vaults.getByRole("button", {name: "Entrepôt de silice · niveau 0"})).toBeVisible();
  await expect(vaults.getByRole("button", {name: "Cuves de volatils · niveau 0"})).toBeVisible();
  await expect(page.locator(".building-section > h2")).toHaveText(["Mines", "Stockage", "Énergie"]);
  const reactorTile = page.getByRole("region", {name: "Énergie"}).getByRole("button", {name: "Réacteur de fusion · niveau 0"});
  await expect(reactorTile).toHaveAttribute("data-unavailable", "");
  await expect(reactorTile).toHaveAccessibleDescription("Énergie avec carburant · Prérequis incomplets.");
  await expect(reactorTile.locator("img")).toHaveAttribute("src", "/media/assets/buildings/fusion.thumb.webp");
  await reactorTile.click();
  const reactor = page.getByRole("article", {name: "Réacteur de fusion"});
  await expect(reactor.getByText("−11", {exact: true})).toBeVisible();
  await expect(reactor.locator("img")).toHaveAttribute("src", "/media/assets/buildings/fusion.webp");
  await request.post(`${address}/build`, {
    data: {colony: paused.colonies[0].id, building: "foundry", level: 1},
  });
  await request.post(`${address}/advance`, {data: {seconds: 36}});
  await page.getByRole("button", {name: "Fonderie d’alliages · niveau 1"}).click();
  const foundry = page.getByRole("article").filter({has: page.getByRole("heading", {name: "Fonderie d’alliages"})});
  await foundry.getByText("Démolir un niveau", {exact: true}).click();
  await expect(foundry.getByRole("list", {name: "Coût de démolition"})).toBeVisible();
  await foundry.getByRole("button", {name: "Programmer la démolition"}).click();
  await expect(page.getByText("Démolition vers le niveau 0")).toBeVisible();
  const demolitionProgress = page.getByRole("progressbar", {name: "Fonderie d’alliages · démolition vers le niveau 0"});
  await expect(demolitionProgress).toBeVisible();
  await request.post(`${address}/advance`, {data: {seconds: 36}});
  await expect(foundry.getByText("Niv. 0", {exact: true})).toBeVisible();
  await expect(demolitionProgress).toHaveCount(0);
});

test("configuration personnalisée, arrêt automatique du chantier et WebSocket", async ({page, request}) => {
  const messages: {type: string; universe: number}[] = [];
  page.on("websocket", socket => {
    socket.on("framereceived", frame => messages.push(JSON.parse(String(frame.payload))));
  });
  await page.goto("/#setup");
  await page.getByLabel("Nom", {exact: true}).fill("Univers rapide");
  await page.getByLabel("Profil").selectOption("custom");
  await page.getByLabel("Vitesse générale").fill("10");
  await page.getByLabel("Nombre de rivaux").fill("2");
  await page.getByLabel("Difficulté des rivaux").selectOption("hard");
  await page.getByLabel("Attaques rivales").uncheck();
  await page.getByLabel("Activer la console").uncheck();
  await page.getByRole("button", {name: "Créer l’univers"}).click();
  await expect(page.getByRole("heading", {name: "Aster", exact: true})).toBeVisible();
  await expect(page.getByRole("link", {name: "Console"})).toHaveCount(0);
  const id = Number(await page.getByLabel("Univers", {exact: true}).inputValue());
  const configured: Snapshot = await (await request.get(`/api/universes/${id}`)).json();
  expect(configured.universe.settings).toMatchObject({bot_count: 2, bot_difficulty: "hard", bot_attacks: false});
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  await page.getByRole("button", {name: "Fonderie d’alliages · niveau 0"}).click();
  await page.getByRole("button", {name: "Construire Fonderie d’alliages niveau 1"}).click();
  await expect(page.getByText("Niveau 1 en construction")).toBeVisible();
  await expect(page.getByText("Niveau 1 en construction")).toBeHidden({timeout: 4800});
  await expect(page.getByText("Niv. 1", {exact: true})).toBeVisible();
  expect(messages.filter(message => message.type === "universe.changed" && message.universe === id).length).toBeGreaterThanOrEqual(2);
  expect((await request.post(`/api/universes/${id}/advance`, {data: {seconds: 1}})).status()).toBe(400);
});

test("deux ordres concurrents ne débitent qu’un seul chantier", async ({request}) => {
  const {id} = await (await request.post("/api/universes", {
    data: {name: "Concurrence", seed: "isolement"},
  })).json();
  const url = `/api/universes/${id}`;
  const paused = await (await request.post(`${url}/clock`, {data: {paused: true, rate: 1}})).json();
  const data = {colony: paused.colonies[0].id, building: "foundry", level: 1};
  const responses = await Promise.all([request.post(`${url}/build`, {data}), request.post(`${url}/build`, {data})]);
  expect(responses.map(response => response.status()).sort()).toEqual([200, 400]);
  const snapshot = await (await request.get(url)).json();
  expect(snapshot.colonies[0].stocks).toEqual(["440", "485", "0"]);
});

test("choix de Hubble et multiplicateurs affichés dans la partie", async ({page}) => {
  await page.goto("/#setup");
  await page.getByLabel("Nom", {exact: true}).fill("Mon univers Hubble");
  await page.getByLabel("Préréglage").selectOption("hubble");
  await expect(page.getByText("×20", {exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Créer l’univers"}).click();
  await expect(page.getByRole("heading", {name: "Aster", exact: true})).toBeVisible();
  await expect(page.getByText("0 / 233", {exact: true})).toBeVisible();
  await expect(page.getByText("×0,5", {exact: true})).toBeVisible();
  await expect(page.getByText("×5", {exact: true})).toHaveCount(3);
});

test("enfile plusieurs constructions puis parcourt la galaxie", async ({page, request}, testInfo) => {
  await page.setViewportSize({width: 1280, height: 720});
  const {id} = await (await request.post("/api/universes", {
    data: {name: "Navigation", seed: "secteur", mode: "custom", settings: {galaxies: 3, systems: 25, positions: 12}},
  })).json();
  await request.post(`/api/universes/${id}/clock`, {data: {paused: true, rate: 1}});
  await page.goto("/#industry");
  await page.getByLabel("Univers", {exact: true}).selectOption(String(id));
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  const panel = page.getByRole("complementary", {name: "Planètes"});
  await expect(panel.getByRole("button", {name: /Aster/})).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByText("Emplacement libre")).toHaveCount(3);
  const mines = page.getByRole("region", {name: "Mines"});
  const vaults = page.getByRole("region", {name: "Stockage"});
  await expect(mines.getByText("Produit de l’alliage", {exact: true})).toBeVisible();
  const mineTile = await mines.getByRole("button", {name: "Fonderie d’alliages · niveau 0"}).boundingBox();
  const vaultTile = await vaults.getByRole("button", {name: "Entrepôt d’alliage · niveau 0"}).boundingBox();
  expect(vaultTile!.x).toBe(mineTile!.x);
  expect(vaultTile!.y).toBeGreaterThan(mineTile!.y);
  await mines.getByRole("button", {name: "Construction rapide · Fonderie d’alliages vers le niveau 1"}).click();
  await expect(page.getByRole("article")).toHaveCount(0);
  const progress = mines.getByRole("progressbar", {name: "Fonderie d’alliages · construction vers le niveau 1"});
  await expect(progress).toHaveAttribute("max", "36000");
  await expect(progress).toHaveAttribute("value", "0");
  const progressBounds = await progress.boundingBox();
  const nameBounds = await mines.getByRole("button", {name: "Fonderie d’alliages · niveau 0"}).locator(".tile-label").boundingBox();
  expect(progressBounds!.y + progressBounds!.height).toBeLessThanOrEqual(nameBounds!.y);
  const advance = await request.post(`/api/universes/${id}/advance`, {data: {seconds: 9}});
  expect(advance.ok()).toBe(true);
  await expect(progress).toHaveAttribute("value", "9000");
  await expect(mines.getByText("27 s", {exact: true})).toBeVisible();
  await page.reload();
  await expect(progress).toHaveAttribute("value", "9000");
  await mines.getByRole("button", {name: "Mise en file rapide · Fonderie d’alliages vers le niveau 2"}).click();
  await expect(mines.getByRole("progressbar")).toHaveCount(1);
  await mines.getByRole("button", {name: "Fonderie d’alliages · niveau 0"}).click();
  const minesTop = await mines.evaluate(element => (element as HTMLElement).offsetTop);
  for (let level = 3; level <= 5; level++) {
    await page.getByRole("button", {name: `Ajouter à la file Fonderie d’alliages niveau ${level}`}).click();
  }
  await expect(page.getByRole("heading", {name: /File de construction 5 \/ 10/})).toBeVisible();
  expect(await mines.evaluate(element => (element as HTMLElement).offsetTop)).toBe(minesTop);
  await expect(page.getByRole("list", {name: "Coût total de la file"}).getByText("790")).toBeVisible();
  await expect(page.getByRole("list", {name: "Coût total de la file"}).getByText("195")).toBeVisible();
  await expect(page.getByRole("list", {name: "Chantiers programmés"}).getByRole("img", {name: /Réserves insuffisantes/})).toBeVisible();
  await page.getByRole("button", {name: "Retirer Fonderie d’alliages niveau 5"}).click();
  await expect(page.getByRole("heading", {name: /File de construction 4 \/ 10/})).toBeVisible();
  for (let level = 5; level <= 10; level++) {
    await page.getByRole("button", {name: `Ajouter à la file Fonderie d’alliages niveau ${level}`, exact: true}).click();
  }
  await expect(page.getByRole("heading", {name: /File de construction 10 \/ 10/})).toBeVisible();
  const fullQueue = mines.getByRole("button", {name: "Mise en file rapide · Fonderie d’alliages vers le niveau 11"});
  await expect(fullQueue).toBeDisabled();
  await expect(fullQueue).toHaveCSS("background-image", /repeating-linear-gradient/);
  await expect(mines.getByRole("button", {name: "Fonderie d’alliages · niveau 0"})).toHaveAccessibleDescription("Produit de l’alliage · La file est pleine.");
  const layout = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    viewport: window.innerHeight,
    thumbnail: document.querySelector(".building-tile")?.getBoundingClientRect().width ?? 0,
    portrait: document.querySelector(".building-portrait")?.getBoundingClientRect().width ?? 0,
    sections: [...document.querySelectorAll("main > section")].map(node => [node.querySelector("h2")?.textContent,
      node.getBoundingClientRect().height, node.getBoundingClientRect().width]),
  }));
  await page.screenshot({path: testInfo.outputPath("ressources-compactes.png")});
  expect(layout.height, JSON.stringify(layout.sections)).toBe(layout.viewport);
  expect(layout.thumbnail).toBeGreaterThanOrEqual(90);
  expect(layout.portrait).toBeGreaterThan(2 * layout.thumbnail);
  await page.getByRole("link", {name: "Galaxie", exact: true}).click();
  await expect(page.getByRole("table").getByRole("button", {name: "Aster"})).toBeVisible();
  await page.getByLabel("Galaxie", {exact: true}).fill("3");
  await page.getByLabel("Système", {exact: true}).fill("25");
  await page.getByRole("button", {name: "Aller", exact: true}).click();
  await expect(page.getByRole("heading", {name: "Système [3 : 25]"})).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(13);
  await page.getByRole("button", {name: "Galaxie suivante"}).click();
  await page.getByRole("button", {name: "Système suivant"}).click();
  await expect(page.getByRole("heading", {name: "Système [1 : 1]"})).toBeVisible();
  await page.getByRole("button", {name: "Ma planète", exact: true}).click();
  await expect(page.getByRole("table").getByRole("button", {name: "Aster"})).toBeVisible();
});

test("hachure un chantier sans réserves et le démarre après mise en file", async ({page, request}, testInfo) => {
  const {id} = await (await request.post("/api/universes", {
    data: {name: "Réserves du chantier", seed: "progression"},
  })).json();
  const address = `/api/universes/${id}`;
  const paused = await (await request.post(`${address}/clock`, {data: {paused: true, rate: 1}})).json();
  await page.goto("/#industry");
  await page.getByLabel("Univers", {exact: true}).selectOption(String(id));
  await page.getByRole("link", {name: "Ressources", exact: true}).click();
  const warehouse = page.getByRole("button", {name: "Entrepôt d’alliage · niveau 0"});
  await expect(warehouse).toHaveAccessibleDescription("Stocke l’alliage · Réserves insuffisantes pour démarrer.");
  await expect(warehouse).toHaveAttribute("data-unavailable", "");
  expect(await warehouse.evaluate(element => getComputedStyle(element, "::before").backgroundImage)).toContain("repeating-linear-gradient");
  await warehouse.screenshot({path: testInfo.outputPath("entrepot-hachure.png")});
  const quickAdd = page.getByRole("button", {name: "Mise en file rapide · Entrepôt d’alliage vers le niveau 1"});
  await expect(quickAdd).toBeEnabled();
  await quickAdd.click();
  await expect(page.getByRole("heading", {name: /File de construction 1 \/ 10/})).toBeVisible();
  const queued = await (await request.get(address)).json();
  expect(queued.colonies[0].stocks).toEqual(paused.colonies[0].stocks);
  const [job] = queued.colonies[0].queued;
  expect(job).toMatchObject({building: "alloy_vault", level: 1});
  expect(job.start_ms).toBeGreaterThan(queued.universe.simulated_ms);
  const seconds = Math.ceil((job.start_ms - queued.universe.simulated_ms) / 1000);
  await request.post(`${address}/advance`, {data: {seconds}});
  await expect(page.getByRole("progressbar", {name: "Entrepôt d’alliage · construction vers le niveau 1"})).toBeVisible();
});

test("abrège les stocks et conserve leur valeur exacte au survol", async ({page, request}) => {
  const {id} = await (await request.post("/api/universes", {
    data: {name: "Grands montants", seed: "stocks", mode: "custom",
      settings: {economy_speed: 1000, storage: 1000}},
  })).json();
  await request.post(`/api/universes/${id}/clock`, {data: {paused: true, rate: 1}});
  const snapshot = await (await request.post(`/api/universes/${id}/advance`, {data: {seconds: 125940}})).json();
  const exact = new Intl.NumberFormat("fr-FR").format(BigInt(snapshot.colonies[0].stocks[0]));
  await page.goto("/#industry");
  await page.getByLabel("Univers", {exact: true}).selectOption(String(id));
  const reserve = page.locator('[aria-describedby="reserve-alloy"]');
  await expect(reserve.getByText("1.05M", {exact: true})).toBeVisible();
  await expect(reserve.getByTitle(exact, {exact: true})).toBeVisible();
  await reserve.hover();
  await expect(page.getByRole("tooltip")).toContainText(exact);
});

test("programme une recherche dont deux niveaux préalables sont déjà dans la file", async ({page, request}, testInfo) => {
  const {id} = await (await request.post("/api/universes", {
    data: {name: "File de recherche", seed: "pre-requis", mode: "custom", settings: {economy_speed: 100, research_speed: 100}},
  })).json();
  const path = `/api/universes/${id}`;
  const {colonies: [colony]}: Snapshot = await (await request.get(path)).json();
  const post = async (action: string, data: Record<string, unknown>) => {
    const response = await request.post(`${path}/${action}`, {data});
    expect(response.ok(), await response.text()).toBeTruthy();
  };
  await post("clock", {paused: true, rate: 1});
  await post("build", {colony: colony.id, building: "array", level: 1});
  await post("build", {colony: colony.id, building: "cryopump", level: 1});
  await post("advance", {seconds: 7200});
  for (let level = 1; level <= 3; level++) await post("build", {colony: colony.id, building: "institute", level});
  await post("advance", {seconds: 10});
  await page.addInitScript(world => localStorage.setItem("perigee-universe", String(world)), id);
  await page.goto("/#research");
  await page.getByRole("button", {name: "Démolition ionique", exact: true}).click();
  await expect(page.getByRole("button", {name: "Rechercher le niveau 1"})).toBeDisabled();
  await page.getByRole("button", {name: "Recherche rapide · Optique laser vers le niveau 1"}).click();
  await page.getByRole("button", {name: "Mise en file rapide · Optique laser vers le niveau 2"}).click();
  await expect(page.getByRole("list", {name: "Prérequis"})).toContainText("Programmé");
  await page.getByRole("button", {name: "Ajouter le niveau 1 à la file"}).click();
  const queue = page.getByRole("list", {name: "Recherches programmées"});
  await expect(queue.getByRole("listitem")).toHaveCount(3);
  await expect(queue.getByRole("listitem").nth(2)).toContainText("Démolition ionique");
  await page.getByRole("link", {name: "Vue orbitale"}).click();
  await expect(queue.getByRole("listitem")).toHaveCount(3);
  await page.getByRole("link", {name: "Recherche", exact: true}).click();
  await page.screenshot({path: testInfo.outputPath("file-de-recherche.png"), fullPage: true});
  await post("advance", {seconds: 35});
  await expect(page.getByText("Démolition ionique · niv. 1 · Terminée")).toBeVisible();
  await expect(page.getByRole("heading", {name: "File de recherche 0 / 10"})).toBeVisible();
});

test("construit le laboratoire puis annule et termine une recherche illustrée", async ({page, request}, testInfo) => {
  const {id} = await (await request.post("/api/universes", {
    data: {name: "Institut orbital", seed: "spectre", mode: "custom", settings: {research_speed: 20, economy_speed: 100}},
  })).json();
  const address = `/api/universes/${id}`;
  await request.post(`${address}/clock`, {data: {paused: true, rate: 1}});
  const {colonies: [home]}: Snapshot = await (await request.get(address)).json();
  for (const building of ["array", "cryopump"]) {
    const response = await request.post(`${address}/build`, {data: {colony: home.id, building, level: 1}});
    expect(response.ok(), await response.text()).toBeTruthy();
  }
  await request.post(`${address}/advance`, {data: {seconds: 7200}});
  await page.goto("/#research");
  await page.getByLabel("Univers", {exact: true}).selectOption(String(id));
  await page.getByRole("link", {name: "Recherche", exact: true}).click();
  await expect(page.locator(".research-groups .building-tile")).toHaveCount(16);
  await expect(page.locator(".research-groups .building-tile[data-unavailable]")).toHaveCount(16);
  const optics = page.getByRole("button", {name: "Optique laser", exact: true});
  await expect(optics).toHaveAccessibleDescription("Prévu · batteries laser · Laboratoire de recherche niveau 1 requis.");
  await expect(optics.getByText("Prévu · batteries laser", {exact: true})).toBeVisible();
  expect(await optics.evaluate(element => getComputedStyle(element, "::before").backgroundImage)).toContain("repeating-linear-gradient");
  await optics.click();
  const launch = page.getByRole("button", {name: "Rechercher le niveau 1"});
  await expect(launch).toBeDisabled();
  await page.getByRole("link", {name: /Laboratoire de recherche/}).click();
  await page.getByRole("button", {name: "Laboratoire de recherche · niveau 0", exact: true}).click();
  await page.getByRole("button", {name: "Construire Laboratoire de recherche niveau 1", exact: true}).click();
  await expect(page.getByText("Niveau 1 en construction")).toBeAttached();
  await request.post(`${address}/advance`, {data: {seconds: 1}});

  await page.getByRole("link", {name: "Recherche", exact: true}).click();
  await optics.click();
  await expect(optics).not.toHaveAttribute("data-unavailable");
  const image = page.getByRole("region", {name: "Fiche de recherche"}).locator("img");
  await expect(image).toHaveAttribute("src", "/media/assets/research/optics.webp");
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await launch.click();
  await expect(page.getByRole("progressbar", {name: "Progression de la recherche"})).toBeVisible();
  await page.getByRole("button", {name: "Annuler la recherche"}).click();
  await expect(page.getByText("Optique laser · niv. 1 · Annulée")).toBeVisible();
  await launch.click();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await page.screenshot({path: testInfo.outputPath("recherche.png")});
  await request.post(`${address}/advance`, {data: {seconds: 43}});
  await expect(page.getByText("Optique laser · niv. 1 · Terminée")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Optique laser · niv. 1 · Terminée")).toBeVisible();
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
