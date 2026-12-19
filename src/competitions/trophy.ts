import { playTie } from "./play";
import type { Context, TieRecord } from "./types";
import { rngFor, shuffle } from "./util";

export interface TrophyResult {
  champion: string;
  finalist: string;
  /** Los dos que perdieron la semifinal. */
  semifinalists: string[];
  ties: TieRecord[];
}

/** 4 Seasons Trophy: los 4 campeones de Shield, semifinales y final a partido único en campo neutral. */
export function playTrophy(ctx: Context, champions: readonly string[]): TrophyResult {
  const order = shuffle(champions, rngFor(ctx, "trophy", "draw"));
  const sf1 = playTie(ctx, "trophy", "SF1", order[0] as string, order[1] as string, "neutral-single");
  const sf2 = playTie(ctx, "trophy", "SF2", order[2] as string, order[3] as string, "neutral-single");
  const final = playTie(ctx, "trophy", "Final", sf1.winner, sf2.winner, "neutral-single");
  return {
    champion: final.winner,
    finalist: final.loser,
    semifinalists: [sf1.loser, sf2.loser],
    ties: [sf1, sf2, final],
  };
}
