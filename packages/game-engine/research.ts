import { and, desc, eq, ne } from "drizzle-orm";
import type { Database } from "../database/index.js";
import { events, researchQueue, type universes } from "../database/schema.js";
import { economy, HOUR, produceStocks, storageCapacity, type EconomySite } from "../formulas/index.js";
import { calculateCost } from "../formulas/cost.js";
import { Fraction } from "../formulas/fraction.js";
import type { Registry } from "../game-data/index.js";
import { institute, researchRegistry } from "../game-data/research.js";
import { GameError, integer, MAX_MS, RESEARCH_LIMIT, type QueuedResearch, type ResearchJob, type ResearchOffer, type Technology } from "../shared/index.js";
import { funding } from "./construction.js";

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

function researchNetwork(world: World, sites: Site[]): Institute[] {
  const links = world.research_levels.relay ?? 0;
  if (!links) return [];
  return sites.flatMap(({id, levels}) => levels.institute ? [{colony: id, level: levels.institute}] : [])
    .sort((a, b) => b.level - a.level || a.colony - b.colony).slice(0, links + 1);
}

export function studyQuote(world: World, rules: Registry, site: Site, network: Institute[], technology: Technology, at: number | null) {
  const {durationDivisor, minimumDurationMs} = researchRegistry(world.research_version);
  const levels = world.research_levels;
  const localLevel = site.levels.institute ?? 0;
  const distant = network.filter(other => other.colony !== site.id);
  const speed = Fraction.parse(world.settings.global_speed).multiply(Fraction.parse(world.settings.research_speed));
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
  else if (localLevel < instituteLevel) reason = `${institute.name} niveau ${instituteLevel} requis.`;
  else if (Object.entries(requires).some(([key, required]) => (levels[key] ?? 0) < required)) reason = "Prérequis incomplets.";
  else if (durationMs > BigInt(MAX_MS - (at ?? 0))) reason = "L’échéance dépasse la plage de l’horloge.";
  if (!reason && power > 0n) {
    const {generated, demand} = economy(rules, world.settings, site, site.levels, site.percentages, site.stocks[2].numerator > 0n);
    if (generated.subtract(demand).lessThan(new Fraction(power))) reason = "Puissance nette insuffisante.";
  }
  const short = cost.some((value, index) => site.stocks[index].lessThan(new Fraction(value)));
  if (!reason && short) {
    const capacity = storageCapacity(rules, world.settings, site.levels);
    if (cost.some((value, index) => value > capacity[index] && site.stocks[index].lessThan(new Fraction(value)))) {
      reason = "Capacité de stockage insuffisante pour cette recherche.";
    }
  }
  let start: number | null = null;
  let due: number | null = null;
  let funding_warning: string | null = null;
  if (!reason && at !== null) {
    const wait = short ? funding(rules, world.settings, site, {time: at, levels: site.levels, stocks: site.stocks}, cost) : 0n;
    if (wait === null || BigInt(at) + wait + durationMs > BigInt(MAX_MS)) {
      funding_warning = "Réserves insuffisantes · Démarrage indéterminé.";
    } else {
      start = at + Number(wait);
      due = start + Number(durationMs);
      if (wait > 0n) funding_warning = "Réserves insuffisantes · Démarrage retardé.";
    }
  } else if (!reason) funding_warning = "En attente d’une recherche précédente.";
  const offer: ResearchOffer = {id, name, role, group, description, outlook, instituteLevel, requires, costMultiplier, maxLevel,
    level, cost: cost.map(String), power: String(power), lab_level, reason, funding_warning,
    duration_ms: valid && durationMs <= BigInt(MAX_MS) ? Number(durationMs) : null};
  return {offer, start, due};
}

function powerThreshold(technology: Technology, level: number) {
  return calculateCost({...technology, baseCosts: [technology.basePower]}, level)[0];
}

export function queuedResearch(db: Database, universe: number) {
  return db.select().from(researchQueue).where(eq(researchQueue.universe_id, universe)).orderBy(researchQueue.id).all();
}

export function researchPlan(db: Database, world: World, rules: Registry, sites: Site[]) {
  const active = activeResearch(db, world.id);
  const research_levels = {...world.research_levels};
  const projected = {...world, research_levels};
  const local = new Map(sites.map(site => [site.id, {...site, research: {version: world.research_version, levels: research_levels}}]));
  const labs = [...local.values()];
  const {technologies} = researchRegistry(world.research_version);
  let time: number | null = world.simulated_ms;
  const produceBetween = (from: number, until: number) => {
    if (from === until) return;
    for (const site of labs) {
      site.stocks = produceStocks(rules, world.settings, site, site.levels, site.percentages, site.stocks, until - from);
    }
  };
  if (active) {
    produceBetween(time, active.due_ms);
    time = active.due_ms;
    research_levels[active.technology] = active.level;
  }
  const queued: QueuedResearch[] = queuedResearch(db, world.id).map(({id, colony_id, technology}) => {
    const site = local.get(colony_id)!;
    const definition = technologies.find(item => item.id === technology)!;
    const {offer, start, due} = studyQuote(projected, rules, site, researchNetwork(projected, labs), definition, time);
    if (time !== null && start !== null && due !== null) {
      produceBetween(time, start);
      site.stocks = site.stocks.map((stock, index) => stock.subtract(Fraction.parse(offer.cost[index])));
      produceBetween(start, due);
    }
    time = due;
    if (!offer.reason) research_levels[technology] = offer.level;
    return {id, colony_id, technology, level: offer.level, cost: offer.cost,
      start_ms: start, due_ms: due, warning: offer.reason ?? offer.funding_warning};
  });
  const full = queued.length + Number(Boolean(active)) >= RESEARCH_LIMIT;
  const network = researchNetwork(projected, labs);
  const offers = (colony: number) => technologies.map(technology => {
    const {offer} = studyQuote(projected, rules, local.get(colony)!, network, technology, time);
    return full ? {...offer, reason: "La file de recherche est pleine."} : offer;
  });
  const total = rules.resources.map((_, index) => String(queued.reduce(
    (sum, job) => sum + BigInt(job.cost[index]), BigInt(active?.cost[index] ?? "0"))));
  return {active, queued, planned_levels: research_levels, total, offers};
}

export function updateResearchWake(db: Database, world: World, rules: Registry, site: Site, sites: Site[],
  order: ReturnType<typeof queuedResearch>[number], at: number, startReady: boolean) {
  const technology = researchRegistry(world.research_version).technologies.find(item => item.id === order.technology)!;
  const {offer, start, due} = studyQuote(world, rules, site, researchNetwork(world, sites), technology, at);
  world.research_wake_ms = start;
  if (!startReady || start !== at || due === null) return false;
  site.stocks = site.stocks.map((stock, index) => stock.subtract(Fraction.parse(offer.cost[index])));
  db.insert(events).values({universe_id: world.id, colony_id: site.id, due_ms: due, kind: "research",
    payload: {technology: order.technology, level: offer.level, cost: offer.cost, start_ms: at}}).run();
  db.delete(researchQueue).where(eq(researchQueue.id, order.id)).run();
  world.research_wake_ms = null;
  return true;
}

export function researchAction(db: Database, world: World, rules: Registry, site: Site, sites: Site[],
  action: "research" | "cancelResearch" | "cancelQueuedResearch", data: Record<string, unknown>) {
  if (action === "cancelQueuedResearch") {
    const id = integer(data.event, 1, MAX_MS, "Recherche");
    const removed = db.delete(researchQueue).where(and(eq(researchQueue.id, id),
      eq(researchQueue.colony_id, site.id), eq(researchQueue.universe_id, world.id))).run();
    if (!removed.changes) throw new GameError("Cette recherche n’est plus en attente.");
    return;
  }
  if (action === "cancelResearch") {
    const active = activeResearch(db, world.id);
    const event = integer(data.event, 1, MAX_MS, "Recherche");
    if (active?.id !== event || active.colony_id !== site.id) throw new GameError("Cette recherche n’est plus disponible.");
    site.stocks = site.stocks.map((stock, index) => stock.add(Fraction.parse(active.cost[index])));
    db.update(events).set({status: "cancelled", resolved_ms: world.simulated_ms}).where(eq(events.id, active.id)).run();
    return;
  }
  const offer = researchPlan(db, world, rules, sites).offers(site.id)
    .find(item => item.id === data.technology);
  if (!offer) throw new GameError("Technologie inconnue.");
  if (offer.level !== data.level) throw new GameError("Le niveau a changé. Actualisez la fiche.");
  if (offer.reason) throw new GameError(offer.reason);
  db.insert(researchQueue).values({universe_id: world.id, colony_id: site.id, technology: offer.id}).run();
}
