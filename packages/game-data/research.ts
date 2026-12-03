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
  ["survey", "Détection à distance", "Identifie les installations rivales", "logistics", 2, [140, 740, 110], "1.85", {},
    "Dès le niveau 1, les rapports d’espionnage indiquent les installations de la colonie observée."],
  ["automation", "Planification de flotte", "Ajoute des créneaux de flotte", "logistics", 1, [100, 290, 240], "1.9", {},
    "Ajoute un créneau par niveau aux deux créneaux initiaux, jusqu’à dix."],
  ["cartography", "Cartographie stellaire", "Débloque la colonisation", "logistics", 3, [2800, 5100, 2200], "1.7", {survey: 3, impulse: 2},
    "Permet l’assemblage du vaisseau de colonisation au niveau 1."],
  ["relay", "Réseau de laboratoires", "Associe les laboratoires", "logistics", 7, [145000, 286000, 96000], "1.85", {automation: 6, manifold: 2},
    "Ajoute par niveau un laboratoire distant éligible au calcul de durée. Les laboratoires les plus avancés sont retenus."],
  ["gravimetry", "Contrôle de la gravité", "Exige une forte puissance", "industry", 10, [0, 0, 0], "2.6", {manifold: 5, induction: 8},
    "Exige une puissance nette de 180 000 au premier niveau, multipliée par 2,6 à chaque niveau.", "Plateformes gravimétriques."],
  ["combustion", "Propulsion chimique", "Accélère les moteurs légers", "navigation", 1, [200, 80, 265], "1.8", {},
    "Augmente de 10 % par niveau la vitesse de l’éclaireur et du cargo. Le niveau 1 débloque le cargo de transfert."],
  ["impulse", "Propulsion plasma", "Accélère les moteurs plasma", "navigation", 2, [1050, 1550, 220], "1.9", {induction: 1},
    "Augmente de 10 % par niveau la vitesse du vaisseau de colonisation."],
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
  miningBonusScale: 1000,
  demolitionDiscount: {percentPerLevel: 3, maxPercent: 60},
  durationDivisor: 900,
  minimumDurationMs: 1000n,
};

// GestOgame V1.2, DB!C67:G82.
const costsV2: Partial<Record<string, Technology["baseCosts"]>> = {
  induction: [0, 800, 400],
  optics: [200, 100, 0],
  ions: [1_000, 300, 100],
  manifold: [0, 4_000, 2_000],
  catalysis: [2_000, 4_000, 1_000],
  survey: [200, 1_000, 200],
  automation: [0, 400, 600],
  cartography: [4_000, 8_000, 4_000],
  relay: [240_000, 400_000, 160_000],
  gravimetry: [0, 0, 0],
  combustion: [400, 0, 600],
  impulse: [2_000, 4_000, 600],
  warp: [10_000, 20_000, 6_000],
  targeting: [800, 200, 0],
  shielding: [200, 600, 0],
  armor: [1_000, 0, 0],
};
const descriptionsV2: Partial<Record<string, string>> = {
  induction: "Ajoute 0,01 par niveau à la base de l’exponentielle qui détermine la puissance des réacteurs de fusion.",
  catalysis: "Augmente la production des mines de 1 % en alliage, 0,66 % en silice et 0,33 % en volatils par niveau.",
  gravimetry: "Exige une puissance nette de 300 000 au premier niveau, multipliée par trois à chaque niveau.",
};

export const researchV2 = {
  ...researchV1,
  version: 2,
  miningBonuses: [100, 66, 33],
  miningBonusScale: 10_000,
  technologies: researchV1.technologies.map((technology): Technology => ({
    ...technology, baseCosts: costsV2[technology.id] ?? technology.baseCosts,
    costMultiplier: technology.id === "cartography" ? "1.75" : technology.id === "gravimetry" ? "3" : "2",
    basePower: technology.id === "gravimetry" ? 300_000 : 0,
    description: descriptionsV2[technology.id] ?? technology.description,
  })),
};

export function researchRegistry(version: number) {
  if (version === researchV2.version) return researchV2;
  if (version !== researchV1.version) throw new Error(`Version de recherche inconnue ${version}.`);
  return researchV1;
}
