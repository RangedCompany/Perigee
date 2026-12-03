import { expect, test } from "vitest";
import { calculateCost, cumulativeLevelCost } from "../packages/formulas/cost.js";
import { Fraction } from "../packages/formulas/fraction.js";
import { constructionCost } from "../packages/formulas/index.js";
import { currentRules, registry, settingsFor } from "../packages/game-data/index.js";

const advanced = {
  baseCosts: [11, 0, 7], costFormula: "level_scaled_exponential", roundingMode: "floor",
  costMultiplier: "1.25", maxLevel: 100,
} as const;
const unit = {baseCosts: [9, 0, 7], costFormula: "fixed", roundingMode: "floor"} as const;

test("les trois formules et les bornes reposent sur des montants exacts", () => {
  expect(calculateCost(advanced, 3)).toEqual([51n, 0n, 32n]);
  expect(calculateCost(unit, 3, new Fraction(1, 2))).toEqual([12n, 0n, 9n]);
  expect(calculateCost(unit, Number.MAX_SAFE_INTEGER)[0]).toBe(9n * BigInt(Number.MAX_SAFE_INTEGER));
  expect(calculateCost({...advanced, roundingMode: "ceil"}, 3)).toEqual([52n, 0n, 33n]);
  for (const invalid of [-1, 0, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    expect(() => calculateCost(unit, invalid)).toThrow("Quantité");
    expect(() => calculateCost(advanced, invalid)).toThrow("Niveau");
  }
  expect(() => calculateCost(advanced, 101)).toThrow("Niveau");
});

test("l’achat de plusieurs niveaux additionne les coûts arrondis par niveau", () => {
  expect(cumulativeLevelCost(advanced, 1, 3)).toEqual([78n, 0n, 49n]);
  expect(cumulativeLevelCost(advanced, 3, 3)).toEqual([0n, 0n, 0n]);
  expect(() => cumulativeLevelCost(advanced, 3, 2)).toThrow("Niveau cible");
});

test("la v3 reprend tous les bâtiments et coûts de départ de la v2", () => {
  const previous = registry(2);
  const settings = settingsFor("standard", {});
  expect(currentRules.version).toBe(3);
  expect(currentRules.buildings.map(entry => entry.id)).toEqual(previous.buildings.map(entry => entry.id));
  for (const [index, entry] of currentRules.buildings.entries()) {
    expect(constructionCost(entry, 1, settings)).toEqual(constructionCost(previous.buildings[index], 1, settings));
  }
  const prices = Object.fromEntries(currentRules.buildings.map(entry => [entry.id, constructionCost(entry, 2, settings)]));
  expect(prices).toMatchObject({
    foundry: [142n, 45n, 0n], crystal_garden: [112n, 88n, 0n], cryopump: [165n, 82n, 0n],
    array: [120n, 60n, 0n], fusion: [1620n, 648n, 324n], fabricator: [324n, 180n, 63n],
    alloy_vault: [2000n, 0n, 0n], silica_vault: [2000n, 1000n, 0n], volatile_vault: [2000n, 2000n, 0n],
  });
});

test("le guidage ionique réduit le coût avant l’arrondi, jusqu’au plafond", () => {
  const settings = settingsFor("standard", {});
  const foundry = currentRules.buildings.find(item => item.id === "foundry")!;
  expect(constructionCost(foundry, 0, settings, "demolish", {version: 1, levels: {ions: 1}})).toEqual([61n, 19n, 0n]);
  expect(constructionCost(foundry, 0, settings, "demolish", {version: 1, levels: {ions: 40}})).toEqual([25n, 8n, 0n]);
  expect(constructionCost(foundry, 1, settings, "build", {version: 1, levels: {ions: 40}})).toEqual([95n, 30n, 0n]);
});
