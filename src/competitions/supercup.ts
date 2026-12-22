import { playTie } from "./play";
import type { Context, TieRecord } from "./types";

export interface SupercupResult {
  champion: string;
  finalist: string;
  tie: TieRecord;
  /** Equipo de liga que la juega: el campeón de la liga. */
  leagueChampion: string;
  /** El campeón de la copa; si ya es el campeón de liga, el subcampeón de la liga. */
  opponent: string;
}

/**
 * Stellar Supercup: el campeón de la liga contra el campeón de la Universal Cup, a partido único en campo
 * neutral al final de la temporada. Si el mismo equipo gana liga y copa, juega contra el subcampeón de liga.
 * Es un título de honor: no da puntos de ranking.
 */
export function playSupercup(ctx: Context, leagueChampion: string, cupChampion: string, leagueRunnerUp: string): SupercupResult {
  const opponent = cupChampion === leagueChampion ? leagueRunnerUp : cupChampion;
  const tie = playTie(ctx, "supercup", "Final", leagueChampion, opponent, "neutral-single");
  return { champion: tie.winner, finalist: tie.loser, tie, leagueChampion, opponent };
}
