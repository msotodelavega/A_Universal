/** Equipos del universo: casa, par de rivales y colores. Datos semilla. */
export type House = "Spring" | "Summer" | "Autumn" | "Winter";

export interface TeamSeed {
  id: number;
  name: string;
  house: House;
  /** Índice del par de rivales (0 a 15). Los pares son equipos consecutivos de una casa. */
  pair: number;
  /** Colores del equipo (1 o 2). Ningún color único ni combinación se repite entre equipos. El escudo se parte en estos colores. */
  colors: readonly string[];
}

export const TEAMS: readonly TeamSeed[] = [
  { id: 1, name: "Canes Venatici", house: "Spring", pair: 0, colors: ["#1F6FC4", "#E53935"] },
  { id: 2, name: "Leonis Minoris", house: "Spring", pair: 0, colors: ["#8A6A00"] },
  { id: 3, name: "Centaurus", house: "Spring", pair: 1, colors: ["#E53935"] },
  { id: 4, name: "Hydrus", house: "Spring", pair: 1, colors: ["#1FA58B"] },
  { id: 5, name: "Ursa Maior", house: "Spring", pair: 2, colors: ["#7F7F7F"] },
  { id: 6, name: "Ursa Minor", house: "Spring", pair: 2, colors: ["#FFFFFF"] },
  { id: 7, name: "Crux", house: "Spring", pair: 3, colors: ["#8CCB4A", "#FFFFFF"] },
  { id: 8, name: "Comae Berenices", house: "Spring", pair: 3, colors: ["#F2C811", "#1F6FC4"] },
  { id: 9, name: "Cygnus", house: "Summer", pair: 4, colors: ["#FFFFFF", "#1A1A1A"] },
  { id: 10, name: "Pavonis", house: "Summer", pair: 4, colors: ["#2BB35A", "#1F6FC4"] },
  { id: 11, name: "Apodis", house: "Summer", pair: 5, colors: ["#1F6FC4"] },
  { id: 12, name: "Aquilae", house: "Summer", pair: 5, colors: ["#FFFFFF", "#F2C811"] },
  { id: 13, name: "Ophiuchus", house: "Summer", pair: 6, colors: ["#F2C811", "#E53935"] },
  { id: 14, name: "Serpens", house: "Summer", pair: 6, colors: ["#3E5F2A"] },
  { id: 15, name: "Corona Australis", house: "Summer", pair: 7, colors: ["#F2C811"] },
  { id: 16, name: "Trianguli Australis", house: "Summer", pair: 7, colors: ["#E53935", "#FFFFFF"] },
  { id: 17, name: "Cephei", house: "Autumn", pair: 8, colors: ["#1F6FC4", "#F2A900"] },
  { id: 18, name: "Cassiopeia", house: "Autumn", pair: 8, colors: ["#7030A0"] },
  { id: 19, name: "Persei", house: "Autumn", pair: 9, colors: ["#2BB35A"] },
  { id: 20, name: "Andromedae", house: "Autumn", pair: 9, colors: ["#E83FB8"] },
  { id: 21, name: "Phoenix", house: "Autumn", pair: 10, colors: ["#F27D1F"] },
  { id: 22, name: "Gruis", house: "Autumn", pair: 10, colors: ["#7F7F7F", "#FFFFFF"] },
  { id: 23, name: "Sculptoris", house: "Autumn", pair: 11, colors: ["#FFFFFF", "#1F6FC4"] },
  { id: 24, name: "Octantis", house: "Autumn", pair: 11, colors: ["#128C9C", "#1B2F6B"] },
  { id: 25, name: "Canis Maior", house: "Winter", pair: 12, colors: ["#7B1E2B"] },
  { id: 26, name: "Canis Minor", house: "Winter", pair: 12, colors: ["#F2A900", "#1A1A1A"] },
  { id: 27, name: "Velorum", house: "Winter", pair: 13, colors: ["#F2C811", "#7030A0"] },
  { id: 28, name: "Carinae", house: "Winter", pair: 13, colors: ["#17A8E6", "#FFFFFF"] },
  { id: 29, name: "Camelopardalis", house: "Winter", pair: 14, colors: ["#F2C811", "#7B1E2B"] },
  { id: 30, name: "Monocerotis", house: "Winter", pair: 14, colors: ["#E83FB8", "#FFFFFF"] },
  { id: 31, name: "Auriga", house: "Winter", pair: 15, colors: ["#2BB35A", "#F2A900"] },
  { id: 32, name: "Orion", house: "Winter", pair: 15, colors: ["#17A8E6", "#1B2F6B"] },
];
