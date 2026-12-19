/** Las cinco habilidades de un equipo, en puntos. Su suma es la Potencia del equipo. */
export interface Skills {
  /** Portería: detiene los remates. */
  por: number;
  /** Marcación: impide que el rival cree ocasiones. */
  mar: number;
  /** Presión: gana la posesión. */
  pre: number;
  /** Creación: genera ocasiones. */
  cre: number;
  /** Definición: convierte las ocasiones en gol. */
  def: number;
}

export const SKILL_KEYS = ["por", "mar", "pre", "cre", "def"] as const;
export type SkillKey = (typeof SKILL_KEYS)[number];

/** Lo que el motor necesita saber de un equipo para jugar un partido. */
export interface MatchTeam {
  id: string;
  name?: string;
  skills: Skills;
  /** Moral entre -1 y 1. Ajusta las habilidades dentro del partido. */
  morale: number;
}

/** 0 es el primer equipo (el local, salvo en campo neutral) y 1 el segundo. */
export type Side = 0 | 1;

export type EventType =
  | "chance"
  | "goal"
  | "penalty_goal"
  | "penalty_miss"
  | "yellow"
  | "red";

export interface MatchEvent {
  minute: number;
  team: Side;
  type: EventType;
}

export interface MatchResult {
  goals: [number, number];
  /** Minutos de posesión de cada equipo. */
  possession: [number, number];
  /** Ocasiones creadas por cada equipo. */
  chances: [number, number];
  /** Penales concedidos a favor de cada equipo. */
  penalties: [number, number];
  yellows: [number, number];
  reds: [number, number];
  /** Sucesos del partido, en orden. Vacío si se simuló sin detalle. */
  events: MatchEvent[];
}

export interface ShootoutResult {
  winner: Side;
  /** Penales convertidos por cada equipo. */
  score: [number, number];
  /** Total de tiros ejecutados. */
  kicks: number;
}

export interface KnockoutResult {
  winner: Side;
  decidedBy: "score" | "penalties";
  shootout?: ShootoutResult;
}

export interface TwoLeggedResult extends KnockoutResult {
  legs: [MatchResult, MatchResult];
  /** Marcador global de cada equipo. */
  aggregate: [number, number];
}
