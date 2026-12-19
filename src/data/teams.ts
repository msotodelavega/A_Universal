/** Equipos del universo: casa, par de rivales y color. Datos semilla. */
export type House = "Spring" | "Summer" | "Autumn" | "Winter";

export interface TeamSeed {
  id: number;
  name: string;
  house: House;
  /** Índice del par de rivales (0 a 15). Los pares son equipos consecutivos de una casa. */
  pair: number;
  /** Color propuesto del equipo. */
  color: string;
}

export const TEAMS: readonly TeamSeed[] = [
  { id: 1, name: "Canes Venatici", house: "Spring", pair: 0, color: "#C9A227" },
  { id: 2, name: "Leonis Minoris", house: "Spring", pair: 0, color: "#9A5B34" },
  { id: 3, name: "Centaurus", house: "Spring", pair: 1, color: "#D32F2F" },
  { id: 4, name: "Hydrus", house: "Spring", pair: 1, color: "#14A3A3" },
  { id: 5, name: "Ursa Maior", house: "Spring", pair: 2, color: "#4A5663" },
  { id: 6, name: "Ursa Minor", house: "Spring", pair: 2, color: "#8FB3D9" },
  { id: 7, name: "Crux", house: "Spring", pair: 3, color: "#3B3BB0" },
  { id: 8, name: "Comae Berenices", house: "Spring", pair: 3, color: "#C46BA0" },
  { id: 9, name: "Cygnus", house: "Summer", pair: 4, color: "#9AA6F2" },
  { id: 10, name: "Pavonis", house: "Summer", pair: 4, color: "#0B7A64" },
  { id: 11, name: "Apodis", house: "Summer", pair: 5, color: "#E8590C" },
  { id: 12, name: "Aquilae", house: "Summer", pair: 5, color: "#7A4B2A" },
  { id: 13, name: "Ophiuchus", house: "Summer", pair: 6, color: "#3A3A4A" },
  { id: 14, name: "Serpens", house: "Summer", pair: 6, color: "#4C8C2B" },
  { id: 15, name: "Corona Australis", house: "Summer", pair: 7, color: "#F4C20D" },
  { id: 16, name: "Trianguli Australis", house: "Summer", pair: 7, color: "#E03C8A" },
  { id: 17, name: "Cephei", house: "Autumn", pair: 8, color: "#3C8DE0" },
  { id: 18, name: "Cassiopeia", house: "Autumn", pair: 8, color: "#6A2C91" },
  { id: 19, name: "Persei", house: "Autumn", pair: 9, color: "#2E9E4F" },
  { id: 20, name: "Andromedae", house: "Autumn", pair: 9, color: "#D9489F" },
  { id: 21, name: "Phoenix", house: "Autumn", pair: 10, color: "#F28C28" },
  { id: 22, name: "Gruis", house: "Autumn", pair: 10, color: "#B4B7BB" },
  { id: 23, name: "Sculptoris", house: "Autumn", pair: 11, color: "#B9825F" },
  { id: 24, name: "Octantis", house: "Autumn", pair: 11, color: "#128C9C" },
  { id: 25, name: "Canis Maior", house: "Winter", pair: 12, color: "#B3261E" },
  { id: 26, name: "Canis Minor", house: "Winter", pair: 12, color: "#EFA81F" },
  { id: 27, name: "Velorum", house: "Winter", pair: 13, color: "#A3C14A" },
  { id: 28, name: "Carinae", house: "Winter", pair: 13, color: "#1BA6E0" },
  { id: 29, name: "Camelopardalis", house: "Winter", pair: 14, color: "#A56A2A" },
  { id: 30, name: "Monocerotis", house: "Winter", pair: 14, color: "#C070E0" },
  { id: 31, name: "Auriga", house: "Winter", pair: 15, color: "#2F8F5B" },
  { id: 32, name: "Orion", house: "Winter", pair: 15, color: "#1C2E6E" },
];
