import type { Building } from "../shared/index.js";
import { buildingPricing } from "./v1.js";

export const fusion: Building = {
  ...buildingPricing,
  id: "fusion",
  name: "Réacteur de fusion",
  role: "Énergie avec carburant",
  english_name: "Fusion Reactor",
  description: "Convertit les volatils en énergie. Sa puissance diminue si le carburant vient à manquer.",
  kind: "energy",
  baseCosts: [900, 360, 180],
  costMultiplier: "1.8",
  seconds: 85,
  output: [0, 0, 0],
  demand: 0,
  power: 30,
  volatileFuel: true,
  capacity: [0, 0, 0],
  requires: {cryopump: 5},
};
