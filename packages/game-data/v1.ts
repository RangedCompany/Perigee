import type { Registry } from "./index.js";

const v1: Registry = {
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
  "max_level": 100,
  "base_fields": 140,
  "settings": {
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
      "name": "Fonderie orbitale",
      "english_name": "Orbital Foundry",
      "description": "Sépare les métaux du régolithe et coule les alliages de structure.",
      "kind": "production",
      "cost": [
        95,
        30,
        0
      ],
      "growth": [
        [
          3,
          2
        ],
        [
          8,
          5
        ],
        [
          1,
          1
        ]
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
      "name": "Jardin silicaté",
      "english_name": "Silicate Garden",
      "description": "Fait croître des réseaux cristallins dans des serres sous pression.",
      "kind": "production",
      "cost": [
        70,
        55,
        0
      ],
      "growth": [
        [
          8,
          5
        ],
        [
          3,
          2
        ],
        [
          1,
          1
        ]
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
      "name": "Station cryogénique",
      "english_name": "Cryogenic Station",
      "description": "Condense les composés volatils. Les colonies froides améliorent son rendement.",
      "kind": "production",
      "cost": [
        110,
        55,
        10
      ],
      "growth": [
        [
          8,
          5
        ],
        [
          8,
          5
        ],
        [
          7,
          4
        ]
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
      "name": "Champ photovoltaïque",
      "english_name": "Photovoltaic Array",
      "description": "Capte le rayonnement de l’étoile. Les orbites intérieures sont mieux exposées.",
      "kind": "energy",
      "cost": [
        80,
        40,
        0
      ],
      "growth": [
        [
          3,
          2
        ],
        [
          3,
          2
        ],
        [
          1,
          1
        ]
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
      "name": "Bastion logistique",
      "english_name": "Logistics Vault",
      "description": "Étend la capacité de stockage des trois ressources de la colonie.",
      "kind": "storage",
      "cost": [
        160,
        60,
        15
      ],
      "growth": [
        [
          7,
          4
        ],
        [
          8,
          5
        ],
        [
          3,
          2
        ]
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
      "name": "Atelier de fabrication",
      "english_name": "Fabrication Workshop",
      "description": "Accélère les chantiers suivants par fabrication automatisée.",
      "kind": "facility",
      "cost": [
        180,
        100,
        35
      ],
      "growth": [
        [
          9,
          5
        ],
        [
          7,
          4
        ],
        [
          8,
          5
        ]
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

export default v1;
