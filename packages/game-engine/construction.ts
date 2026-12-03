import { accrue, constructionCost, constructionTime, economy, HOUR, produceStocks, productionTimeline, storageCapacity,
  type EconomySite } from "../formulas/index.js";
import { Fraction } from "../formulas/fraction.js";
import { calculateCost } from "../formulas/cost.js";
import type { Registry } from "../game-data/index.js";
import { MAX_MS, type Building, type ConstructionOperation, type Settings } from "../shared/index.js";

type Site = EconomySite & {percentages: Record<string, number>; fields: number};
export type Cursor = {time: number | null; levels: Record<string, number>; stocks: Fraction[]};
const resourceNames = ["alliage", "silice", "volatils"];
const amount = new Intl.NumberFormat("fr-FR");

export function extraFields(level: number) {
  return Math.floor(level * 11 / 2);
}

export function usedFields(rules: Registry, levels: Record<string, number>) {
  return Object.entries(levels).reduce((sum, [id, level]) =>
    sum + (rules.buildings.some(entry => entry.id === id && entry.orbital) ? 0 : level), 0);
}

export function enoughConstructionPower(rules: Registry, settings: Settings, site: Site, cursor: Cursor, required: bigint) {
  if (!required) return true;
  const {generated, demand} = economy(rules, settings, site, cursor.levels, site.percentages, cursor.stocks[2].numerator > 0n);
  return !generated.subtract(demand).lessThan(new Fraction(required));
}

export function quote(rules: Registry, settings: Settings, site: Site, cursor: Cursor, building: Building,
  operation: ConstructionOperation = "build") {
  const {levels} = cursor;
  const current = levels[building.id] ?? 0;
  const build = operation === "build";
  const level = current + (build ? 1 : -1);
  const pricedLevel = build ? level : Math.max(1, current);
  const validLevel = level >= Number(build) && level <= building.maxLevel;
  const cost = validLevel ? constructionCost(building, level, settings, operation, site.research) : building.baseCosts.map(() => 0n);
  const power = build && validLevel && building.basePowerRequired
    ? calculateCost({...building, baseCosts: [building.basePowerRequired]}, level)[0] : 0n;
  const duration = constructionTime(rules, building, pricedLevel, levels.fabricator ?? 0, settings, levels.microfactory);
  const expansion = levels.terrain_expander ?? 0;
  const used = usedFields(rules, levels);
  let reason: string | null = null;
  if (level < 0) reason = "Aucun niveau à démolir.";
  else if (level > building.maxLevel) reason = "Niveau maximal atteint.";
  else if (build && !building.orbital && used >= site.fields + extraFields(expansion)) {
    reason = "La colonie est à court de parcelles.";
  } else if (!build && building.id === "terrain_expander" && used - 1 > site.fields + extraFields(level)) {
    reason = "La colonie utilise les parcelles de cette extension.";
  } else if (build && Object.entries(building.requires).some(([key, required]) => (levels[key] ?? 0) < required)) {
    reason = "Prérequis incomplets.";
  } else if (build && Object.entries(building.researchRequires ?? {}).some(([key, required]) =>
    (site.research?.levels[key] ?? 0) < required)) {
    reason = "Recherches préalables manquantes.";
  } else if (!enoughConstructionPower(rules, settings, site, cursor, power)) {
    reason = "Puissance nette insuffisante.";
  } else if (duration > BigInt(MAX_MS - (cursor.time ?? 0))) {
    reason = "L’échéance dépasse la plage de l’horloge.";
  }
  if (!reason) {
    const capacity = storageCapacity(rules, settings, levels);
    const short = cost.findIndex((price, index) => price > capacity[index] && cursor.stocks[index].lessThan(new Fraction(price)));
    if (short !== -1) reason = `Stockage insuffisant en ${resourceNames[short]} (${amount.format(capacity[short])} / ${amount.format(cost[short])}). Améliore le bâtiment de stockage correspondant d’abord.`;
  }
  return {level, cost, duration, power, reason};
}

export function funding(rules: Registry, settings: Settings, site: Omit<Site, "fields">, cursor: Cursor, cost: bigint[]) {
  for (const phase of productionTimeline(rules, settings, site, cursor.levels, site.percentages, cursor.stocks)) {
    let earliest = phase.start;
    let possible = true;
    for (const [index, amount] of cost.entries()) {
      const needed = new Fraction(amount).subtract(phase.stocks[index]);
      if (needed.numerator <= 0n) continue;
      if (phase.capacity[index] < amount || phase.hourly[index].numerator <= 0n) {
        possible = false;
        break;
      }
      const time = phase.start.add(needed.multiply(new Fraction(HOUR)).divide(phase.hourly[index]));
      if (earliest.lessThan(time)) earliest = time;
    }
    if (!possible) continue;
    const wait = earliest.ceil();
    const candidate = new Fraction(wait);
    if (phase.stop?.lessThan(candidate)) continue;
    const available = accrue(phase.stocks, phase.hourly, phase.capacity, candidate.subtract(phase.start));
    if (available.every((stock, index) => !stock.lessThan(new Fraction(cost[index])))) return wait;
  }
  return null;
}

export function projectJob(rules: Registry, settings: Settings, site: Site, cursor: Cursor, building: Building,
  operation: ConstructionOperation) {
  const offer = quote(rules, settings, site, cursor, building, operation);
  const {cost, duration, level, reason, power} = offer;
  let start: number | null = null;
  let due: number | null = null;
  let warning = reason;
  if (!reason && cursor.time === null) warning = "En attente d’un chantier précédent.";
  if (!reason && cursor.time !== null) {
    const wait = funding(rules, settings, site, cursor, cost);
    if (wait === null || BigInt(cursor.time) + wait + duration > BigInt(MAX_MS)) {
      warning = "Réserves insuffisantes à l’heure prévue. Démarrage indéterminé.";
    } else {
      const duringWait = produceStocks(rules, settings, site, cursor.levels, site.percentages, cursor.stocks, Number(wait));
      if (!enoughConstructionPower(rules, settings, site, {...cursor, stocks: duringWait}, power)) {
        warning = "Puissance nette insuffisante à l’heure prévue.";
      } else {
        start = cursor.time + Number(wait);
        due = start + Number(duration);
        if (wait > 0n) warning = "Réserves insuffisantes à l’heure prévue. Démarrage retardé.";
        const paid = duringWait.map((stock, index) => stock.subtract(new Fraction(cost[index])));
        cursor.stocks = produceStocks(rules, settings, site, cursor.levels, site.percentages, paid, Number(duration));
      }
    }
  }
  cursor.time = due;
  if (!reason) cursor.levels = {...cursor.levels, [building.id]: level};
  return {level, cost: cost.map(String), start_ms: start, due_ms: due, warning};
}
