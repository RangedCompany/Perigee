import { constructionCost, constructionTime, economy, HOUR, produceStocks, storageCapacity } from "../packages/formulas/index.js";
import { cumulativeLevelCost } from "../packages/formulas/cost.js";
import { Fraction } from "../packages/formulas/fraction.js";
import { currentRules, registry, settingsFor, type Registry } from "../packages/game-data/index.js";
import { funding } from "../packages/game-engine/construction.js";
import { MAX_MS, type Building } from "../packages/shared/index.js";

const requestedLevels = [1, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100];
const previous = registry(2);
const settings = settingsFor("standard", {});
const site = {position: 8, temperature: -20, percentages: {}, fields: currentRules.base_fields};
const empty = [new Fraction(0), new Fraction(0), new Fraction(0)];
const vector = (items: readonly (bigint | string)[]) => items.join(" / ");

function percentage(before: bigint, after: bigint) {
  if (!before) return "—";
  const delta = after - before;
  const hundredths = (delta < 0n ? -delta : delta) * 10_000n / before;
  return `${delta < 0n ? "−" : delta > 0n ? "+" : ""}${hundredths / 100n},${String(hundredths % 100n).padStart(2, "0")} %`;
}

function elapsed(ms: bigint) {
  if (ms === 0n) return "0 s";
  if (ms < 60_000n) return `${(ms + 999n) / 1000n} s`;
  if (ms < BigInt(HOUR)) return `${(ms + 59_999n) / 60_000n} min`;
  if (ms < BigInt(48 * HOUR)) {
    const minutes = (ms + 59_999n) / 60_000n;
    return `${minutes / 60n} h ${String(minutes % 60n).padStart(2, "0")}`;
  }
  return `${(ms + BigInt(24 * HOUR) - 1n) / BigInt(24 * HOUR)} j`;
}

function scenario(entry: Building, level: number) {
  const peers = Math.min(12, Math.floor(level / 3));
  const storage = Math.min(8, peers);
  const levels: Record<string, number> = {
    foundry: peers, crystal_garden: peers, cryopump: peers, array: peers * 2,
    alloy_vault: storage, silica_vault: storage, volatile_vault: storage,
    [entry.id]: level - 1,
  };
  for (const [id, required] of Object.entries(entry.requires)) levels[id] = Math.max(required, levels[id] ?? 0);
  if (entry.id === "fusion") levels.array = Math.max(4, levels.array);
  return levels;
}

function timeToFund(rules: Registry, entry: Building, cost: bigint[], levels: Record<string, number>, duration: bigint,
  fields = site.fields) {
  if (entry.legacy) return "hérité";
  if (Object.values(levels).reduce((a, b) => a + b, 0) >= fields) return "parcelles";
  const capacity = storageCapacity(rules, settings, levels);
  const limits = ["alliage", "silice", "volatils"].filter((_, index) => cost[index] > capacity[index]);
  if (limits.length) return `stockage (${limits.join(", ")})`;
  const wait = funding(rules, settings, site, {time: 0, levels, stocks: empty}, cost);
  if (wait === null) return "débit insuffisant";
  if (wait + duration > BigInt(MAX_MS)) return `${elapsed(wait)} (hors horloge)`;
  return elapsed(wait);
}

function outputGain(entry: Building, level: number, levels: Record<string, number>, before: bigint[], after: bigint[]) {
  const index = entry.output.findIndex(amount => amount > 0);
  if (index < 0) return ["—", "—"];
  const rate = (at: Record<string, number>) => economy(currentRules, settings, site, at, site.percentages, false).hourly[index];
  const gain = rate({...levels, [entry.id]: level}).subtract(rate(levels));
  const milli = gain.multiply(new Fraction(1000)).floor();
  const magnitude = milli < 0n ? -milli : milli;
  const readableGain = `${milli < 0n ? "−" : ""}${magnitude / 1000n},${String(magnitude % 1000n).padStart(3, "0")}`;
  if (gain.numerator <= 0n || after[index] === 0n) return [readableGain, "—"];
  const amortization = (cost: bigint) => elapsed(new Fraction(cost * BigInt(HOUR)).divide(gain).ceil());
  return [String(gain), `${amortization(before[index])} → ${amortization(after[index])}`];
}

console.log(`# Simulation des coûts v2 et v3

Comparaison à ×1. Les vecteurs représentent l’alliage, la silice et les volatils. Les écarts comparent le coût marginal v3 au coût marginal v2, au centième de pourcentage tronqué. Les cumuls additionnent les coûts entiers du niveau 1 jusqu’au niveau indiqué. Les délais positifs sont arrondis par excès à la seconde, minute ou journée selon l’échelle.

Chaque niveau compare deux colonies identiques sur une planète en position 8, à −20 °C, sans réserves, avec un réglage de rendement à 100 %. Le bâtiment étudié commence au niveau précédent. Les autres mines ont un niveau égal au tiers du niveau cible arrondi à l’inférieur, plafonné à 12. Le champ photovoltaïque est à deux fois ce niveau, avec un minimum de 4 pour le scénario fusion. Les autres bastions plafonnent au niveau 8 et les prérequis sont présents. Les cas « stockage » ou « parcelles » signalent les limites de cette configuration sur 163 parcelles. Les niveaux 75 et 100 restent des tests de coût lorsqu’une colonie standard ne peut pas les porter dans cette configuration.

Le délai de financement est calculé avec le moteur, à partir de stocks vides, en tenant compte du rendement, de l’énergie et du carburant. Le chantier commence ensuite pour la durée indiquée. Le gain horaire net est affiché au millième et le retour des mines divise le coût dans leur propre ressource par ce gain exact. Il exclut les autres ressources investies et les bâtiments de soutien. Il s’agit d’un retour partiel, en v2 puis en v3. La station cryogénique produit des volatils mais n’en coûte aucun. Son délai de financement et son gain horaire restent comparables.
`);

for (const entry of currentRules.buildings) {
  const old = previous.buildings.find(item => item.id === entry.id)!;
  console.log(`\n## ${entry.name}\n`);
  console.log("| Niv. | Coût v2 | Coût v3 | Écart | Cumul v2 | Cumul v3 | Financement v2 → v3 | Durée | Gain net/h | Retour partiel v2 → v3 |");
  console.log("|---:|---|---|---|---|---|---|---|---:|---|");
  for (const level of requestedLevels.filter(level => level <= entry.maxLevel)) {
    const levels = scenario(entry, level);
    const before = constructionCost(old, level, settings);
    const after = constructionCost(entry, level, settings);
    const duration = constructionTime(currentRules, entry, level, levels.fabricator ?? 0, settings);
    const wait = [timeToFund(previous, old, before, levels, duration), timeToFund(currentRules, entry, after, levels, duration)];
    const [gain, payback] = outputGain(entry, level, levels, before, after);
    const delta = before.map((cost, index) => percentage(cost, after[index]));
    console.log(`| ${level} | ${vector(before)} | ${vector(after)} | ${vector(delta)} | ${vector(cumulativeLevelCost(old, 0, level))} | ${vector(cumulativeLevelCost(entry, 0, level))} | ${wait.join(" → ")} | ${elapsed(duration)} | ${gain} | ${payback} |`);
  }
}

const opening = ["array", "foundry", "crystal_garden", "cryopump", "foundry", "array", "crystal_garden", "cryopump", "fabricator"];
function playOpening(rules: Registry) {
  const levels: Record<string, number> = {};
  let time = 0;
  let stocks = rules.starting_stock.map(value => new Fraction(value));
  return opening.map(id => {
    const entry = rules.buildings.find(building => building.id === id)!;
    const level = (levels[id] ?? 0) + 1;
    const cost = constructionCost(entry, level, settings);
    const wait = funding(rules, settings, site, {time, levels, stocks}, cost);
    if (wait === null || wait > BigInt(MAX_MS)) throw new Error(`Ouverture non finançable pour ${id}.`);
    const funded = produceStocks(rules, settings, site, levels, site.percentages, stocks, Number(wait));
    const paid = funded.map((stock, index) => stock.subtract(new Fraction(cost[index])));
    const duration = Number(constructionTime(rules, entry, level, levels.fabricator ?? 0, settings));
    stocks = produceStocks(rules, settings, site, levels, site.percentages, paid, duration);
    time += Number(wait) + duration;
    levels[id] = level;
    return {entry, level, time: elapsed(BigInt(time))};
  });
}

console.log(`
## Ouverture à partir des réserves initiales

Ordre fixe, sans attente volontaire. Le temps cumulé englobe la collecte des ressources et les chantiers. Les stocks de départ sont de 500 alliages, 500 silices et 0 volatil. La première installation de l’atelier attend les volatils produits par la station cryogénique.

| Chantier achevé | Temps cumulé v2 | Temps cumulé v3 |
|---|---|---|`);
const openingV2 = playOpening(previous);
playOpening(currentRules).forEach(({entry, level, time}, index) =>
  console.log(`| ${entry.name} ${level} | ${openingV2[index].time} | ${time} |`));

console.log(`
## Scénario tardif avec parcelles supplémentaires

Colonie personnalisée de 663 parcelles, au même climat et à ×1. Les autres mines sont à la moitié du niveau cible, arrondie à l’inférieur. Le solaire est dimensionné pour la demande avant le chantier, dans la limite de 100. Chaque bastion est dimensionné pour le coût de sa ressource sans compter son propre coût de construction. Il s’agit d’un temps de financement marginal à partir de stocks vides, pas d’une simulation de partie depuis le jour 1.

| Bâtiment | Niv. | Bastions v2 | Bastions v3 | Financement v2 | Financement v3 |
|---|---:|---|---|---|---|`);
const vaults = ["alloy_vault", "silica_vault", "volatile_vault"];
function lateScenario(rules: Registry, entry: Building, level: number) {
  const peers = Math.floor(level / 2);
  const levels: Record<string, number> = {
    foundry: peers, crystal_garden: peers, cryopump: peers, [entry.id]: level - 1,
  };
  const demand = economy(rules, settings, site, levels, site.percentages, false).demand;
  const solar = economy(rules, settings, site, {array: 1}, site.percentages, false).generated;
  levels.array = Math.min(100, Number(demand.divide(solar).ceil()));
  const cost = constructionCost(entry, level, settings);
  for (const [index, id] of vaults.entries()) {
    levels[id] = 0;
    const vault = rules.buildings.find(building => building.id === id)!;
    while (levels[id] < vault.maxLevel && storageCapacity(rules, settings, levels)[index] < cost[index]) levels[id]++;
  }
  const duration = constructionTime(rules, entry, level, levels.fabricator ?? 0, settings);
  return {vaultLevels: vaults.map(id => String(levels[id])), wait: timeToFund(rules, entry, cost, levels, duration, 663)};
}

for (const entry of currentRules.buildings.filter(item => item.kind === "production" || item.kind === "facility")) {
  const old = previous.buildings.find(item => item.id === entry.id)!;
  for (const level of [30, 50, 75, 100]) {
    const before = lateScenario(previous, old, level);
    const after = lateScenario(currentRules, entry, level);
    console.log(`| ${entry.name} | ${level} | ${vector(before.vaultLevels)} | ${vector(after.vaultLevels)} | ${before.wait} | ${after.wait} |`);
  }
}
