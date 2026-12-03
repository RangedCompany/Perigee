import type { Registry } from "../game-data/index.js";
import { researchRegistry } from "../game-data/research.js";
import { satelliteEnergy, solarSatellite } from "../game-data/fleet.js";
import { storageV4 } from "../game-data/storage-v4.js";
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

export function constructionTime(rules: Registry, entry: Building, level: number, workshop: number, settings: Settings, microfactory = 0) {
  const duration = F(entry.seconds * 1000).multiply(F(5, 4).power(level - 1));
  const economySpeed = rules.constructionUsesEconomySpeed ? exact(settings.economy_speed) : F(1);
  const speed = exact(settings.global_speed).multiply(economySpeed).multiply(exact(settings.construction_speed))
    .multiply(override(settings, entry.id, "speed")).multiply(F(4 + workshop, 4)).multiply(F(2).power(microfactory));
  return duration.divide(speed).ceil();
}

export function fabricationTime(rules: Registry, settings: Settings, seconds: number, yard: number, microfactory = 0) {
  const economySpeed = rules.constructionUsesEconomySpeed ? exact(settings.economy_speed) : F(1);
  const speed = exact(settings.global_speed).multiply(economySpeed).multiply(exact(settings.construction_speed))
    .multiply(override(settings, "shipyard", "speed")).multiply(F(2).power(microfactory));
  return F(seconds * 1000, Math.max(1, yard)).divide(speed).ceil();
}

export function storageCapacity(rules: Registry, settings: Settings, levels: Record<string, number>) {
  const capacity = rules.base_capacity.map(BigInt);
  const minimum = [0n, 0n, 0n];
  for (const entry of rules.buildings) {
    const level = levels[entry.id] ?? 0;
    const index = entry.storageResource;
    if (index !== undefined) {
      if (rules.version >= 4) {
        capacity[index] += storageV4[level] - BigInt(rules.base_capacity[index]);
      } else {
        capacity[index] += BigInt(rules.base_capacity[index]) * (2n ** BigInt(level) - 1n);
      }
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

// GestOgame V1.2, Economie!C45:C94
const alloyPosition: Record<number, number> = {6: 1170, 7: 1230, 8: 1350, 9: 1230, 10: 1170};
const silicaPosition: Record<number, number> = {1: 1400, 2: 1300, 3: 1225};

export function economy(rules: Registry, settings: Settings, colony: EconomySite,
  levels: Record<string, number>, percentages: Record<string, number>, fuelAvailable = true) {
  const updated = rules.version >= 4;
  const satellites = BigInt(colony.ships?.[solarSatellite.id] ?? "0");
  let generated = F(rules.base_power).add(F(satellites * BigInt(satelliteEnergy(colony.temperature, updated))));
  let fusionPower = F(0);
  let fuelDemand = F(0);
  let demand = F(0);
  const industry = rules.base_capacity.map(() => F(0));
  const exposure = F(1).add(F(1, 5 * colony.position));
  const climate = updated ? F(Math.max(0, 360 - colony.temperature), 250)
    : F(1).add(F(Math.max(0, -colony.temperature), 200));
  const positionFactors = updated
    ? [F(alloyPosition[colony.position] ?? 1000, 1000), F(silicaPosition[colony.position] ?? 1000, 1000), F(1)]
    : [F(1), F(1), F(1)];
  const induction = colony.research?.levels.induction ?? 0;
  for (const entry of rules.buildings) {
    const level = levels[entry.id] ?? 0;
    if (!level) continue;
    const utilization = F(percentages[entry.id] ?? 100, 100);
    const effectiveness = utilization.multiply(override(settings, entry.id, "output"));
    const growth = F(11, 10).power(level);
    if (entry.volatileFuel) {
      const base = F(entry.power * level).multiply(F(updated ? 105 + induction : 105, 100).power(level));
      fusionPower = fusionPower.add((updated ? F(base.floor()) : base).multiply(effectiveness));
      const fuel = F(10 * level).multiply(growth);
      fuelDemand = fuelDemand.add((updated ? fuel : F(fuel.ceil())).multiply(utilization));
    } else {
      const power = F(entry.power * level);
      generated = generated.add((updated ? F(power.multiply(growth).floor()) : power.multiply(exposure)).multiply(effectiveness));
    }
    const load = F(entry.demand * level);
    demand = demand.add((updated ? F(load.multiply(growth).floor()) : load).multiply(utilization));
    const industryFactor = F(level).multiply(updated ? growth : F(11, 10).power(level - 1)).multiply(effectiveness);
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
    const catalysis = colony.research.levels.catalysis ?? 0;
    if (!updated) fusionPower = fusionPower.multiply(F(100 + bonuses.fusionBonus * induction, 100));
    const scale = bonuses.miningBonusScale;
    industry.forEach((output, index) => {
      industry[index] = output.multiply(F(scale + bonuses.miningBonuses[index] * catalysis, scale));
    });
  }
  demand = demand.multiply(exact(settings.power_demand));
  const tempo = exact(settings.global_speed).multiply(exact(settings.economy_speed));
  const nominalFuel = fuelDemand.multiply(tempo);
  const rates = rules.resources.map((resource, index) => {
    const multiplier = tempo.multiply(exact(settings[`production_${resource}`])).multiply(positionFactors[index]);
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
