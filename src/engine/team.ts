import type { MatchTeam, Skills } from "./types";
import { SKILL_KEYS } from "./types";

/** Reparto de habilidades en proporciones que suman 1. */
export type SkillShares = Skills;

/** Potencia cíclica (Inversión): 100 × (1 + amplitud × onda), onda entre -1 y 1. */
export function powerFromWave(wave: number, amplitude = 0.08, base = 100): number {
  return base * (1 + amplitude * wave);
}

/** Puntos reales de cada habilidad = proporción × Potencia. */
export function skillsFromShares(shares: SkillShares, power: number): Skills {
  return {
    por: shares.por * power,
    mar: shares.mar * power,
    pre: shares.pre * power,
    cre: shares.cre * power,
    def: shares.def * power,
  };
}

export function makeMatchTeam(
  id: string,
  shares: SkillShares,
  power: number,
  morale = 0,
  name?: string,
): MatchTeam {
  return { id, name, skills: skillsFromShares(shares, power), morale };
}

export function sumShares(shares: SkillShares): number {
  return SKILL_KEYS.reduce((acc, k) => acc + shares[k], 0);
}

export const EVEN_SHARES: SkillShares = { por: 0.2, mar: 0.2, pre: 0.2, cre: 0.2, def: 0.2 };

/** Mínimo de cada habilidad al sortearla: el rango resultante es 16–36 (el máximo es 100 − 4·mínimo). */
export const INITIAL_SKILL_MIN = 16;

/**
 * Habilidades iniciales de un equipo, sorteadas una sola vez.
 * Cada habilidad queda entre `min` y `100 − 4·min` y la suma es 100: `min + (100 − 5·min) · u / Σu`.
 */
export function drawInitialSkills(rng: { next(): number }, min = INITIAL_SKILL_MIN): Skills {
  const u = SKILL_KEYS.map(() => rng.next() + 1e-9);
  const sum = u.reduce((a, b) => a + b, 0);
  const free = 100 - 5 * min;
  const [por, mar, pre, cre, def] = u.map((x) => min + (free * x) / sum) as [number, number, number, number, number];
  return { por, mar, pre, cre, def };
}
