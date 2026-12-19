import type { EngineParams, MatchTeam, Rng } from "../engine/index";

/** Todo lo que una competición necesita para jugarse. */
export interface Context {
  /** Semilla del universo. Con la misma semilla todo se repite idéntico. */
  seed: string;
  season: number;
  /** Equipo tal como juega esta temporada (habilidades con Potencia y moral). */
  team: (id: string) => MatchTeam;
  /** Ranking histórico: más alto es mejor. Se usa como desempate. */
  rank: (id: string) => number;
  params?: EngineParams;
}

/** Un partido jugado. Basta la semilla para reproducirlo minuto a minuto. */
export interface MatchRecord {
  competition: string;
  stage: string;
  home: string;
  away: string;
  seed: number;
  /** Goles del local y del visitante. */
  goals: [number, number];
}

/** Un cruce de eliminatoria: uno o dos partidos y, si hace falta, penales. */
export interface TieRecord {
  competition: string;
  stage: string;
  /** Local en la ida. En campo neutral no hay local. */
  a: string;
  b: string;
  seed: number;
  neutral: boolean;
  /** Goles de a y de b en cada partido. */
  legs: Array<[number, number]>;
  aggregate: [number, number];
  winner: string;
  loser: string;
  decidedBy: "score" | "penalties";
  /** Penales convertidos por a y por b. */
  shootout?: [number, number];
}

export interface TableRow {
  team: string;
  pj: number;
  g: number;
  e: number;
  p: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
}

export function rngSeed(ctx: Context, ...parts: Array<string | number>): string {
  return [ctx.seed, ctx.season, ...parts].join("|");
}

export type { Rng };
