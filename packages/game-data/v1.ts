import type { Building } from "../shared/index.js";
import type { Registry } from "./index.js";

export const buildingPricing = {costFormula: "exponential", roundingMode: "floor", maxLevel: 100} as const;

type BuildingData = Omit<Building, keyof typeof buildingPricing>;
const data: Omit<Registry, "buildings"> & {buildings: BuildingData[]} = {
  "version": 1,
  "constructionUsesEconomySpeed": false,
  "homeDiameter": 12800,
  "resources": [
    "alloy",
    "silica",
    "volatiles"
  ],
  "starting_stock": [
    440,
    240,
    90
  ],
  "base_hourly": [
    36,
    24,
    8
  ],
  "base_capacity": [
    6000,
    6000,
    6000
  ],
  "base_power": 12,
  "base_fields": 140,
  "settings": {
    "bot_count": 0,
    "bot_difficulty": "normal",
    "bot_attacks": true,
    "global_speed": "1",
    "economy_speed": "1",
    "construction_speed": "1",
    "research_speed": "1",
    "fleet_peaceful_speed": "1",
    "fleet_war_speed": "1",
    "fleet_holding_speed": "1",
    "fleet_fuel": "1",
    "production_alloy": "1",
    "production_silica": "1",
    "production_volatiles": "1",
    "power_output": "1",
    "power_demand": "1",
    "building_cost": "1",
    "storage": "1",
    "galaxies": 8,
    "systems": 240,
    "positions": 12,
    "extra_fields": 0,
    "offline": true,
    "offline_limit_hours": null,
    "admin": true,
    "overrides": {}
  },
  "buildings": [
    {
      "id": "foundry",
      "name": "Fonderie d’alliages",
      "role": "Produit de l’alliage",
      "english_name": "Alloy Foundry",
      "description": "Sépare les métaux du régolithe et coule les alliages de structure.",
      "kind": "production",
      "baseCosts": [
        95,
        30,
        0
      ],
      "costMultiplier": [
        "3/2",
        "8/5",
        "1/1"
      ],
      "seconds": 36,
      "output": [
        48,
        0,
        0
      ],
      "demand": 9,
      "power": 0,
      "capacity": [
        0,
        0,
        0
      ],
      "requires": {}
    },
    {
      "id": "crystal_garden",
      "name": "Usine de silice",
      "role": "Produit de la silice",
      "english_name": "Silica Plant",
      "description": "Fait croître des réseaux cristallins dans des serres sous pression.",
      "kind": "production",
      "baseCosts": [
        70,
        55,
        0
      ],
      "costMultiplier": [
        "8/5",
        "3/2",
        "1/1"
      ],
      "seconds": 42,
      "output": [
        0,
        33,
        0
      ],
      "demand": 11,
      "power": 0,
      "capacity": [
        0,
        0,
        0
      ],
      "requires": {}
    },
    {
      "id": "cryopump",
      "name": "Extracteur de volatils",
      "role": "Produit des volatils",
      "english_name": "Volatiles Extractor",
      "description": "Condense les composés volatils. Les colonies froides améliorent son rendement.",
      "kind": "production",
      "baseCosts": [
        110,
        55,
        10
      ],
      "costMultiplier": [
        "8/5",
        "8/5",
        "7/4"
      ],
      "seconds": 54,
      "output": [
        0,
        0,
        22
      ],
      "demand": 15,
      "power": 0,
      "capacity": [
        0,
        0,
        0
      ],
      "requires": {
        "array": 1
      }
    },
    {
      "id": "array",
      "name": "Centrale solaire",
      "role": "Produit de l’énergie",
      "english_name": "Solar Power Plant",
      "description": "Capte le rayonnement de l’étoile. Les orbites intérieures sont mieux exposées.",
      "kind": "energy",
      "baseCosts": [
        80,
        40,
        0
      ],
      "costMultiplier": [
        "3/2",
        "3/2",
        "1/1"
      ],
      "seconds": 31,
      "output": [
        0,
        0,
        0
      ],
      "demand": 0,
      "power": 30,
      "capacity": [
        0,
        0,
        0
      ],
      "requires": {}
    },
    {
      "id": "vault",
      "name": "Dépôt polyvalent",
      "role": "Stocke les trois ressources",
      "english_name": "General Warehouse",
      "description": "Étend la capacité de stockage des trois ressources de la colonie.",
      "kind": "storage",
      "baseCosts": [
        160,
        60,
        15
      ],
      "costMultiplier": [
        "7/4",
        "8/5",
        "3/2"
      ],
      "seconds": 58,
      "output": [
        0,
        0,
        0
      ],
      "demand": 0,
      "power": 0,
      "capacity": [
        2500,
        1800,
        1200
      ],
      "requires": {}
    },
    {
      "id": "fabricator",
      "name": "Atelier de construction",
      "role": "Accélère les chantiers",
      "english_name": "Construction Workshop",
      "description": "Accélère les chantiers suivants par fabrication automatisée.",
      "kind": "facility",
      "baseCosts": [
        180,
        100,
        35
      ],
      "costMultiplier": [
        "9/5",
        "7/4",
        "8/5"
      ],
      "seconds": 70,
      "output": [
        0,
        0,
        0
      ],
      "demand": 0,
      "power": 0,
      "capacity": [
        0,
        0,
        0
      ],
      "requires": {
        "foundry": 1,
        "array": 1
      }
    }
  ]
};

const v1: Registry = {...data, buildings: data.buildings.map(entry => ({...entry, ...buildingPricing}))};
export default v1;
