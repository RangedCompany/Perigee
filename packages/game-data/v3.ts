import type { Building } from "../shared/index.js";

const multipliers: Partial<Record<string, string>> = {
  foundry: "1.5",
  crystal_garden: "1.6",
  cryopump: "1.5",
  array: "1.5",
  fusion: "1.8",
  fabricator: "1.8",
  alloy_vault: "2",
  silica_vault: "2",
  volatile_vault: "2",
};

export function withV3Costs(buildings: Building[]): Building[] {
  return buildings.map(entry => {
    if (entry.legacy) return entry;
    const costMultiplier = multipliers[entry.id];
    if (!costMultiplier) throw new Error(`Coefficient v3 manquant pour ${entry.id}.`);
    return {...entry, costMultiplier};
  });
}
