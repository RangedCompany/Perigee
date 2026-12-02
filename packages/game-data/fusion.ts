import type { Building } from "../shared/index.js";

export const fusion: Building = {
  id: "fusion",
  name: "Réacteur de fusion",
  english_name: "Fusion Reactor",
  description: "Convertit les volatils en énergie. Sa puissance diminue si le carburant vient à manquer.",
  kind: "energy",
  cost: [900, 360, 180],
  growth: [[9, 5], [9, 5], [9, 5]],
  seconds: 85,
  output: [0, 0, 0],
  demand: 0,
  power: 30,
  volatileFuel: true,
  capacity: [0, 0, 0],
  requires: {cryopump: 5},
};
