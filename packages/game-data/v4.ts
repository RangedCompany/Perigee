import type { Building } from "../shared/index.js";
import { buildingPricing } from "./v1.js";
import type { Registry } from "./index.js";

// GestOgame V1.2, DB!C39:I54.
const balancing: Partial<Record<string, Partial<Building>>> = {
  foundry: {baseCosts: [60, 15, 0], output: [30, 0, 0], demand: 10},
  crystal_garden: {baseCosts: [48, 24, 0], output: [0, 20, 0], demand: 10},
  cryopump: {baseCosts: [225, 75, 0], output: [0, 0, 10], demand: 20},
  array: {baseCosts: [75, 30, 0], power: 20},
  fabricator: {baseCosts: [400, 120, 200], costMultiplier: "2"},
  institute: {baseCosts: [200, 400, 200], costMultiplier: "2"},
  shipyard: {baseCosts: [400, 200, 100], costMultiplier: "2"},
};

const facilityDefaults = {
  ...buildingPricing, costMultiplier: "2", kind: "facility", requires: {},
  output: [0, 0, 0], demand: 0, power: 0, capacity: [0, 0, 0],
} satisfies Partial<Building>;

const facilities: Building[] = [
  {...facilityDefaults, id: "supply_terminal", name: "Terminal de ravitaillement", english_name: "Supply Terminal",
    role: "Prévu · ravitaillement des flottes", description: "Centralise les réserves destinées aux flottes en stationnement.",
    baseCosts: [20_000, 40_000, 0], seconds: 180},
  {...facilityDefaults, id: "interceptor_silo", name: "Silo d’interception", english_name: "Interceptor Silo",
    role: "Prévu · stockage des intercepteurs", description: "Abrite les réserves d’intercepteurs de la défense planétaire.",
    baseCosts: [20_000, 20_000, 1_000], seconds: 180},
  {...facilityDefaults, id: "microfactory", name: "Atelier de microfabrication", english_name: "Microfactory",
    role: "Accélère les chantiers et la fabrication", description: "Divise par deux la durée des travaux et des lots à chaque niveau.",
    baseCosts: [1_000_000, 500_000, 100_000], seconds: 600, requires: {fabricator: 10},
    researchRequires: {automation: 10}},
  {...facilityDefaults, id: "terrain_expander", name: "Complexe d’extension du terrain", english_name: "Terrain Expansion Complex",
    role: "Ajoute des parcelles", description: "Stabilise de nouveaux plateaux. Ajoute 5 parcelles aux niveaux impairs et 6 aux niveaux pairs.",
    baseCosts: [0, 50_000, 100_000], seconds: 240, requires: {microfactory: 1},
    researchRequires: {induction: 12}, basePowerRequired: 1_000},
  {...facilityDefaults, id: "repair_dock", name: "Dock de réparation orbital", english_name: "Orbital Repair Dock",
    role: "Prévu · réparation après combat", description: "Accueille en orbite les coques endommagées. Sa construction ne prend pas de parcelle.",
    baseCosts: [200, 0, 50], seconds: 100, requires: {shipyard: 2}, costMultiplier: "5",
    basePowerRequired: 50, orbital: true},
];

export function withGestOgameBalance(previous: Registry): Registry {
  return {...previous, version: 4, buildings: [
    ...previous.buildings.map(entry => ({...entry, ...balancing[entry.id]})), ...facilities,
  ]};
}
