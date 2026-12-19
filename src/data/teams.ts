/** Equipos del universo: casa, par de rivales y colores. Datos semilla. */
export type House = "Spring" | "Summer" | "Autumn" | "Winter";

export interface TeamSeed {
  id: number;
  name: string;
  house: House;
  /** Índice del par de rivales (0 a 15). Los pares son equipos consecutivos de una casa. */
  pair: number;
  /** Colores del equipo (1 a 2), tomados de las letras de su nombre en el Excel. El escudo se parte en estos colores. */
  colors: readonly string[];
}

export const TEAMS: readonly TeamSeed[] = [
  { id: 1, name: "Canes Venatici", house: "Spring", pair: 0, colors: ["#1F6FC4", "#D32F2F"] },
  { id: 2, name: "Leonis Minoris", house: "Spring", pair: 0, colors: ["#8A6A00"] },
  { id: 3, name: "Centaurus", house: "Spring", pair: 1, colors: ["#D32F2F"] },
  { id: 4, name: "Hydrus", house: "Spring", pair: 1, colors: ["#1FA58B"] },
  { id: 5, name: "Ursa Maior", house: "Spring", pair: 2, colors: ["#7F7F7F"] },
  { id: 6, name: "Ursa Minor", house: "Spring", pair: 2, colors: ["#FFFFFF"] },
  { id: 7, name: "Crux", house: "Spring", pair: 3, colors: ["#8CCB4A", "#FFFFFF"] },
  { id: 8, name: "Comae Berenices", house: "Spring", pair: 3, colors: ["#F2C811", "#1F6FC4"] },
  { id: 9, name: "Cygnus", house: "Summer", pair: 4, colors: ["#FFFFFF"] },
  { id: 10, name: "Pavonis", house: "Summer", pair: 4, colors: ["#2E9E4F", "#1F6FC4"] },
  { id: 11, name: "Apodis", house: "Summer", pair: 5, colors: ["#1F6FC4"] },
  { id: 12, name: "Aquilae", house: "Summer", pair: 5, colors: ["#FFFFFF", "#F2C811"] },
  { id: 13, name: "Ophiuchus", house: "Summer", pair: 6, colors: ["#F2C811", "#D32F2F"] },
  { id: 14, name: "Serpens", house: "Summer", pair: 6, colors: ["#548235"] },
  { id: 15, name: "Corona Australis", house: "Summer", pair: 7, colors: ["#F2C811"] },
  { id: 16, name: "Trianguli Australis", house: "Summer", pair: 7, colors: ["#D32F2F", "#FFFFFF"] },
  { id: 17, name: "Cephei", house: "Autumn", pair: 8, colors: ["#1F6FC4"] },
  { id: 18, name: "Cassiopeia", house: "Autumn", pair: 8, colors: ["#7030A0", "#FFFFFF"] },
  { id: 19, name: "Persei", house: "Autumn", pair: 9, colors: ["#2E9E4F"] },
  { id: 20, name: "Andromedae", house: "Autumn", pair: 9, colors: ["#E83FB8"] },
  { id: 21, name: "Phoenix", house: "Autumn", pair: 10, colors: ["#F2A900"] },
  { id: 22, name: "Gruis", house: "Autumn", pair: 10, colors: ["#7F7F7F"] },
  { id: 23, name: "Sculptoris", house: "Autumn", pair: 11, colors: ["#FFFFFF", "#1F6FC4"] },
  { id: 24, name: "Octantis", house: "Autumn", pair: 11, colors: ["#128C9C"] },
  { id: 25, name: "Canis Maior", house: "Winter", pair: 12, colors: ["#A61B1B"] },
  { id: 26, name: "Canis Minor", house: "Winter", pair: 12, colors: ["#F2A900"] },
  { id: 27, name: "Velorum", house: "Winter", pair: 13, colors: ["#F2C811", "#FFFFFF"] },
  { id: 28, name: "Carinae", house: "Winter", pair: 13, colors: ["#17A8E6", "#FFFFFF"] },
  { id: 29, name: "Camelopardalis", house: "Winter", pair: 14, colors: ["#F2C811", "#A61B1B"] },
  { id: 30, name: "Monocerotis", house: "Winter", pair: 14, colors: ["#E83FB8"] },
  { id: 31, name: "Auriga", house: "Winter", pair: 15, colors: ["#2E9E4F", "#F2A900"] },
  { id: 32, name: "Orion", house: "Winter", pair: 15, colors: ["#2D4FA8"] },
];
