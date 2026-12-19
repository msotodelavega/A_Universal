import { SKILL_KEYS, type Rng, type Skills } from "../engine/index";

export interface DevelopmentParams {
  /** Desviación del cambio anual de cada habilidad (3 % da un cambio típico de unos 1,8 %). */
  sigma: number;
  /** Tope del cambio anual: ±9 %. */
  cap: number;
  /** Freno hacia el promedio de la liga, por año. */
  pull: number;
  min: number;
  max: number;
}

export const DEFAULT_DEVELOPMENT: DevelopmentParams = { sigma: 0.03, cap: 0.09, pull: 0.004, min: 10, max: 60 };

const MEAN = 100 / SKILL_KEYS.length;

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/**
 * Desarrollo anual: cada habilidad parte de su valor del año anterior y cambia de forma suave.
 * No hay perfil base. Las habilidades suman siempre 100 y quedan entre 10 y 60.
 */
export function developSkills(skills: Skills, rng: Rng, p: DevelopmentParams = DEFAULT_DEVELOPMENT): Skills {
  const moved = SKILL_KEYS.map((k) => {
    const change = clamp(p.sigma * rng.normal(), -p.cap, p.cap);
    let y = skills[k] * Math.exp(change);
    y += p.pull * (MEAN - y);
    return clamp(y, p.min, p.max);
  });
  const [por, mar, pre, cre, def] = normalize(moved, p.min, p.max) as [number, number, number, number, number];
  return { por, mar, pre, cre, def };
}

/** Escala los valores para que sumen 100 sin salir de [min, max]: los que tocan un límite se fijan y el resto se reparte. */
function normalize(values: number[], min: number, max: number): number[] {
  const out = values.map((v) => clamp(v, min, max));
  const fixed = new Set<number>();
  for (let iter = 0; iter < 10; iter++) {
    const fixedSum = [...fixed].reduce((a, i) => a + (out[i] as number), 0);
    const freeIdx = out.map((_, i) => i).filter((i) => !fixed.has(i));
    const freeSum = freeIdx.reduce((a, i) => a + (out[i] as number), 0);
    const f = (100 - fixedSum) / freeSum;
    let hit = false;
    for (const i of freeIdx) {
      const v = (out[i] as number) * f;
      if (v < min || v > max) { out[i] = clamp(v, min, max); fixed.add(i); hit = true; } else out[i] = v;
    }
    if (!hit) break;
  }
  return out;
}
