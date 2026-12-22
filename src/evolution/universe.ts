import { applyEngine, CURRENT_ENGINE, normalizeSchedule, versionAt, type RuleSchedule } from "../engine/versions";
import { createRng, drawInitialSkills, seedFrom, type Skills } from "../engine/index";
import { moraleFromPoints, historicalRanking } from "../competitions/points";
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
  /** Habilidades efectivas de la temporada (base × Potencia / 100). */
  skills: Record<string, Skills>;
  /** Moral de cada equipo durante la temporada. */
  morale: Record<string, number>;
  /** Ranking histórico al empezar la temporada (desempate). */
  ranking: Record<string, number>;
}

/** Simula el universo temporada a temporada: Inversión, Desarrollo, moral y ascensos y descensos. */
export class UniverseSim {
  season = 0;
  private base: Record<string, Skills> = {};
  private tiers: string[][] | null = null;
  private previousPoints: Record<string, number> | null = null;
  private history: Record<string, number[]> = {};
  /** Qué versión de las reglas rige en cada temporada. */
  rules: RuleSchedule;

  constructor(readonly seed: string, private readonly development: DevelopmentParams = DEFAULT_DEVELOPMENT, rules: number | RuleSchedule = CURRENT_ENGINE) {
    this.rules = normalizeSchedule(rules);
    for (const t of UNIVERSE_TEAMS) this.base[t.id] = drawInitialSkills(createRng(seedFrom(seed, "skills", t.id)));
  }

  /** Cambia el calendario de reglas: vale para las temporadas que aún no se juegan. */
  setRules(rules: number | RuleSchedule): void { this.rules = normalizeSchedule(rules); }

  /** Juega la temporada siguiente y deja el universo listo para la que sigue. */
  next(): UniverseSnapshot {
    const season = this.season + 1;
    applyEngine(versionAt(this.rules, season));
    this.season = season;
    const power: Record<string, number> = {};
    for (const t of UNIVERSE_TEAMS) power[t.id] = powerAt(season, t.phase);
    const current = this.base;
    const skills: Record<string, Skills> = {};
    for (const t of UNIVERSE_TEAMS) {
      const s = current[t.id] as Skills;
      const f = (power[t.id] as number) / BASE_POWER;
      skills[t.id] = { por: s.por * f, mar: s.mar * f, pre: s.pre * f, cre: s.cre * f, def: s.def * f };
    }
    const result = playSeason({
      seed: this.seed, season, houses: UNIVERSE_HOUSES, tiers: this.tiers,
      previousPoints: this.previousPoints, pointsHistory: this.history,
      skills: (id) => skills[id] as Skills,
    });
    const snapshot: UniverseSnapshot = {
      result, base: current, power, skills,
      morale: this.previousPoints ? moraleFromPoints(this.previousPoints) : {},
      ranking: Object.fromEntries(UNIVERSE_TEAMS.map((t) => [t.id, historicalRanking(this.history[t.id] ?? [])])),
    };
    this.tiers = result.nextTiers;
    this.previousPoints = Object.fromEntries(Object.entries(result.points).map(([id, p]) => [id, p.total]));
    this.history = Object.fromEntries(
      UNIVERSE_TEAMS.map((t) => [t.id, [this.previousPoints?.[t.id] ?? 0, ...(this.history[t.id] ?? [])].slice(0, 12)]),
    );
    const next: Record<string, Skills> = {};
    for (const t of UNIVERSE_TEAMS) {
      next[t.id] = developSkills(current[t.id] as Skills, createRng(seedFrom(this.seed, season, "development", t.id)), this.development);
    }
    this.base = next;
    return snapshot;
  }
}

/** Simula `seasons` temporadas seguidas y entrega cada una a `onSeason`. */
export function simulateUniverse(
  seed: string,
  seasons: number,
  onSeason: (snap: UniverseSnapshot) => void,
  development: DevelopmentParams = DEFAULT_DEVELOPMENT,
): void {
  const sim = new UniverseSim(seed, development);
  for (let i = 0; i < seasons; i++) onSeason(sim.next());
}
