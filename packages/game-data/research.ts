import type { Building, Technology } from "../shared/index.js";

export const institute: Building = {
  id: "institute", name: "Laboratoire de recherche", role: "Accélère les recherches", english_name: "Research Lab",
  description: "Établit les protocoles de recherche et réduit la durée des études menées depuis cette colonie.",
  kind: "facility", baseCosts: [180, 320, 0], costMultiplier: "1.85", costFormula: "exponential",
  roundingMode: "floor", maxLevel: 30, seconds: 95, output: [0, 0, 0], power: 0, demand: 0,
  capacity: [0, 0, 0], requires: {},
};

type Definition = [
  id: string, name: string, role: string, group: Technology["group"], lab: number, cost: Technology["baseCosts"],
  multiplier: string, requires: Technology["requires"], description: string, outlook?: string,
];

const definitions: Definition[] = [
  ["induction", "Optimisation de la fusion", "Renforce la fusion", "industry", 1, [80, 450, 120], "1.8", {},
    "Augmente de 6 % par niveau la puissance des réacteurs de fusion."],
  ["optics", "Optique laser", "Prévu · batteries laser", "industry", 1, [260, 170, 0], "1.85", {},
    "Stabilise des faisceaux de lumière cohérente.", "Batteries à faisceau."],
  ["ions", "Démolition ionique", "Réduit le coût des démolitions", "industry", 3, [440, 860, 160], "1.9", {optics: 2},
    "Réduit les coûts de démolition de 3 % par niveau, jusqu’à 60 %.", "Batteries ioniques et intercepteurs."],
  ["manifold", "Physique du transit", "Prévu · fret interstellaire", "navigation", 5, [400, 2600, 1300], "1.95", {induction: 4, shielding: 2},
    "Modélise les déformations utilisables pour le transit interstellaire.", "Fret de transit et installations orbitales."],
  ["catalysis", "Optimisation minière", "Augmente la production", "industry", 5, [1450, 2900, 980], "2.05", {ions: 3, induction: 5},
    "Augmente la production des mines de 0,8 % en alliage, 0,5 % en silice et 0,4 % en volatils par niveau."],
  ["survey", "Détection à distance", "Prévu · sondes", "logistics", 2, [140, 740, 110], "1.85", {},
    "Localise des signatures faibles à partir de mesures distantes.", "Sondes et renseignement orbital."],
  ["automation", "Planification de flotte", "Prévu · créneaux de flotte", "logistics", 1, [100, 290, 240], "1.9", {},
    "Exécute plusieurs plans de navigation simultanément.", "Créneaux d’opération."],
  ["cartography", "Cartographie stellaire", "Prévu · colonisation", "logistics", 3, [2800, 5100, 2200], "1.7", {survey: 3, impulse: 2},
    "Trace des routes au-delà des systèmes habités.", "Colonisation et expéditions."],
  ["relay", "Réseau de laboratoires", "Associe les laboratoires", "logistics", 7, [145000, 286000, 96000], "1.85", {automation: 6, manifold: 2},
    "Ajoute par niveau un laboratoire distant éligible au calcul de durée. Les laboratoires les plus avancés sont retenus."],
  ["gravimetry", "Contrôle de la gravité", "Exige une forte puissance", "industry", 10, [0, 0, 0], "2.6", {manifold: 5, induction: 8},
    "Exige une puissance nette de 180 000 au premier niveau, multipliée par 2,6 à chaque niveau.", "Plateformes gravimétriques."],
  ["combustion", "Propulsion chimique", "Prévu · moteurs légers", "navigation", 1, [200, 80, 265], "1.8", {},
    "Améliore la poussée chimique des moteurs de proximité.", "Cargo local, éclaireurs et sondes."],
  ["impulse", "Propulsion plasma", "Prévu · moteurs plasma", "navigation", 2, [1050, 1550, 220], "1.9", {induction: 1},
    "Accélère des paquets de plasma dans une chambre magnétique.", "Intercepteurs, recycleurs et vaisseaux de colonisation."],
  ["warp", "Propulsion interstellaire", "Prévu · moteurs lourds", "navigation", 6, [6800, 13400, 3800], "2.05", {manifold: 3, impulse: 4},
    "Convertit une déformation locale en déplacement interstellaire.", "Vaisseaux lourds et cargos de transit."],
  ["targeting", "Contrôle de tir", "Prévu · armes plus précises", "defense", 3, [510, 270, 75], "1.85", {optics: 1},
    "Affine la correction des trajectoires en temps réel.", "Précision et dégâts des systèmes d’armes."],
  ["shielding", "Boucliers magnétiques", "Prévu · protection par champ", "defense", 4, [320, 460, 110], "1.95", {induction: 2},
    "Répartit un impact sur plusieurs couches de champ.", "Boucliers orbitaux et embarqués."],
  ["armor", "Blindage céramique", "Prévu · coques renforcées", "defense", 2, [710, 160, 0], "1.8", {},
    "Combine des matériaux à différentes résistances thermiques et mécaniques.", "Intégrité de la coque et des fortifications."],
];

export const researchV1 = {
  version: 1,
  technologies: definitions.map(([id, name, role, group, instituteLevel, baseCosts, costMultiplier, requires, description, outlook]): Technology =>
    ({id, name, role, group, instituteLevel, baseCosts, costMultiplier, requires, description, outlook,
      costFormula: "exponential", roundingMode: "floor", maxLevel: 40,
      basePower: id === "gravimetry" ? 180000 : 0})),
  fusionBonus: 6,
  miningBonuses: [8, 5, 4],
  demolitionDiscount: {percentPerLevel: 3, maxPercent: 60},
  durationDivisor: 900,
  minimumDurationMs: 1000n,
};

export function researchRegistry(version: number) {
  if (version !== researchV1.version) throw new Error(`Version de recherche inconnue ${version}.`);
  return researchV1;
}
