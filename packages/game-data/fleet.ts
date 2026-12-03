import type { Building, Ship, FleetMission } from "../shared/index.js";
import { Fraction } from "../formulas/fraction.js";
import type { Coordinates, Settings } from "../shared/index.js";

export const shipyard: Building = {
  id: "shipyard", name: "Chantier spatial", english_name: "Shipyard", role: "Fabrique des vaisseaux",
  description: "Des rails d’assemblage et des grues orbitales montent les coques par lots. Chaque niveau accélère la fabrication.",
  kind: "facility", baseCosts: [240, 130, 0], costFormula: "exponential", costMultiplier: "1.85", maxLevel: 20,
  roundingMode: "floor", seconds: 100, output: [0, 0, 0], demand: 0, power: 0, capacity: [0, 0, 0],
  requires: {fabricator: 1},
};

export const solarSatellite = {
  id: "solar_satellite", kind: "orbital", name: "Satellite solaire", role: "Produit de l’énergie en orbite",
  description: "Ses panneaux alimentent la colonie sans occuper de parcelle. Une attaque orbitale peut le détruire.",
  baseCosts: [18, 12, 0], yard: 1, requires: {}, seconds: 45,
} satisfies Ship;

export function satelliteEnergy(temperature: number, gestOgameBalance = false) {
  if (gestOgameBalance) return Math.max(0, Math.floor((temperature + 140) / 6));
  return 6 + Math.floor((Math.max(-120, Math.min(120, temperature)) + 120) / 20);
}

const ships: Ship[] = [
  {id: "scout", kind: "mobile", name: "Éclaireur orbital", role: "Relève les sites orbitaux",
    description: "Une coque légère qui cartographie les coordonnées visitées et relève leur occupation.",
    baseCosts: [120, 55, 0], yard: 1, requires: {}, seconds: 90, propulsion: "combustion", speed: 12, fuel: 1, cargo: 40},
  {id: "freighter", kind: "mobile", name: "Cargo de transfert", role: "Transporte les ressources",
    description: "Des conteneurs arrimés sur une poutre centrale forment une soute de grande capacité.",
    baseCosts: [390, 180, 25], yard: 1, requires: {combustion: 1}, seconds: 220,
    propulsion: "combustion", speed: 8, fuel: 3, cargo: 1500},
  {id: "settler", kind: "mobile", name: "Vaisseau de colonisation", role: "Fonde une colonie",
    description: "Les modules d’habitat et les ateliers de bord constituent le premier établissement à l’arrivée.",
    baseCosts: [2200, 1250, 350], yard: 2, requires: {impulse: 1, cartography: 1}, seconds: 900,
    propulsion: "impulse", speed: 6, fuel: 7, cargo: 2000},
  solarSatellite,
];

export const fleetV1 = {version: 1, ships, queueLimit: 10, batchLimit: 1000, baseSlots: 2, maxSlots: 10};
// GestOgame V1.2, DB!C96:F100. Les vitesses et le carburant utilisent les unités de navigation de Périgée.
export const fleetV2 = {...fleetV1, version: 2, ships: ships.map((ship): Ship => {
  if (ship.kind === "orbital") return {...ship, baseCosts: [0, 2_000, 500]};
  if (ship.id === "freighter") return {...ship, baseCosts: [6_000, 6_000, 0], cargo: 25_000};
  if (ship.id === "settler") return {...ship, baseCosts: [10_000, 20_000, 10_000], cargo: 7_500};
  return ship;
})};
export const missionNames: Record<FleetMission, string> = {
  survey: "Reconnaissance", spy: "Espionnage", transport: "Transport", deploy: "Stationnement", settle: "Colonisation",
};

export function fleetRegistry(version: number) {
  if (version === fleetV2.version) return fleetV2;
  if (version !== fleetV1.version) throw new Error(`Version de flotte inconnue ${version}.`);
  return fleetV1;
}

export function flightMetrics(origin: Coordinates, destination: Coordinates, ships: readonly Ship[],
  counts: Record<string, number>, levels: Record<string, number>, settings: Settings) {
  const distance = 10 + Math.abs(origin.galaxy - destination.galaxy) * 1200
    + Math.abs(origin.system - destination.system) * 10 + Math.abs(origin.position - destination.position) * 2;
  let speed: Fraction | undefined;
  let fuelRate = 0n;
  let capacity = 0n;
  for (const ship of ships) {
    const count = counts[ship.id] ?? 0;
    if (!count || ship.kind !== "mobile") continue;
    const effective = new Fraction(ship.speed * (100 + 10 * (levels[ship.propulsion] ?? 0)), 100);
    if (!speed || effective.lessThan(speed)) speed = effective;
    fuelRate += BigInt(count) * BigInt(ship.fuel);
    capacity += BigInt(count) * BigInt(ship.cargo);
  }
  if (!speed) return null;
  const leg = new Fraction(distance * 60_000).divide(speed)
    .divide(Fraction.parse(settings.global_speed)).divide(Fraction.parse(settings.fleet_peaceful_speed)).ceil();
  const fuel = new Fraction(BigInt(distance) * fuelRate, 20).multiply(Fraction.parse(settings.fleet_fuel)).ceil();
  return {distance, leg: leg < 1000n ? 1000n : leg, fuel, capacity};
}
