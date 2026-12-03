import { GameError, integer, type CostDefinition } from "../shared/index.js";
import { Fraction } from "./fraction.js";

const neutral = new Fraction(1);
type LevelDefinition = Exclude<CostDefinition, {costFormula: "fixed"}>;

function priceLevel(definition: LevelDefinition, level: number, modifier: Fraction) {
  const {costMultiplier, baseCosts, roundingMode} = definition;
  const scale = new Fraction(definition.costFormula === "level_scaled_exponential" ? level : 1).multiply(modifier);
  return baseCosts.map((base, index) => {
    const ratio = typeof costMultiplier === "string" ? costMultiplier : costMultiplier[index];
    const price = new Fraction(base).multiply(Fraction.parse(ratio).power(level - 1)).multiply(scale);
    return price[roundingMode]();
  });
}

export function calculateCost(definition: CostDefinition, levelOrQuantity: number, modifier = neutral): bigint[] {
  if (definition.costFormula === "fixed") {
    const quantity = BigInt(integer(levelOrQuantity, 1, Number.MAX_SAFE_INTEGER, "Quantité"));
    return definition.baseCosts.map(base =>
      new Fraction(base).multiply(modifier)[definition.roundingMode]() * quantity);
  }
  const level = integer(levelOrQuantity, 1, definition.maxLevel, "Niveau");
  return priceLevel(definition, level, modifier);
}

export function cumulativeLevelCost(definition: LevelDefinition, current: number, target: number, modifier = neutral): bigint[] {
  integer(current, 0, definition.maxLevel, "Niveau actuel");
  integer(target, current, definition.maxLevel, "Niveau cible");
  const total = definition.baseCosts.map(() => 0n);
  for (let level = current + 1; level <= target; level++) {
    priceLevel(definition, level, modifier).forEach((amount, index) => {total[index] += amount;});
  }
  return total;
}

export function calculateDemolitionCost(definition: LevelDefinition, target: number, modifier = neutral): bigint[] {
  if (definition.costFormula !== "exponential") throw new GameError("Formule de démolition indisponible.");
  return priceLevel(definition, integer(target, 0, definition.maxLevel - 1, "Niveau cible"), modifier);
}
