import type { Registry } from "../game-data/index.js";
import { researchRegistry } from "../game-data/research.js";
import { satelliteEnergy, solarSatellite } from "../game-data/fleet.js";
import type { Building, Settings } from "../shared/index.js";
import { Fraction } from "./fraction.js";
import { calculateCost, calculateDemolitionCost } from "./cost.js";

export const HOUR = 3_600_000;
const F = (value: number | bigint, denominator: number | bigint = 1) => new Fraction(value, denominator);
const exact = Fraction.parse;
const lesser = (a: Fraction, b: Fraction) => a.lessThan(b) ? a : b;
const override = (settings: Settings, id: string, key: "cost" | "speed" | "output") =>
  exact(settings.overrides[id]?.[key] ?? "1");
export type EconomySite = {position: number; temperature: number;
  ships?: Record<string, string>;
  research?: {version: number; levels: Record<string, number>}};

export function constructionCost(entry: Building, level: number, settings: Settings, operation: "build" | "demolish" = "build",
  research?: EconomySite["research"]) {
  const multiplier = exact(settings.building_cost).multiply(override(settings, entry.id, "cost"));
  if (operation === "build") return calculateCost(entry, level, multiplier);
  const ionLevel = research?.levels.ions ?? 0;
  if (!research || !ionLevel) return calculateDemolitionCost(entry, level, multiplier);
  const {percentPerLevel, maxPercent} = researchRegistry(research.version).demolitionDiscount;
  const discount = Math.min(maxPercent, ionLevel * percentPerLevel);
  return calculateDemolitionCost(entry, level, multiplier.multiply(F(100 - discount, 100)));
}

export function constructionTime(rules: Registry, entry: Building, level: number, workshop: number, settings: Settings) {
  const duration = F(entry.seconds * 1000).multiply(F(5, 4).power(level - 1));
  const economySpeed = rules.constructionUsesEconomySpeed ? exact(settings.economy_speed) : F(1);
  const speed = exact(settings.global_speed).multiply(economySpeed).multiply(exact(settings.construction_speed))
    .multiply(override(settings, entry.id, "speed")).multiply(F(4 + workshop, 4));
  return duration.divide(speed).ceil();
}

export function fabricationTime(rules: Registry, settings: Settings, seconds: number, yard: number) {
  const economySpeed = rules.constructionUsesEconomySpeed ? exact(settings.economy_speed) : F(1);
  const speed = exact(settings.global_speed).multiply(economySpeed).multiply(exact(settings.construction_speed))
    .multiply(override(settings, "shipyard", "speed"));
  return F(seconds * 1000, Math.max(1, yard)).divide(speed).ceil();
}

export function storageCapacity(rules: Registry, settings: Settings, levels: Record<string, number>) {
  const capacity = rules.base_capacity.map(BigInt);
  const minimum = [0n, 0n, 0n];
  for (const entry of rules.buildings) {
    const level = levels[entry.id] ?? 0;
    const index = entry.storageResource;
    if (index !== undefined) {
      capacity[index] += BigInt(rules.base_capacity[index]) * (2n ** BigInt(level) - 1n);
      minimum[index] = constructionCost(entry, Math.min(level + 1, entry.maxLevel), settings)[index];
    } else {
      entry.capacity.forEach((value, resource) => {capacity[resource] += BigInt(value) * BigInt(level);});
    }
  }
  return capacity.map((value, index) => {
    const scaled = F(value).multiply(exact(settings.storage)).floor();
    return scaled < minimum[index] ? minimum[index] : scaled;
  });
}

export function economy(rules: Registry, settings: Settings, colony: EconomySite,
  levels: Record<string, number>, percentages: Record<string, number>, fuelAvailable = true) {
  const satellites = BigInt(colony.ships?.[solarSatellite.id] ?? "0");
  let generated = F(rules.base_power).add(F(satellites * BigInt(satelliteEnergy(colony.temperature))));
  let fusionPower = F(0);
  let fuelDemand = F(0);
  let demand = F(0);
  const industry = rules.base_capacity.map(() => F(0));
  const exposure = F(1).add(F(1, 5 * colony.position));
  const climate = F(1).add(F(Math.max(0, -colony.temperature), 200));
  for (const entry of rules.buildings) {
    const level = levels[entry.id] ?? 0;
    if (!level) continue;
    const utilization = F(percentages[entry.id] ?? 100, 100);
    const effectiveness = utilization.multiply(override(settings, entry.id, "output"));
    if (entry.volatileFuel) {
      fusionPower = fusionPower.add(F(entry.power * level).multiply(F(21, 20).power(level)).multiply(effectiveness));
      const fuel = F(10 * level).multiply(F(11, 10).power(level)).ceil();
      fuelDemand = fuelDemand.add(F(fuel).multiply(utilization));
    } else {
      generated = generated.add(F(entry.power * level).multiply(effectiveness).multiply(exposure));
    }
    demand = demand.add(F(entry.demand * level).multiply(utilization));
    const industryFactor = F(level).multiply(F(11, 10).power(level - 1)).multiply(effectiveness);
    entry.output.forEach((base, index) => {
      const output = F(base).multiply(industryFactor);
      industry[index] = industry[index].add(index === 2 ? output.multiply(climate) : output);
    });
  }
  const powerFactor = exact(settings.power_output);
  generated = generated.multiply(powerFactor);
  fusionPower = fusionPower.multiply(powerFactor);
  if (colony.research) {
    const bonuses = researchRegistry(colony.research.version);
    const induction = colony.research.levels.induction ?? 0;
    const catalysis = colony.research.levels.catalysis ?? 0;
    fusionPower = fusionPower.multiply(F(100 + bonuses.fusionBonus * induction, 100));
    industry.forEach((output, index) => {
      industry[index] = output.multiply(F(1000 + bonuses.miningBonuses[index] * catalysis, 1000));
    });
  }
  demand = demand.multiply(exact(settings.power_demand));
  const tempo = exact(settings.global_speed).multiply(exact(settings.economy_speed));
  const nominalFuel = fuelDemand.multiply(tempo);
  const rates = rules.resources.map((resource, index) => {
    const multiplier = tempo.multiply(exact(settings[`production_${resource}`]));
    return {base: F(rules.base_hourly[index]).multiply(multiplier), output: industry[index].multiply(multiplier)};
  });
  let fusionScale = F(1);
  if (!fuelAvailable && nominalFuel.numerator > 0n) {
    const volatile = rates[2];
    fusionScale = lesser(fusionScale, volatile.base.add(volatile.output).divide(nominalFuel));
    if (demand.numerator > 0n) {
      // Below full energy efficiency, volatile production increases linearly with fusion power.
      const slope = nominalFuel.subtract(volatile.output.multiply(fusionPower).divide(demand));
      if (slope.numerator > 0n) {
        const supply = volatile.base.add(volatile.output.multiply(generated).divide(demand));
        fusionScale = lesser(fusionScale, supply.divide(slope));
      }
    }
  }
  const fuel = nominalFuel.multiply(fusionScale);
  generated = generated.add(fusionPower.multiply(fusionScale));
  const efficiency = generated.lessThan(demand) ? generated.divide(demand) : F(1);
  const hourly = rates.map(({base, output}) => base.add(output.multiply(efficiency)));
  hourly[2] = hourly[2].subtract(fuel);
  return {hourly, nominal: rates.map(({base, output}) => base.add(output)),
    capacity: storageCapacity(rules, settings, levels),
    generated, demand, efficiency, nominalFuel};
}

export function accrue(stocks: Fraction[], hourly: Fraction[], capacity: bigint[], elapsed: number | Fraction) {
  const hours = typeof elapsed === "number" ? F(elapsed, HOUR) : elapsed.divide(F(HOUR));
  return stocks.map((stock, index) => {
    const limit = F(capacity[index]);
    if (hourly[index].numerator < 0n) {
      const next = stock.add(hourly[index].multiply(hours));
      return next.numerator < 0n ? F(0) : next;
    }
    if (!stock.lessThan(limit)) return stock;
    return lesser(stock.add(hourly[index].multiply(hours)), limit);
  });
}

export function productionTimeline(rules: Registry, settings: Settings, colony: EconomySite,
  levels: Record<string, number>, percentages: Record<string, number>, stocks: Fraction[]) {
  const first = economy(rules, settings, colony, levels, percentages, stocks[2].numerator > 0n);
  if (first.hourly[2].numerator >= 0n) return [{start: F(0), stop: null, stocks, ...first}];
  const depletion = stocks[2].multiply(F(HOUR)).divide(F(0).subtract(first.hourly[2]));
  const after = accrue(stocks, first.hourly, first.capacity, depletion);
  const sustainable = economy(rules, settings, colony, levels, percentages, false);
  return [{start: F(0), stop: depletion, stocks, ...first}, {start: depletion, stop: null, stocks: after, ...sustainable}];
}

export function produceStocks(rules: Registry, settings: Settings, colony: EconomySite,
  levels: Record<string, number>, percentages: Record<string, number>, stocks: Fraction[], elapsed: number) {
  const time = F(elapsed);
  const timeline = productionTimeline(rules, settings, colony, levels, percentages, stocks);
  const phase = timeline.find(item => !item.stop || !item.stop.lessThan(time))!;
  return accrue(phase.stocks, phase.hourly, phase.capacity, time.subtract(phase.start));
}
