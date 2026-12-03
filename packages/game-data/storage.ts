import type { Building } from "../shared/index.js";

type StorageDefinition = Pick<Building, "id" | "name" | "english_name" | "role" | "description" | "baseCosts" | "storageResource">;

const storage: StorageDefinition[] = [
  {id: "alloy_vault", name: "Entrepôt d’alliage", role: "Stocke l’alliage", english_name: "Alloy Warehouse",
    description: "Stocke les lingots d’alliage dans des travées blindées.", baseCosts: [1000, 0, 0], storageResource: 0},
  {id: "silica_vault", name: "Entrepôt de silice", role: "Stocke la silice", english_name: "Silica Warehouse",
    description: "Protège les réserves de silice dans des compartiments isolés.", baseCosts: [1000, 500, 0], storageResource: 1},
  {id: "volatile_vault", name: "Cuves de volatils", role: "Stockent les volatils", english_name: "Volatiles Tanks",
    description: "Conserve les volatils sous pression dans des cuves étanches.", baseCosts: [1000, 1000, 0], storageResource: 2},
];

export function withSeparateStorage(buildings: Building[]): Building[] {
  return buildings.flatMap(entry => entry.id === "vault" ? [
    {...entry, legacy: true},
    ...storage.map((definition): Building => ({
      ...entry, ...definition, capacity: [0, 0, 0], costMultiplier: "2",
    })),
  ] : [entry]);
}
