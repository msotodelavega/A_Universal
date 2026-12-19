/** Ciclo de la Inversión, en temporadas. Es igual para todos los equipos. */
export const INVESTMENT_CYCLE = 6;
/** Amplitud de la Inversión sobre la Potencia: ±8 %. */
export const INVESTMENT_AMPLITUDE = 0.08;
/** Potencia base de un equipo, en puntos. */
export const BASE_POWER = 100;
/** Pares de rivales y fases distintas. */
export const PAIRS = 16;
export const PAIRS_PER_HOUSE = 4;

/**
 * Fase de un par, de 0 a 15. Las 16 fases se reparten parejo entre los 16 pares,
 * y las 4 parejas de una misma casa quedan separadas por un cuarto de ciclo.
 */
export function phaseIndex(houseIndex: number, pairInHouse: number): number {
  return (pairInHouse * PAIRS_PER_HOUSE + houseIndex) % PAIRS;
}

/** Onda senoidal entre −1 y 1. Un par con fase 0 parte del punto medio en la temporada 1. */
export function investmentWave(season: number, phase: number): number {
  return Math.sin(2 * Math.PI * ((season - 1) / INVESTMENT_CYCLE + phase / PAIRS));
}

/** Potencia de la temporada: `100 × (1 + 8 % × onda)`, entre 92 y 108. */
export function powerAt(season: number, phase: number): number {
  return BASE_POWER * (1 + INVESTMENT_AMPLITUDE * investmentWave(season, phase));
}
