import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/node-sqlite";
import { GameError } from "../shared/index.js";

const migrationDir = resolve("packages/database/migrations");
const migrations = readdirSync(migrationDir).filter(name => /^\d{3}_.+\.sql$/.test(name)).sort();

export const schemaVersion = migrations.length;

export function openDatabase(path: string) {
  if (path !== ":memory:") mkdirSync(dirname(path), {recursive: true});
  const sqlite = new DatabaseSync(path);
  try {
    sqlite.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 10000;");
    sqlite.exec("BEGIN IMMEDIATE");
    try {
      const version = Number(sqlite.prepare("PRAGMA user_version").get()?.user_version);
      if (version > schemaVersion) throw new GameError("Cette base a été créée par une version plus récente.");
      for (let index = version; index < schemaVersion; index++) {
        sqlite.exec(readFileSync(resolve(migrationDir, migrations[index]), "utf8"));
        sqlite.exec(`PRAGMA user_version = ${index + 1}`);
      }
      sqlite.exec("COMMIT");
    } catch (error) {
      sqlite.exec("ROLLBACK");
      throw error;
    }
    return {sqlite, db: drizzle({client: sqlite})};
  } catch (error) {
    sqlite.close();
    throw error;
  }
}

export type Database = ReturnType<typeof openDatabase>["db"];
