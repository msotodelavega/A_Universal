import { playTie } from "./play";
import type { Context, TieRecord } from "./types";
import { rngFor, shuffle } from "./util";

/** Rondas de la Universal Cup, de la primera (32 equipos) a la final. */
export const CUP_ROUNDS = ["R32", "R16", "QF", "SF", "Final"] as const;
export type CupRound = (typeof CUP_ROUNDS)[number];

export interface CupResult {
  champion: string;
  ties: TieRecord[];
  /** Ronda en la que cayó cada equipo. El campeón no figura. */
  eliminatedIn: Record<string, CupRound>;
}

/** Universal Cup: eliminatoria de 32 equipos, sorteo puro en cada ronda, ida y vuelta. */
export function playCup(ctx: Context, ids: readonly string[]): CupResult {
  let alive = [...ids];
  const ties: TieRecord[] = [];
  const eliminatedIn: Record<string, CupRound> = {};
  for (const round of CUP_ROUNDS) {
    const drawn = shuffle(alive, rngFor(ctx, "cup", "draw", round));
    const next: string[] = [];
    for (let i = 0; i < drawn.length; i += 2) {
      const tie = playTie(ctx, "cup", round, drawn[i] as string, drawn[i + 1] as string, "two-legged");
      ties.push(tie);
      eliminatedIn[tie.loser] = round;
      next.push(tie.winner);
    }
    alive = next;
  }
  return { champion: alive[0] as string, ties, eliminatedIn };
}
