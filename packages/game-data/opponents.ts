import type { BotDifficulty, Ship } from "../shared/index.js";

const minute = 60_000;
export const opponentV1 = {
  factions: [
    {name: "Compagnie du Sillage", outpost: "Dépôt de transit"},
    {name: "Ateliers du Méridien", outpost: "Avant-poste industriel"},
    {name: "Collectif des Balises", outpost: "Station de repérage"},
  ],
  development: [
    ["array", 1], ["foundry", 1], ["cryopump", 1], ["fabricator", 1], ["shipyard", 1],
    ["crystal_garden", 1], ["array", 2], ["foundry", 2], ["institute", 1], ["cryopump", 2],
    ["array", 3], ["crystal_garden", 2], ["foundry", 3], ["institute", 2], ["shipyard", 2],
    ["array", 4], ["foundry", 4], ["cryopump", 3], ["crystal_garden", 3], ["array", 5], ["foundry", 5],
  ] as const,
  profiles: {
    easy: {idle: 25 * minute, raidInterval: 12 * 60 * minute, force: 1},
    normal: {idle: 15 * minute, raidInterval: 6 * 60 * minute, force: 2},
    hard: {idle: 6 * minute, raidInterval: 2 * 60 * minute, force: 3},
  } satisfies Record<BotDifficulty, {idle: number; raidInterval: number; force: number}>,
  cutter: {id: "rival_cutter", kind: "mobile", name: "Patrouilleur orbital", role: "Attaque les satellites",
    description: "Patrouilleur des colonies rivales.", baseCosts: [140, 70, 12], yard: 1, requires: {},
    seconds: 150, propulsion: "combustion", speed: 10, fuel: 2, cargo: 0} satisfies Ship,
};
