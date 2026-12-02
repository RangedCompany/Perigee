import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { constants, copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import lockfile from "proper-lockfile";
import { schemaVersion } from "../../packages/database/index.js";
import { GameError, integer } from "../../packages/shared/index.js";
import { makeServer } from "./http.js";

const parsed = parseArgs({allowPositionals: true, options: {
  db: {type: "string", default: "saves/perigee.sqlite3"},
  port: {type: "string", default: "8765"},
  open: {type: "boolean", default: false},
}});
const [command, argument] = parsed.positionals;
const path = resolve(parsed.values.db);
const stopFile = `${path}.${parsed.values.port}.stop`;

const archivePath = () => resolve("backups", `perigee-${new Date().toISOString().replaceAll(":", "-")}-${randomBytes(3).toString("hex")}.sqlite3`);

async function copyDatabase(source: string, destination: string, replace = false) {
  if (source === destination || !existsSync(source)) throw new GameError("Fichier source invalide.");
  if (!replace && existsSync(destination)) throw new GameError("Le fichier de destination existe déjà.");
  const connection = new DatabaseSync(source, {readOnly: true});
  const temporary = `${destination}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    const version = Number(connection.prepare("PRAGMA user_version").get()?.user_version);
    const tables = connection.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row => row.name);
    if (!["universe", "colony", "event"].every(table => tables.includes(table))
        || version < 1 || version > schemaVersion || connection.prepare("PRAGMA quick_check").get()?.quick_check !== "ok") {
      throw new GameError("Schéma Périgée incompatible ou archive endommagée.");
    }
    await mkdir(dirname(destination), {recursive: true});
    if (replace) await backup(connection, destination);
    else {
      await backup(connection, temporary);
      await copyFile(temporary, destination, constants.COPYFILE_EXCL);
    }
  } finally {
    connection.close();
    await rm(temporary, {force: true});
  }
}

async function withLock<T>(task: () => Promise<T>) {
  await mkdir(dirname(path), {recursive: true});
  const release = await lockfile.lock(path, {realpath: false, stale: 10_000, update: 3000,
    retries: {retries: 5, factor: 1, minTimeout: 2500}});
  try { return await task(); } finally { await release(); }
}

function openBrowser(url: string) {
  const child = process.platform === "win32" ? spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url],
    {detached: true, stdio: "ignore", windowsHide: true}) :
    spawn(process.platform === "darwin" ? "open" : "xdg-open", [url], {detached: true, stdio: "ignore"});
  child.on("error", () => console.log(`Ouvrez ${url} dans votre navigateur.`));
  child.unref();
}

async function main() {
  const port = integer(Number(parsed.values.port), 1024, 65535, "Port");
  const url = `http://127.0.0.1:${port}`;
  if (command === "serve") {
    await withLock(async () => {
      const token = randomBytes(24).toString("hex");
      let stop = () => {};
      const app = await makeServer({port, path, token, stop: () => stop()});
      try {
        await app.listen({port, host: "127.0.0.1"});
        const stopping = new Promise<void>(resolve => { stop = resolve; });
        process.once("SIGINT", stop);
        process.once("SIGTERM", stop);
        await writeFile(stopFile, token);
        console.log(`Périgée | ${url}`);
        if (parsed.values.open) openBrowser(url);
        await stopping;
      } finally {
        process.removeListener("SIGINT", stop);
        process.removeListener("SIGTERM", stop);
        try { await app.close(); } finally { await rm(stopFile, {force: true}); }
      }
    });
  } else if (command === "stop") {
    const token = await readFile(stopFile, "utf8");
    const response = await fetch(`${url}/api/stop`, {method: "POST",
      headers: {"content-type": "application/json", "x-perigee-stop": token}, body: "{}",
      signal: AbortSignal.timeout(15_000)});
    await response.arrayBuffer();
    if (!response.ok) throw new GameError("Commande d’arrêt refusée.");
    for (let tries = 0; existsSync(stopFile) && tries < 120; tries++) {
      await new Promise(resolve => setTimeout(resolve, 125));
    }
    if (existsSync(stopFile)) throw new GameError("Le serveur termine encore son arrêt.");
    console.log("Simulation sauvegardée et serveur arrêté.");
  } else if (command === "backup") {
    const destination = argument ? resolve(argument) : archivePath();
    await copyDatabase(path, destination);
    console.log(`Sauvegarde créée dans ${destination}`);
  } else if (command === "restore" && argument) {
    await withLock(async () => {
      const source = resolve(argument);
      if (existsSync(path)) {
        const previous = archivePath();
        await copyDatabase(path, previous);
        console.log(`État précédent archivé dans ${previous}`);
      }
      await copyDatabase(source, path, existsSync(path));
      console.log("Sauvegarde restaurée.");
    });
  } else {
    throw new GameError("Commande attendue parmi serve, stop, backup et restore.");
  }
}

main().catch(error => {
  console.error(`Périgée · ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
