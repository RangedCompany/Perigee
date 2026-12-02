import { readFile, readdir } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep } from "node:path";
import fastify from "fastify";
import websocket from "@fastify/websocket";
import { ACTIONS, GameError, integer, MAX_MS, type Action, type Asset } from "../../packages/shared/index.js";
import { Simulation } from "./simulation.js";

export async function makeServer({port, path, token, stop}: {
  port: number; path: string; token: string; stop: () => void;
}) {
  const app = fastify({logger: true, bodyLimit: 65_536});
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const origins = new Set([...hosts].map(host => `http://${host}`));
  const sockets = new Set<import("ws").WebSocket>();
  const publish = (universe: number) => {
    for (const socket of sockets) {
      if (socket.readyState === 1 && socket.bufferedAmount < 64_000) {
        socket.send(JSON.stringify({type: "universe.changed", universe}));
      }
    }
  };
  app.addHook("onRequest", async (request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Content-Security-Policy", "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if (!hosts.has(request.headers.host ?? "")) return reply.code(403).send({error: "Hôte local attendu."});
    const origin = request.headers.origin;
    if (origin && !origins.has(origin)) return reply.code(403).send({error: "Origine locale attendue."});
    if (request.method === "POST" && request.headers["content-type"]?.split(";")[0] !== "application/json") {
      return reply.code(415).send({error: "Un corps JSON est attendu."});
    }
  });
  app.setErrorHandler((error: Error & {statusCode?: number}, request, reply) => {
    if (error instanceof GameError) return reply.code(400).send({error: error.message});
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({error: "Requête invalide."});
    request.log.error(error);
    return reply.code(500).send({error: "Erreur locale. Consultez la console."});
  });
  await app.register(websocket, {options: {maxPayload: 4096}});
  const dist = resolve("apps/client/dist");
  const index = await readFile(resolve(dist, "index.html"));
  app.get("/", async (_request, reply) => reply.type("text/html; charset=utf-8").send(index));
  const staticTypes: Record<string, string> = {js: "text/javascript", css: "text/css"};
  for (const entry of await readdir(resolve(dist, "assets"), {withFileTypes: true})) {
    const type = staticTypes[entry.name.split(".").at(-1) ?? ""];
    if (!entry.isFile() || !type || !/^[\w.-]+$/.test(entry.name)) continue;
    const content = await readFile(resolve(dist, "assets", entry.name));
    app.get(`/assets/${entry.name}`, async (_request, reply) =>
      reply.header("Cache-Control", "public, max-age=31536000, immutable").type(type).send(content));
  }

  const manifest = JSON.parse(await readFile("ASSET_MANIFEST.json", "utf8")) as {assets: Asset[]};
  const routes = new Set<string>();
  for (const asset of manifest.assets) {
    for (const file of [asset.optimized, asset.thumbnail]) {
      const pathInAssets = relative(resolve("assets"), resolve(file));
      if (isAbsolute(pathInAssets) || pathInAssets.startsWith("..") || pathInAssets.split(sep)[0] === "gameforge") {
        throw new GameError("Chemin d’illustration invalide.");
      }
      routes.add(file);
    }
  }
  app.get("/manifest.json", async () => manifest);
  app.get<{Params: {"*": string}}>("/media/*", async (request, reply) => {
    const file = request.params["*"];
    if (!routes.has(file)) return reply.code(404).send();
    const bytes = await readFile(file).catch(() => null);
    if (!bytes) return reply.code(404).send();
    return reply.type("image/webp").send(bytes);
  });

  const simulation = new Simulation(path, publish, error => app.log.error(error));
  try { await simulation.ready; }
  catch (error) { await app.close(); throw error; }
  app.addHook("preClose", async () => { for (const socket of sockets) socket.terminate(); });
  app.addHook("onClose", () => simulation.close());
  app.get("/api/events", {websocket: true}, socket => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
    socket.on("error", () => socket.terminate());
  });
  app.get("/api/universes", async (_request, reply) => reply.header("Cache-Control", "no-store").send(await simulation.list()));
  app.post("/api/universes", async (request, reply) => reply.code(201).send({id: await simulation.create(request.body)}));
  app.get<{Params: {id: string}}>("/api/universes/:id", async (request, reply) =>
    reply.header("Cache-Control", "no-store").send(await simulation.state(integer(Number(request.params.id), 1, MAX_MS, "Univers"))));
  app.get<{Params: {id: string; galaxy: string; system: string}}>("/api/universes/:id/galaxy/:galaxy/:system",
    async (request, reply) => {
      const {id, galaxy, system} = request.params;
      return reply.header("Cache-Control", "no-store").send(await simulation.galaxy(
        integer(Number(id), 1, MAX_MS, "Univers"), Number(galaxy), Number(system)));
    });
  app.post<{Params: {id: string; action: Action}}>("/api/universes/:id/:action", async (request, reply) => {
    if (!ACTIONS.includes(request.params.action)) return reply.code(404).send({error: "Action inconnue."});
    const id = integer(Number(request.params.id), 1, MAX_MS, "Univers");
    const state = await simulation.state(id, request.params.action, request.body);
    publish(id);
    return state;
  });
  app.post("/api/stop", async (request, reply) => {
    if (request.headers["x-perigee-stop"] !== token) return reply.code(403).send({error: "Commande locale non reconnue."});
    setImmediate(stop);
    return {stopping: true};
  });
  return app;
}
