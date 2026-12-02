import type { Registry } from "../game-data/index.js";
import type { Building, Settings } from "../shared/index.js";
import { Fraction } from "./fraction.js";

export const HOUR = 3_600_000;
const F = (value: number | bigint, denominator: number | bigint = 1) => new Fraction(value, denominator);
const exact = Fraction.parse;
const override = (settings: Settings, id: string, key: "cost" | "speed" | "output") =>
  exact(settings.overrides[id]?.[key] ?? "1");

export function constructionCost(entry: Building, level: number, settings: Settings) {
  const multiplier = exact(settings.building_cost).multiply(override(settings, entry.id, "cost"));
  return entry.cost.map((base, index) => F(base).multiply(F(...entry.growth[index]).power(level - 1))
    .multiply(multiplier).floor());
}

export function constructionTime(rules: Registry, entry: Building, level: number, workshop: number, settings: Settings) {
  const duration = F(entry.seconds * 1000).multiply(F(5, 4).power(level - 1));
  const economySpeed = rules.constructionUsesEconomySpeed ? exact(settings.economy_speed) : F(1);
  const speed = exact(settings.global_speed).multiply(economySpeed).multiply(exact(settings.construction_speed))
    .multiply(override(settings, entry.id, "speed")).multiply(F(4 + workshop, 4));
  return duration.divide(speed).ceil();
}

export function economy(rules: Registry, settings: Settings, colony: {position: number; temperature: number},
  levels: Record<string, number>, percentages: Record<string, number>) {
  let generated = F(rules.base_power);
  let demand = F(0);
  const capacity = [...rules.base_capacity];
  const industry = capacity.map(() => F(0));
  const exposure = F(1).add(F(1, 5 * colony.position));
  const climate = F(1).add(F(Math.max(0, -colony.temperature), 200));
  for (const entry of rules.buildings) {
    const level = levels[entry.id] ?? 0;
    if (!level) continue;
    const utilization = F(percentages[entry.id] ?? 100, 100);
    const effectiveness = utilization.multiply(override(settings, entry.id, "output"));
    generated = generated.add(F(entry.power * level).multiply(effectiveness).multiply(exposure));
    demand = demand.add(F(entry.demand * level).multiply(utilization));
    const industryFactor = F(level).multiply(F(11, 10).power(level - 1)).multiply(effectiveness);
    entry.output.forEach((base, index) => {
      const output = F(base).multiply(industryFactor);
      industry[index] = industry[index].add(index === 2 ? output.multiply(climate) : output);
      capacity[index] += entry.capacity[index] * level;
    });
  }
  generated = generated.multiply(exact(settings.power_output));
  demand = demand.multiply(exact(settings.power_demand));
  const efficiency = generated.lessThan(demand) ? generated.divide(demand) : F(1);
  const tempo = exact(settings.global_speed).multiply(exact(settings.economy_speed));
  const rates = rules.resources.map((resource, index) => {
    const multiplier = tempo.multiply(exact(settings[`production_${resource}`]));
    const base = F(rules.base_hourly[index]).multiply(multiplier);
    const output = industry[index].multiply(multiplier);
    return {actual: base.add(output.multiply(efficiency)), nominal: base.add(output)};
  });
  return {hourly: rates.map(rate => rate.actual), nominal: rates.map(rate => rate.nominal),
    capacity: capacity.map(value => F(value).multiply(exact(settings.storage)).floor()),
    generated, demand, efficiency};
}

export function accrue(stocks: Fraction[], hourly: Fraction[], capacity: bigint[], elapsed: number) {
  return stocks.map((stock, index) => {
    const limit = F(capacity[index]);
    if (!stock.lessThan(limit)) return stock;
    const produced = stock.add(hourly[index].multiply(F(elapsed, HOUR)));
    return produced.lessThan(limit) ? produced : limit;
  });
}
