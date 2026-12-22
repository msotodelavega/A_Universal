import type { EngineParams, MatchTeam, Skills } from "../engine/index";
import { RULES } from "../engine/params";
import { playSupercup, type SupercupResult } from "./supercup";
import { CUP_CHAMPION_POINTS, CUP_CHAMPION_POINTS_V2, CUP_POINTS, SHIELD_POINTS, SUPERCUP_POINTS, TROPHY_POINTS, historicalRanking, leaguePoints, moraleFromPoints } from "./points";
import { playCup, type CupResult } from "./cup";
import { playLeague, type LeagueResult } from "./league";
import { applyPromotions, initialTiers } from "./promotion";
import { playShield, type ShieldResult } from "./shield";
import { playTrophy, type TrophyResult } from "./trophy";
import type { Context } from "./types";

export interface SeasonInput {
  seed: string;
  season: number;
  /** Casa de cada uno: ids de sus 8 equipos. */
  houses: Record<string, readonly string[]>;
  /** Pirámide vigente (4 niveles de 8). Nula en la temporada 1, que la define. */
  tiers: readonly (readonly string[])[] | null;
  /** Habilidades en puntos de cada equipo esta temporada (con la Potencia ya aplicada). */
  skills: (id: string) => Skills;
  /** Puntos de la temporada anterior. Nulo en la temporada 1: moral neutra. */
  previousPoints: Record<string, number> | null;
  /** Puntos de temporada de cada equipo, de la más reciente a la más antigua. */
  pointsHistory: Record<string, readonly number[]>;
  params?: EngineParams;
}

export interface TeamSeasonPoints {
  league: number;
  cup: number;
  shield: number;
  trophy: number;
  /** Solo existe para el campeón de la Stellar Supercup (motor v2). */
  supercup?: number;
  total: number;
}

export interface SeasonResult {
  season: number;
  shields: ShieldResult[];
  trophy: TrophyResult;
  league: LeagueResult | null;
  cup: CupResult | null;
  /** Stellar Supercup del final de la temporada (desde el motor v2, y solo desde la temporada 2). */
  supercup?: SupercupResult;
  /** Pirámide con la que se jugó la liga (o la que define la temporada 1). */
  tiers: string[][];
  /** Pirámide para la temporada siguiente. */
  nextTiers: string[][];
  points: Record<string, TeamSeasonPoints>;
  matchCount: number;
}

/**
 * Juega una temporada completa.
 * Temporada 1: solo los 4 Shields y el 4 Seasons Trophy, que definen la pirámide.
 * Desde la 2: además la Universal League y la Universal Cup, con ascensos y descensos.
 */
export function playSeason(input: SeasonInput): SeasonResult {
  const allIds = Object.values(input.houses).flat();
  const morale = input.previousPoints ? moraleFromPoints(input.previousPoints) : {};
  const ranking: Record<string, number> = {};
  for (const id of allIds) ranking[id] = historicalRanking(input.pointsHistory[id] ?? []);

  const ctx: Context = {
    seed: input.seed,
    season: input.season,
    params: input.params,
    team: (id): MatchTeam => ({ id, skills: input.skills(id), morale: morale[id] ?? 0 }),
    rank: (id) => ranking[id] ?? 0,
  };

  const shields = Object.entries(input.houses).map(([house, ids]) => playShield(ctx, house, ids));
  const trophy = playTrophy(ctx, shields.map((s) => s.champion));

  const points: Record<string, TeamSeasonPoints> = {};
  for (const id of allIds) points[id] = { league: 0, cup: 0, shield: 0, trophy: 0, total: 0 };
  const at = (id: string): TeamSeasonPoints => points[id] as TeamSeasonPoints;

  for (const s of shields) {
    for (const g of s.groups) {
      at(g.table[1]?.team as string).shield = SHIELD_POINTS.groupSecond;
      at(g.table[2]?.team as string).shield = SHIELD_POINTS.groupThird;
      at(g.table[3]?.team as string).shield = SHIELD_POINTS.groupFourth;
    }
    at(s.champion).shield = SHIELD_POINTS.champion;
    at(s.finalist).shield = SHIELD_POINTS.finalist;
  }
  at(trophy.champion).trophy = TROPHY_POINTS.champion;
  at(trophy.finalist).trophy = TROPHY_POINTS.finalist;
  for (const id of trophy.semifinalists) at(id).trophy = TROPHY_POINTS.semifinalist;

  let league: LeagueResult | null = null;
  let cup: CupResult | null = null;
  let supercup: SupercupResult | undefined;
  let tiers: string[][];
  let nextTiers: string[][];
  let matchCount = shields.reduce((n, s) => n + s.matches.length + s.final.legs.length, 0) + trophy.ties.length;

  if (input.tiers === null) {
    tiers = initialTiers(shields);
    nextTiers = tiers;
  } else {
    tiers = input.tiers.map((t) => [...t]);
    league = playLeague(ctx, tiers);
    cup = playCup(ctx, allIds);
    league.tables.forEach((table, t) =>
      table.forEach((row, pos) => { at(row.team).league = leaguePoints(t + 1, pos + 1); }),
    );
    for (const [id, round] of Object.entries(cup.eliminatedIn)) at(id).cup = CUP_POINTS[round];
    at(cup.champion).cup = RULES.supercup ? CUP_CHAMPION_POINTS_V2 : CUP_CHAMPION_POINTS;
    nextTiers = applyPromotions(league.tables);
    matchCount += league.matches.length + cup.ties.reduce((n, t) => n + t.legs.length, 0);
    if (RULES.supercup) {
      const top = league.tables[0] as { team: string }[];
      supercup = playSupercup(ctx, (top[0] as { team: string }).team, cup.champion, (top[1] as { team: string }).team);
      matchCount += 1;
      at(supercup.champion).supercup = SUPERCUP_POINTS.champion;
    }
  }

  for (const id of allIds) {
    const p = at(id);
    p.total = p.league + p.cup + p.shield + p.trophy + (p.supercup ?? 0);
  }
  const result: SeasonResult = { season: input.season, shields, trophy, league, cup, tiers, nextTiers, points, matchCount };
  if (supercup) result.supercup = supercup;
  return result;
}
