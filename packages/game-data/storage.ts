import type { Building } from "../shared/index.js";

type StorageDefinition = Pick<Building, "id" | "name" | "english_name" | "description" | "cost" | "capacity">;

const storage: StorageDefinition[] = [
  {id: "alloy_vault", name: "Bastion d’alliage", english_name: "Alloy Vault",
    description: "Stocke les lingots d’alliage dans des travées blindées.", cost: [1000, 0, 0], capacity: [2500, 0, 0]},
  {id: "silica_vault", name: "Bastion de silice", english_name: "Silica Vault",
    description: "Protège les réserves de silice dans des compartiments isolés.", cost: [1000, 500, 0], capacity: [0, 1800, 0]},
  {id: "volatile_vault", name: "Bastion de volatils", english_name: "Volatiles Vault",
    description: "Conserve les volatils sous pression dans des cuves étanches.", cost: [1000, 1000, 0], capacity: [0, 0, 1200]},
];

export function withSeparateStorage(buildings: Building[]): Building[] {
  return buildings.flatMap(entry => entry.id === "vault" ? [
    {...entry, legacy: true},
    ...storage.map((definition): Building => ({
      ...entry, ...definition, growth: [[2, 1], [2, 1], [2, 1]],
    })),
  ] : [entry]);
}
