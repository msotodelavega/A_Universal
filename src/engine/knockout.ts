import { simulateMatch, type MatchOptions } from "./match";
import { DEFAULT_PARAMS, type EngineParams } from "./params";
import type { Rng } from "./rng";
import type {
  KnockoutResult,
  MatchResult,
  MatchTeam,
  ShootoutResult,
  Side,
  TwoLeggedResult,
} from "./types";

/**
 * Tanda de penales totalmente aleatoria: ambos equipos tienen la misma probabilidad
 * de convertir cada tiro. Cinco tiros por equipo y luego muerte súbita.
 */
export function simulateShootout(
  rng: Rng,
  params: EngineParams = DEFAULT_PARAMS,
): ShootoutResult {
  const score: [number, number] = [0, 0];
  const taken: [number, number] = [0, 0];
  let kicks = 0;

  const kick = (side: Side): void => {
    taken[side]++;
    kicks++;
    if (rng.chance(params.shootoutConversion)) score[side]++;
  };

  for (let round = 1; round <= 5; round++) {
    for (const side of [0, 1] as const) {
      kick(side);
      const left0 = 5 - taken[0];
      const left1 = 5 - taken[1];
      if (score[0] > score[1] + left1) return { winner: 0, score, kicks };
      if (score[1] > score[0] + left0) return { winner: 1, score, kicks };
    }
  }

  for (;;) {
    kick(0);
    kick(1);
    if (score[0] !== score[1]) {
      return { winner: score[0] > score[1] ? 0 : 1, score, kicks };
    }
  }
}

function swapPair<T>(pair: [T, T]): [T, T] {
  return [pair[1], pair[0]];
}

/** Invierte el orden de los equipos de un resultado (para el partido de vuelta). */
export function swapResult(r: MatchResult): MatchResult {
  return {
    goals: swapPair(r.goals),
    possession: swapPair(r.possession),
    chances: swapPair(r.chances),
    penalties: swapPair(r.penalties),
    yellows: swapPair(r.yellows),
    reds: swapPair(r.reds),
    events: r.events.map((e) => ({ ...e, team: (e.team === 0 ? 1 : 0) as Side })),
  };
}

export interface KnockoutMatchResult extends KnockoutResult {
  match: MatchResult;
}

/** Partido único de eliminatoria. Si empata se define directamente por penales. */
export function playKnockoutMatch(
  team0: MatchTeam,
  team1: MatchTeam,
  rng: Rng,
  options: MatchOptions = {},
): KnockoutMatchResult {
  const match = simulateMatch(team0, team1, rng, options);
  if (match.goals[0] !== match.goals[1]) {
    return { match, winner: match.goals[0] > match.goals[1] ? 0 : 1, decidedBy: "score" };
  }
  const shootout = simulateShootout(rng, options.params);
  return { match, winner: shootout.winner, decidedBy: "penalties", shootout };
}

/**
 * Cruce a ida y vuelta. Se juegan dos partidos y gana el mejor marcador global.
 * Si el global empata se define directamente por penales, sin prórroga ni goles de visitante.
 */
export function playTwoLegged(
  team0: MatchTeam,
  team1: MatchTeam,
  rng: Rng,
  options: MatchOptions = {},
): TwoLeggedResult {
  const first = simulateMatch(team0, team1, rng, options);
  // En la vuelta es local el otro equipo; el resultado se devuelve en el orden original.
  const second = swapResult(simulateMatch(team1, team0, rng, options));
  const aggregate: [number, number] = [
    first.goals[0] + second.goals[0],
    first.goals[1] + second.goals[1],
  ];
  const legs: [MatchResult, MatchResult] = [first, second];

  if (aggregate[0] !== aggregate[1]) {
    return {
      legs,
      aggregate,
      winner: aggregate[0] > aggregate[1] ? 0 : 1,
      decidedBy: "score",
    };
  }
  const shootout = simulateShootout(rng, options.params);
  return { legs, aggregate, winner: shootout.winner, decidedBy: "penalties", shootout };
}
