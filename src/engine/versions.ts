import { DEFAULT_PARAMS, RULES } from "./params";

/**
 * Versiones del motor. Cada partida guarda con qué versión se creó, así un cambio de reglas
 * no altera la historia de las partidas ya jugadas.
 *
 * 1 · Original: defensa 4,84, sin frenos a las goleadas y grupos de Shield sorteados sin cabezas de serie.
 * 2 · Frenos a las goleadas (leadEase, openEase), defensa 4,75, Shields por parejas de ranking, Stellar Supercup
 *     y calendario equilibrado (nadie juega más de 2 partidos seguidos de local o de visita; la vuelta cambia el orden de rivales).
 */
export const LEGACY_ENGINE = 1;
export const CURRENT_ENGINE = 2;

interface Profile { defenseConstant: number; leadEase: number; openEase: number; seededShields: boolean; supercup: boolean; balancedCalendar: boolean }
const PROFILES: Record<number, Profile> = {
  1: { defenseConstant: 4.84, leadEase: 0, openEase: 0, seededShields: false, supercup: false, balancedCalendar: false },
  2: { defenseConstant: 4.75, leadEase: 0.4, openEase: 0.2, seededShields: true, supercup: true, balancedCalendar: true },
};

export const ENGINE_LABELS: Record<number, string> = {
  1: "Anterior (v1): sin frenos a las goleadas, Shields sorteados",
  2: "Actual (v2): frenos a las goleadas, Shields por ranking, Stellar Supercup, calendario equilibrado",
};

/** ¿Es una versión que existe? */
export function isEngineVersion(v: unknown): v is number {
  return typeof v === "number" && v in PROFILES;
}

/** Deja los parámetros globales del motor con los valores de esa versión. */
export function applyEngine(version: number): void {
  const p = PROFILES[version] ?? PROFILES[CURRENT_ENGINE]!;
  DEFAULT_PARAMS.defenseConstant = p.defenseConstant;
  DEFAULT_PARAMS.leadEase = p.leadEase;
  DEFAULT_PARAMS.openEase = p.openEase;
  RULES.seededShields = p.seededShields;
  RULES.supercup = p.supercup;
  RULES.balancedCalendar = p.balancedCalendar;
}

/** Ejecuta `fn` con las reglas de esa versión y deja después las de la versión actual (para reproducir partidos viejos). */
export function withEngine<T>(version: number, fn: () => T): T {
  applyEngine(version);
  try { return fn(); } finally { applyEngine(CURRENT_ENGINE); }
}

/**
 * Calendario de reglas de una partida: desde qué temporada rige cada versión. Una partida puede cambiar
 * de reglas al empezar cualquier temporada; las ya jugadas no se tocan porque cada una se vuelve a
 * calcular con la versión que tenía.
 */
export type RuleSchedule = Array<{ from: number; version: number }>;

/** Una sola versión desde la temporada 1, o un calendario ya armado. */
export function normalizeSchedule(input: number | RuleSchedule): RuleSchedule {
  if (typeof input === "number") return [{ from: 1, version: isEngineVersion(input) ? input : CURRENT_ENGINE }];
  const list = input.filter((e) => Number.isInteger(e.from) && e.from >= 1 && isEngineVersion(e.version)).sort((a, b) => a.from - b.from);
  if (list.length === 0 || (list[0] as { from: number }).from !== 1) return [{ from: 1, version: LEGACY_ENGINE }, ...list.filter((e) => e.from > 1)];
  return list;
}

/** Versión que rige en una temporada. */
export function versionAt(schedule: RuleSchedule, season: number): number {
  let v = (schedule[0] as { version: number }).version;
  for (const e of schedule) if (e.from <= season) v = e.version;
  return v;
}

/** Calendario con un cambio de versión desde la temporada `from`; descarta lo que estuviera programado de ahí en adelante. */
export function withChange(schedule: RuleSchedule, from: number, version: number): RuleSchedule {
  const kept = schedule.filter((e) => e.from < from);
  if (kept.length > 0 && (kept[kept.length - 1] as { version: number }).version === version) return kept;
  return [...kept, { from, version }];
}

/** Formato de guardado: pares [temporada, versión]. */
export function scheduleToSave(schedule: RuleSchedule): Array<[number, number]> {
  return schedule.map((e) => [e.from, e.version]);
}

/** Lee el calendario de una partida guardada. Las antiguas traen una sola `engine`, o ninguna: son la versión 1. */
export function scheduleFromSave(rules: unknown, engine?: unknown): RuleSchedule {
  if (Array.isArray(rules)) {
    const list: RuleSchedule = [];
    for (const r of rules) if (Array.isArray(r) && Number.isInteger(r[0]) && isEngineVersion(r[1])) list.push({ from: r[0] as number, version: r[1] as number });
    if (list.length > 0) return normalizeSchedule(list);
  }
  return normalizeSchedule(isEngineVersion(engine) ? engine : LEGACY_ENGINE);
}
