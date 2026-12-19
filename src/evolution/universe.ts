import { createRng, drawInitialSkills, seedFrom, type Skills } from "../engine/index";
import { playSeason, type SeasonResult } from "../competitions/season";
import { TEAMS } from "../data/teams";
import { DEFAULT_DEVELOPMENT, developSkills, type DevelopmentParams } from "./development";
import { BASE_POWER, phaseIndex, powerAt } from "./inversion";

const HOUSES = ["Spring", "Summer", "Autumn", "Winter"] as const;

export interface UniverseTeam {
  id: string;
  house: string;
  phase: number;
}

export const UNIVERSE_TEAMS: readonly UniverseTeam[] = TEAMS.map((t) => ({
  id: t.name,
  house: t.house,
  phase: phaseIndex(HOUSES.indexOf(t.house), t.pair % 4),
}));

export const UNIVERSE_HOUSES: Record<string, string[]> = {};
for (const t of TEAMS) (UNIVERSE_HOUSES[t.house] ??= []).push(t.name);

export interface UniverseSnapshot {
  result: SeasonResult;
  /** Habilidades base (suman 100) con las que arrancó la temporada, antes de la Inversión. */
  base: Record<string, Skills>;
  power: Record<string, number>;
}

/**
 * Simula `seasons` temporadas seguidas: Inversión, Desarrollo, moral y ascensos y descensos.
 * Devuelve cada temporada para que el que llama decida qué guardar.
 */
export function simulateUniverse(
  seed: string,
  seasons: number,
  onSeason: (snap: UniverseSnapshot) => void,
  development: DevelopmentParams = DEFAULT_DEVELOPMENT,
): void {
  let base: Record<string, Skills> = {};
  for (const t of UNIVERSE_TEAMS) base[t.id] = drawInitialSkills(createRng(seedFrom(seed, "skills", t.id)));
  let tiers: string[][] | null = null;
  let previousPoints: Record<string, number> | null = null;
  let history: Record<string, number[]> = {};
  for (let season = 1; season <= seasons; season++) {
    const power: Record<string, number> = {};
    for (const t of UNIVERSE_TEAMS) power[t.id] = powerAt(season, t.phase);
    const current = base;
    const result = playSeason({
      seed, season, houses: UNIVERSE_HOUSES, tiers, previousPoints, pointsHistory: history,
      skills: (id) => {
        const s = current[id] as Skills;
        const f = (power[id] as number) / BASE_POWER;
        return { por: s.por * f, mar: s.mar * f, pre: s.pre * f, cre: s.cre * f, def: s.def * f };
      },
    });
    onSeason({ result, base: current, power });
    tiers = result.nextTiers;
    previousPoints = Object.fromEntries(Object.entries(result.points).map(([id, p]) => [id, p.total]));
    history = Object.fromEntries(UNIVERSE_TEAMS.map((t) => [t.id, [previousPoints?.[t.id] ?? 0, ...(history[t.id] ?? [])].slice(0, 12)]));
    const next: Record<string, Skills> = {};
    for (const t of UNIVERSE_TEAMS) next[t.id] = developSkills(current[t.id] as Skills, createRng(seedFrom(seed, season, "development", t.id)), development);
    base = next;
  }
}
