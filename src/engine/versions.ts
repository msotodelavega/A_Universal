import { DEFAULT_PARAMS, RULES } from "./params";

/**
 * Versiones del motor. Cada partida guarda con qué versión se creó, así un cambio de reglas
 * no altera la historia de las partidas ya jugadas.
 *
 * 1 · Original: defensa 4,84, sin frenos a las goleadas y grupos de Shield sorteados sin cabezas de serie.
 * 2 · Frenos a las goleadas (leadEase, openEase), defensa 4,75, Shields por parejas de ranking y Supercopa.
 */
export const LEGACY_ENGINE = 1;
export const CURRENT_ENGINE = 2;

interface Profile { defenseConstant: number; leadEase: number; openEase: number; seededShields: boolean; supercup: boolean }
const PROFILES: Record<number, Profile> = {
  1: { defenseConstant: 4.84, leadEase: 0, openEase: 0, seededShields: false, supercup: false },
  2: { defenseConstant: 4.75, leadEase: 0.4, openEase: 0.2, seededShields: true, supercup: true },
};

export const ENGINE_LABELS: Record<number, string> = {
  1: "Anterior (v1): sin frenos a las goleadas, Shields sorteados",
  2: "Actual (v2): frenos a las goleadas, Shields por ranking, Supercopa",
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
}
