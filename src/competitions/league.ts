import { doubleRoundRobin, playMatch } from "./play";
import { buildTable } from "./table";
import type { Context, MatchRecord, TableRow } from "./types";
import { rngFor, shuffle } from "./util";

export interface LeagueResult {
  /** Tabla final de cada nivel. El índice 0 es el nivel 1. */
  tables: TableRow[][];
  matches: MatchRecord[];
}

/** Universal League: 4 niveles de 8, todos contra todos a ida y vuelta (14 jornadas). */
export function playLeague(ctx: Context, tiers: readonly (readonly string[])[]): LeagueResult {
  const tables: TableRow[][] = [];
  const matches: MatchRecord[] = [];
  tiers.forEach((ids, t) => {
    const order = shuffle(ids, rngFor(ctx, "league", "calendar", t));
    const played: MatchRecord[] = [];
    doubleRoundRobin(order).forEach((round, j) => {
      for (const m of round) played.push(playMatch(ctx, "league", `N${t + 1}-J${j + 1}`, m.home, m.away));
    });
    matches.push(...played);
    tables.push(buildTable(ids, played, ctx.rank, rngFor(ctx, "league", "tiebreak", t)));
  });
  return { tables, matches };
}
