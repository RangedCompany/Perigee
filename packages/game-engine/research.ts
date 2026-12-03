import { and, desc, eq, ne } from "drizzle-orm";
import type { Database } from "../database/index.js";
import { events, type universes } from "../database/schema.js";
import { economy, HOUR, type EconomySite } from "../formulas/index.js";
import { calculateCost } from "../formulas/cost.js";
import { Fraction } from "../formulas/fraction.js";
import type { Registry } from "../game-data/index.js";
import { institute, researchRegistry } from "../game-data/research.js";
import { GameError, integer, MAX_MS, type ResearchJob, type ResearchOffer, type Technology } from "../shared/index.js";

type World = typeof universes.$inferSelect;
type Site = EconomySite & {id: number; levels: Record<string, number>; percentages: Record<string, number>; stocks: Fraction[]};
type Institute = {colony: number; level: number};

function researchJob({payload, id, colony_id, due_ms, status, resolved_ms}: typeof events.$inferSelect): ResearchJob {
  if (!("technology" in payload)) throw new Error("Événement de recherche invalide.");
  return {...payload, id, colony_id, due_ms, status, resolved_ms};
}

export function activeResearch(db: Database, universe: number) {
  const active = db.select().from(events).where(and(eq(events.universe_id, universe), eq(events.kind, "research"),
    eq(events.status, "pending"))).get();
  return active ? researchJob(active) : null;
}

export function researchHistory(db: Database, universe: number) {
  return db.select().from(events).where(and(eq(events.universe_id, universe), eq(events.kind, "research"),
    ne(events.status, "pending"))).orderBy(desc(events.resolved_ms), desc(events.id)).limit(10).all().map(researchJob);
}

export function researchNetwork(world: World, sites: Site[]): Institute[] {
  const links = world.research_levels.relay ?? 0;
  if (!links) return [];
  return sites.flatMap(({id, levels}) => levels.institute ? [{colony: id, level: levels.institute}] : [])
    .sort((a, b) => b.level - a.level || a.colony - b.colony).slice(0, links + 1);
}

export function researchOffers(world: World, rules: Registry, site: Site, network: Institute[], active: ResearchJob | null) {
  const {technologies, durationDivisor, minimumDurationMs} = researchRegistry(world.research_version);
  const levels = world.research_levels;
  const localLevel = site.levels.institute ?? 0;
  const distant = network.filter(other => other.colony !== site.id);
  const localPower = economy(rules, world.settings, site, site.levels, site.percentages, site.stocks[2].numerator > 0n);
  const speed = Fraction.parse(world.settings.global_speed).multiply(Fraction.parse(world.settings.research_speed));
  return technologies.map((technology): ResearchOffer => {
    const {id, name, role, group, description, outlook, instituteLevel, requires, costMultiplier, maxLevel} = technology;
    const level = (levels[id] ?? 0) + 1;
    const valid = level <= maxLevel;
    const cost = valid ? calculateCost(technology, level) : [0n, 0n, 0n];
    const power = valid && technology.basePower ? powerThreshold(technology, level) : 0n;
    const lab_level = localLevel + distant.filter(item => item.level >= instituteLevel).slice(0, levels.relay ?? 0)
      .reduce((sum, item) => sum + item.level, 0);
    const workload = cost.reduce((sum, value) => sum + value, 0n);
    const duration = new Fraction(workload * BigInt(HOUR), durationDivisor * (1 + lab_level)).divide(speed).ceil();
    const durationMs = duration < minimumDurationMs ? minimumDurationMs : duration;
    let reason: string | null = null;
    if (!valid) reason = "Niveau maximal atteint.";
    else if (active) reason = "Une recherche est déjà en cours dans cet univers.";
    else if (localLevel < instituteLevel) reason = `${institute.name} niveau ${instituteLevel} requis.`;
    else if (Object.entries(requires).some(([key, required]) => (levels[key] ?? 0) < required)) reason = "Prérequis incomplets.";
    else if (power > 0n && localPower.generated.subtract(localPower.demand).lessThan(new Fraction(power))) {
      reason = "Puissance nette insuffisante.";
    } else if (cost.some((value, index) => site.stocks[index].lessThan(new Fraction(value)))) {
      reason = "Réserves insuffisantes.";
    } else if (durationMs > BigInt(MAX_MS - world.simulated_ms)) reason = "L’échéance dépasse la plage de l’horloge.";
    return {id, name, role, group, description, outlook, instituteLevel, requires, costMultiplier, maxLevel,
      level, cost: cost.map(String), power: String(power), lab_level, reason,
      duration_ms: valid && durationMs <= BigInt(MAX_MS) ? Number(durationMs) : null};
  });
}

function powerThreshold(technology: Technology, level: number) {
  return calculateCost({...technology, baseCosts: [technology.basePower]}, level)[0];
}

export function researchAction(db: Database, world: World, rules: Registry, site: Site, sites: Site[],
  action: "research" | "cancelResearch", data: Record<string, unknown>) {
  const active = activeResearch(db, world.id);
  if (action === "cancelResearch") {
    const event = integer(data.event, 1, MAX_MS, "Recherche");
    if (active?.id !== event || active.colony_id !== site.id) throw new GameError("Cette recherche n’est plus disponible.");
    site.stocks = site.stocks.map((stock, index) => stock.add(Fraction.parse(active.cost[index])));
    db.update(events).set({status: "cancelled", resolved_ms: world.simulated_ms}).where(eq(events.id, active.id)).run();
    return;
  }
  const offer = researchOffers(world, rules, site, researchNetwork(world, sites), active)
    .find(item => item.id === data.technology);
  if (!offer) throw new GameError("Technologie inconnue.");
  if (offer.level !== data.level) throw new GameError("Le niveau a changé. Actualisez la fiche.");
  if (offer.reason || offer.duration_ms === null) throw new GameError(offer.reason ?? "Durée de recherche invalide.");
  const start = world.simulated_ms;
  site.stocks = site.stocks.map((stock, index) => stock.subtract(Fraction.parse(offer.cost[index])));
  db.insert(events).values({
    universe_id: world.id, colony_id: site.id, due_ms: start + offer.duration_ms, kind: "research",
    payload: {technology: offer.id, level: offer.level, cost: offer.cost, start_ms: start},
  }).run();
}
