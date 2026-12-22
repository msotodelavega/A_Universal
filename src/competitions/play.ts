import { RULES } from "../engine/params";
import {
  createRng, playKnockoutMatch, playTwoLegged, seedFrom, simulateMatch, type Rng,
} from "../engine/index";
import type { Context, MatchRecord, TieRecord } from "./types";

/** Juega un partido. Su semilla depende solo de la temporada, la competición y los equipos. */
export function playMatch(
  ctx: Context, competition: string, stage: string, home: string, away: string,
): MatchRecord {
  const seed = seedFrom(ctx.seed, ctx.season, competition, stage, home, away);
  const r = simulateMatch(ctx.team(home), ctx.team(away), createRng(seed), { params: ctx.params });
  return { competition, stage, home, away, seed, goals: [r.goals[0], r.goals[1]] };
}

/**
 * Juega un cruce de eliminatoria.
 * A ida y vuelta (con localidad) o de partido único en campo neutral.
 * Si el global empata se define por penales.
 */
export function playTie(
  ctx: Context, competition: string, stage: string, a: string, b: string,
  mode: "two-legged" | "neutral-single",
): TieRecord {
  const seed = seedFrom(ctx.seed, ctx.season, competition, stage, a, b);
  const rng: Rng = createRng(seed);
  const ta = ctx.team(a);
  const tb = ctx.team(b);
  if (mode === "two-legged") {
    const r = playTwoLegged(ta, tb, rng, { params: ctx.params });
    return {
      competition, stage, a, b, seed, neutral: false,
      legs: [[r.legs[0].goals[0], r.legs[0].goals[1]], [r.legs[1].goals[0], r.legs[1].goals[1]]],
      aggregate: [r.aggregate[0], r.aggregate[1]],
      winner: r.winner === 0 ? a : b,
      loser: r.winner === 0 ? b : a,
      decidedBy: r.decidedBy,
      shootout: r.shootout ? [r.shootout.score[0], r.shootout.score[1]] : undefined,
    };
  }
  const r = playKnockoutMatch(ta, tb, rng, { params: ctx.params, neutral: true });
  return {
    competition, stage, a, b, seed, neutral: true,
    legs: [[r.match.goals[0], r.match.goals[1]]],
    aggregate: [r.match.goals[0], r.match.goals[1]],
    winner: r.winner === 0 ? a : b,
    loser: r.winner === 0 ? b : a,
    decidedBy: r.decidedBy,
    shootout: r.shootout ? [r.shootout.score[0], r.shootout.score[1]] : undefined,
  };
}

/**
 * Calendario de todos contra todos a ida y vuelta (método del círculo).
 * Devuelve jornadas de partidos { home, away }. La vuelta repite la ida con la localía invertida.
 */
/**
 * Calendario equilibrado (versión 2). Con los mismos cruces del método del círculo, la tabla indica quién es
 * local en cada partido de la ida (1 = el primero del par) y la vuelta se juega con la localía invertida y las
 * jornadas rotadas `skip` lugares. Se encontró buscando todas las combinaciones: así nadie juega más de 2 partidos
 * seguidos de local o de visita (antes llegaban a 7) y la vuelta no repite el orden de rivales de la ida.
 */
const BALANCED: Record<number, { skip: number; home: string[] }> = {
  8: { skip: 2, home: ["1101", "0101", "1101", "0101", "1101", "1101", "0101"] },
  4: { skip: 1, home: ["11", "11", "01"] },
};

function balancedRoundRobin(ids: readonly string[], plan: { skip: number; home: string[] }): Array<Array<{ home: string; away: string }>> {
  const n = ids.length;
  const arr = [...ids];
  const first: Array<Array<{ home: string; away: string }>> = [];
  for (let r = 0; r < n - 1; r++) {
    first.push(Array.from({ length: n / 2 }, (_, i) => {
      const x = arr[i] as string;
      const y = arr[n - 1 - i] as string;
      return plan.home[r]![i] === "1" ? { home: x, away: y } : { home: y, away: x };
    }));
    arr.splice(1, 0, arr.pop() as string);
  }
  const second = first.map((_, j) => (first[(j + plan.skip) % first.length] as Array<{ home: string; away: string }>).map((m) => ({ home: m.away, away: m.home })));
  return [...first, ...second];
}

export function doubleRoundRobin(ids: readonly string[]): Array<Array<{ home: string; away: string }>> {
  const n = ids.length;
  const plan = BALANCED[n];
  if (RULES.balancedCalendar && plan) return balancedRoundRobin(ids, plan);
  const arr = [...ids];
  const first: Array<Array<{ home: string; away: string }>> = [];
  for (let r = 0; r < n - 1; r++) {
    const round: Array<{ home: string; away: string }> = [];
    for (let i = 0; i < n / 2; i++) {
      const x = arr[i] as string;
      const y = arr[n - 1 - i] as string;
      round.push((r + i) % 2 === 0 ? { home: x, away: y } : { home: y, away: x });
    }
    first.push(round);
    arr.splice(1, 0, arr.pop() as string);
  }
  const second = first.map((round) => round.map((m) => ({ home: m.away, away: m.home })));
  return [...first, ...second];
}
