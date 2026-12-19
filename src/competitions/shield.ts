import { doubleRoundRobin, playMatch, playTie } from "./play";
import { buildTable } from "./table";
import type { Context, MatchRecord, TableRow, TieRecord } from "./types";
import { rngFor, shuffle } from "./util";

export interface ShieldResult {
  house: string;
  /** Dos grupos de 4, sorteados cada temporada, con su tabla final. */
  groups: Array<{ ids: string[]; table: TableRow[] }>;
  final: TieRecord;
  champion: string;
  finalist: string;
  matches: MatchRecord[];
}

/**
 * Shield de una casa: 2 grupos de 4 sorteados, todos contra todos a ida y vuelta.
 * El primero de cada grupo juega la final de casa, también a ida y vuelta.
 */
export function playShield(ctx: Context, house: string, ids: readonly string[]): ShieldResult {
  const competition = `shield:${house}`;
  const order = shuffle(ids, rngFor(ctx, competition, "draw"));
  const groups: ShieldResult["groups"] = [];
  const matches: MatchRecord[] = [];
  [order.slice(0, 4), order.slice(4, 8)].forEach((g, gi) => {
    const played: MatchRecord[] = [];
    doubleRoundRobin(g).forEach((round, j) => {
      for (const m of round) played.push(playMatch(ctx, competition, `G${gi + 1}-J${j + 1}`, m.home, m.away));
    });
    matches.push(...played);
    groups.push({ ids: g, table: buildTable(g, played, ctx.rank, rngFor(ctx, competition, "tiebreak", gi)) });
  });
  const winners = shuffle(
    groups.map((g) => (g.table[0] as TableRow).team),
    rngFor(ctx, competition, "final-draw"),
  );
  const final = playTie(ctx, competition, "Final", winners[0] as string, winners[1] as string, "two-legged");
  return { house, groups, final, champion: final.winner, finalist: final.loser, matches };
}
