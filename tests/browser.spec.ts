import { expect, test } from "@playwright/test";

test("crée un univers, annule un chantier, construit et retrouve le journal", async ({page}, testInfo) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    if (!request.url().startsWith("http://127.0.0.1:18765/")) external.push(request.url());
  });
  await page.goto("/#setup");
  await page.getByLabel("Nom", {exact: true}).fill("Banc orbital");
  await page.getByRole("button", {name: "Créer l’univers"}).click();
  await expect(page.getByRole("heading", {name: "Aster", exact: true})).toBeVisible();
  await page.screenshot({path: testInfo.outputPath("vue-orbitale.png")});
  await page.getByRole("link", {name: "Console"}).click();
  await page.getByLabel("Pause", {exact: true}).check();
  await page.getByRole("button", {name: "Appliquer"}).click();
  await expect(page.getByText("En pause", {exact: false})).toBeVisible();

  await page.getByRole("link", {name: "Industrie", exact: true}).click();
  const first = page.getByRole("button", {name: "Construire Fonderie orbitale niveau 1"});
  const reserves = page.getByRole("banner", {name: "Réserves de la colonie"});
  await expect(reserves.getByText("440", {exact: true})).toBeVisible();
  await first.click();
  await expect(page.getByText("Niveau 1 en construction")).toBeVisible();
  await expect(reserves.getByText("345", {exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Annuler"}).click();
  await expect(reserves.getByText("440", {exact: true})).toBeVisible();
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
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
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
  await page.getByLabel("Activer la console").uncheck();
  await page.getByRole("button", {name: "Créer l’univers"}).click();
  await expect(page.getByRole("heading", {name: "Aster", exact: true})).toBeVisible();
  await expect(page.getByRole("link", {name: "Console"})).toHaveCount(0);
  const id = Number(await page.getByLabel("Univers", {exact: true}).inputValue());
  await page.getByRole("link", {name: "Industrie", exact: true}).click();
  await page.getByRole("button", {name: "Construire Fonderie orbitale niveau 1"}).click();
  await expect(page.getByText("Niveau 1 en construction")).toBeVisible();
  await expect(page.getByRole("button", {name: "Construire Fonderie orbitale niveau 2"})).toBeVisible({timeout: 4800});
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
  expect(snapshot.colonies[0].stocks).toEqual(["345", "210", "90"]);
});
