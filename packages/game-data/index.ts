import { BOT_LIMIT, GameError, botDifficulties, factorKeys, integer, record, type BotDifficulty, type Building, type Settings } from "../shared/index.js";
import { Fraction } from "../formulas/fraction.js";
import { withSeparateStorage } from "./storage.js";
import { fusion } from "./fusion.js";
import { universePresets, type PresetId } from "./universe-presets.js";
import v1 from "./v1.js";
import { withV3Costs } from "./v3.js";
import { withGestOgameBalance } from "./v4.js";
import { institute } from "./research.js";
import { shipyard } from "./fleet.js";

export interface Registry {
  version: number; resources: ["alloy", "silica", "volatiles"];
  constructionUsesEconomySpeed: boolean;
  starting_stock: [number, number, number]; base_hourly: [number, number, number];
  base_capacity: [number, number, number]; base_power: number; base_fields: number;
  homeDiameter: number;
  settings: Settings; buildings: Building[];
}

const v2: Registry = {
  ...v1,
  version: 2,
  constructionUsesEconomySpeed: true,
  starting_stock: [500, 500, 0],
  base_hourly: [30, 15, 0],
  base_capacity: [10_000, 10_000, 10_000],
  base_power: 0,
  base_fields: 163,
  settings: {...v1.settings, galaxies: 9, systems: 499, positions: 15},
  buildings: [...withSeparateStorage(v1.buildings.map(entry => entry.id === "cryopump"
    ? {...entry, baseCosts: [110, 55, 0], requires: {}} : entry)), fusion],
};
const v3: Registry = {...v2, version: 3, buildings: [...withV3Costs(v2.buildings), institute, shipyard]};
export const currentRules = withGestOgameBalance(v3);
const registries = new Map<number, Registry>([
  [v1.version, {...v1, buildings: [...withSeparateStorage(v1.buildings), fusion, institute, shipyard]}],
  [v2.version, {...v2, buildings: [...v2.buildings, institute, shipyard]}],
  [v3.version, v3],
  [currentRules.version, currentRules],
]);
export function registry(version: number) {
  const rules = registries.get(version);
  if (!rules) throw new GameError(`Version de règles inconnue ${version}.`);
  return rules;
}

const factorPattern = /^[0-9]{1,6}(?:\.[0-9]{1,6})?$/;
function factor(value: unknown, label: string) {
  if (!["number", "string"].includes(typeof value) || (typeof value === "number" && !Number.isInteger(value))
      || !factorPattern.test(String(value))) {
    throw new GameError(`${label} doit être un nombre positif avec six décimales au plus.`);
  }
  const exact = Fraction.parse(String(value));
  if (exact.lessThan(new Fraction(1, 1000)) || new Fraction(1000).lessThan(exact)) {
    throw new GameError(`${label} doit être compris entre 0,001 et 1000.`);
  }
  return String(value);
}

export function settingsFor(mode: string, value: unknown, preset?: unknown): Settings {
  const input = record(value);
  const settings = structuredClone(currentRules.settings);
  const standardKeys = ["admin", "bot_count", "bot_difficulty", "bot_attacks"];
  if (mode === "standard" && Object.keys(input).some(key => !standardKeys.includes(key))) {
    throw new GameError("Le préréglage standard fixe les coefficients de simulation.");
  }
  if (preset !== undefined) {
    if (mode !== "standard" || typeof preset !== "string" || !Object.hasOwn(universePresets, preset)) {
      throw new GameError("Préréglage d’univers inconnu ou incompatible avec le profil.");
    }
    const profile = universePresets[preset as PresetId];
    Object.assign(settings, profile.factors, {extra_fields: profile.extraFields});
  }
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(settings, key)) throw new GameError(`Paramètre inconnu ${key}.`);
  }
  for (const key of factorKeys) {
    if (Object.hasOwn(input, key)) settings[key] = factor(input[key], key);
  }
  const ranges = {galaxies: [1, 99], systems: [1, 9999], positions: [1, 99], extra_fields: [0, 500]} as const;
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const [min, max] = ranges[key];
    if (Object.hasOwn(input, key)) settings[key] = integer(input[key], min, max, key);
  }
  if (input.offline_limit_hours !== null && Object.hasOwn(input, "offline_limit_hours")) {
    settings.offline_limit_hours = integer(input.offline_limit_hours, 1, 8760, "Plafond hors ligne");
  }
  const possibleOpponents = Math.min(BOT_LIMIT, settings.galaxies * settings.systems * settings.positions - 1);
  if (Object.hasOwn(input, "bot_count")) settings.bot_count = integer(input.bot_count, 0, possibleOpponents, "Nombre de rivaux");
  if (Object.hasOwn(input, "bot_difficulty")) {
    if (typeof input.bot_difficulty !== "string" || !Object.hasOwn(botDifficulties, input.bot_difficulty)) {
      throw new GameError("Difficulté des rivaux inconnue.");
    }
    settings.bot_difficulty = input.bot_difficulty as BotDifficulty;
  }
  for (const key of ["offline", "admin", "bot_attacks"] as const) {
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== "boolean") throw new GameError(`${key} doit être un booléen.`);
      settings[key] = input[key];
    }
  }
  if (Object.hasOwn(input, "overrides")) {
    for (const [id, channels] of Object.entries(record(input.overrides))) {
      if (!currentRules.buildings.some(entry => entry.id === id)) throw new GameError(`Bâtiment inconnu ${id}.`);
      const override: Settings["overrides"][string] = {};
      for (const [channel, amount] of Object.entries(record(channels))) {
        if (channel !== "cost" && channel !== "speed" && channel !== "output") {
          throw new GameError(`Surcharge inconnue ${channel}.`);
        }
        override[channel] = factor(amount, channel);
      }
      settings.overrides[id] = override;
    }
  }
  return settings;
}
