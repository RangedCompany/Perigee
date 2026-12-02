import type { FactorKey } from "../shared/index.js";

export const serverFactors = {
  economy_speed: "Vitesse économique",
  research_speed: "Vitesse de recherche",
  fleet_peaceful_speed: "Flottes pacifiques",
  fleet_war_speed: "Flottes hostiles",
  fleet_holding_speed: "Flottes de maintien",
  fleet_fuel: "Consommation de carburant",
} as const satisfies Partial<Record<FactorKey, string>>;

type Preset = {label: string; extraFields?: number; factors: Record<keyof typeof serverFactors, string>};

export const universePresets = {
  classic: {
    label: "Classique ×1",
    extraFields: 0,
    factors: {
      economy_speed: "1", research_speed: "1",
      fleet_peaceful_speed: "1", fleet_war_speed: "1", fleet_holding_speed: "1", fleet_fuel: "1",
    },
  },
  hubble: {
    label: "Hubble FR",
    extraFields: 70,
    factors: {
      economy_speed: "10", research_speed: "20",
      fleet_peaceful_speed: "5", fleet_war_speed: "5", fleet_holding_speed: "5", fleet_fuel: "0.5",
    },
  },
} as const satisfies Record<string, Preset>;

export type PresetId = keyof typeof universePresets;
