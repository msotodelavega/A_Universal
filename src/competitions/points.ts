import type { CupRound } from "./cup";
import { RULES } from "../engine/params";

/** Puntos de la Universal League por nivel (1 a 4) y posición (1 a 8). */
export const LEAGUE_POINTS: readonly (readonly number[])[] = [
  [55, 48, 42, 37, 34, 31, 29, 27],
  [31, 27, 24, 21, 19, 17, 16, 15],
  [17, 14, 12, 10, 8, 7, 6, 5],
  [7, 6, 5, 4, 3, 2, 1, 0],
];

/** Puntos de la Universal Cup según la ronda en que cae el equipo. El campeón suma 30 (28 en el motor v2). */
export const CUP_POINTS: Record<CupRound, number> = { R32: 0, R16: 4, QF: 10, SF: 16, Final: 22 };
/** Campeón de la copa en el motor v1. */
export const CUP_CHAMPION_POINTS = 30;
/**
 * Campeón de la copa en el motor v2: 28. La Stellar Supercup da 3 puntos al campeón y se compensan quitando
 * 3 puntos entre la liga y la copa (1 a la liga, 2 a la copa): una temporada
 * perfecta (liga 54 + copa 28 + Shield 10 + Trophy 5 + Stellar Supercup 3) sigue sumando 100.
 */
export const CUP_CHAMPION_POINTS_V2 = 28;

/** Puntos del Shield: campeón, finalista y puesto 2, 3 y 4 de grupo. */
export const SHIELD_POINTS = { champion: 10, finalist: 7, groupSecond: 4, groupThird: 2, groupFourth: 0 };

/** Puntos del 4 Seasons Trophy. */
export const TROPHY_POINTS = { champion: 5, finalist: 3, semifinalist: 2 };

/** Puntos de la Stellar Supercup (motor v2): solo el campeón suma; el finalista no. */
export const SUPERCUP_POINTS = { champion: 3 };

/** Ajustes del nivel 1 en el motor v2: campeón 54 (en el v1, 55) y subcampeón 47 (en el v1, 48). */
export const LEAGUE_CHAMPION_POINTS_V2 = 54;
export const LEAGUE_RUNNER_UP_POINTS_V2 = 47;

export function leaguePoints(tier: number, position: number): number {
  if (RULES.supercup && tier === 1) {
    if (position === 1) return LEAGUE_CHAMPION_POINTS_V2;
    if (position === 2) return LEAGUE_RUNNER_UP_POINTS_V2;
  }
  return LEAGUE_POINTS[tier - 1]?.[position - 1] ?? 0;
}

/** Peso de cada temporada en el ranking histórico: la más reciente vale 1 y cada anterior 0,8 veces la siguiente. */
export const RANKING_SEASONS = 12;
export const RANKING_DECAY = 0.8;

/** Ranking histórico a partir de los puntos de temporada, de la más reciente a la más antigua. */
export function historicalRanking(pointsRecentFirst: readonly number[]): number {
  let total = 0;
  for (let k = 0; k < Math.min(RANKING_SEASONS, pointsRecentFirst.length); k++) {
    total += (pointsRecentFirst[k] as number) * RANKING_DECAY ** k;
  }
  return total;
}

/**
 * Moral de la temporada siguiente: se ordenan los equipos por puntos de temporada.
 * El mejor queda en +1, el peor en −1 y los demás de forma lineal. Los empatados comparten el promedio.
 */
export function moraleFromPoints(points: Record<string, number>): Record<string, number> {
  const ids = Object.keys(points).sort((a, b) => (points[b] as number) - (points[a] as number));
  const n = ids.length;
  const out: Record<string, number> = {};
  if (n < 2) {
    for (const id of ids) out[id] = 0;
    return out;
  }
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && points[ids[j + 1] as string] === points[ids[i] as string]) j++;
    const avgRank = (i + j) / 2; // posición media, desde 0
    const morale = 1 - (2 * avgRank) / (n - 1);
    for (let k = i; k <= j; k++) out[ids[k] as string] = morale;
    i = j + 1;
  }
  return out;
}
