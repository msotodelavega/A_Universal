import {
  createRng, playKnockoutMatch, playTwoLegged, simulateMatch,
  type EngineParams, type KnockoutMatchResult, type MatchResult, type MatchTeam, type TwoLeggedResult,
} from "../engine/index";
import type { MatchRecord, TieRecord } from "./types";

/** Reproduce un partido, minuto a minuto, a partir de su semilla. El marcador es el mismo que el guardado. */
export function replayMatch(m: MatchRecord, team: (id: string) => MatchTeam, params?: EngineParams): MatchResult {
  return simulateMatch(team(m.home), team(m.away), createRng(m.seed), { detail: true, params });
}

/** Reproduce un cruce de eliminatoria con el detalle de cada partido. */
export function replayTie(
  t: TieRecord, team: (id: string) => MatchTeam, params?: EngineParams,
): TwoLeggedResult | KnockoutMatchResult {
  const rng = createRng(t.seed);
  return t.neutral
    ? playKnockoutMatch(team(t.a), team(t.b), rng, { detail: true, neutral: true, params })
    : playTwoLegged(team(t.a), team(t.b), rng, { detail: true, params });
}
