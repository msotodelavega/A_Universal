import { doubleRoundRobin, playMatch, playTie } from "./play";
import { buildTable } from "./table";
import type { Context, MatchRecord, TableRow, TieRecord } from "./types";
import { RULES } from "../engine/params";
import { rngFor, shuffle } from "./util";

export interface ShieldResult {
  house: string;
  /** Dos grupos de 4, sorteados por parejas de ranking cada temporada, con su tabla final. */
  groups: Array<{ ids: string[]; table: TableRow[] }>;
  final: TieRecord;
  champion: string;
  finalist: string;
  matches: MatchRecord[];
}

/**
 * Sorteo con cabezas de serie: los 8 equipos se ordenan por ranking histórico y se forman
 * 4 parejas (1.º y 2.º, 3.º y 4.º, ...). En cada pareja se sortea qué equipo va al grupo 1
 * y cuál al grupo 2. Así cada grupo tiene un equipo de cada pareja. Con ranking igual
 * (primera temporada), el orden se decide por sorteo.
 */
export function drawGroups(ctx: Context, competition: string, ids: readonly string[]): { g1: string[]; g2: string[] } {
  const rng = rngFor(ctx, competition, "draw");
  if (!RULES.seededShields) { const order = shuffle(ids, rng); return { g1: order.slice(0, 4), g2: order.slice(4, 8) }; }
  const sorted = shuffle(ids, rng).sort((a, b) => ctx.rank(b) - ctx.rank(a));
  const g1: string[] = [], g2: string[] = [];
  for (let i = 0; i + 1 < sorted.length; i += 2) {
    const flip = rng.next() < 0.5;
    g1.push(sorted[flip ? i + 1 : i] as string);
    g2.push(sorted[flip ? i : i + 1] as string);
  }
  return { g1, g2 };
}

/**
 * Shield de una casa: 2 grupos de 4 por cabezas de serie, todos contra todos a ida y vuelta.
 * El primero de cada grupo juega la final de casa, también a ida y vuelta.
 */
export function playShield(ctx: Context, house: string, ids: readonly string[]): ShieldResult {
  const competition = `shield:${house}`;
  const { g1, g2 } = drawGroups(ctx, competition, ids);
  const groups: ShieldResult["groups"] = [];
  const matches: MatchRecord[] = [];
  [g1, g2].forEach((g, gi) => {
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
