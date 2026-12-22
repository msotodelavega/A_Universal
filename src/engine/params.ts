/** Parámetros del motor de partido. Todo el ajuste del juego vive aquí. */
export interface EngineParams {
  /** Minutos del partido. */
  minutes: number;
  /**
   * Constante de calibración del nivel de goles. Multiplica las habilidades defensivas
   * (Marcación y Portería). Se obtiene con `npm run calibrate`.
   */
  defenseConstant: number;
  /** Efecto máximo de la moral sobre las habilidades (0,05 = ±5 %). */
  moraleEffect: number;
  /** Probabilidad de que un partido tenga una roja. */
  redCardChance: number;
  /** Cada roja ya ocurrida multiplica por este factor la probabilidad de otra roja en el partido. */
  redCardRepeatFactor: number;
  /** Ventaja del local: sus habilidades se multiplican por (1 + este valor). */
  homeAdvantage: number;
  /** Reducción de las habilidades del equipo con una roja, el resto del partido. */
  redCardPenalty: number;
  /** Probabilidad de que un partido tenga un penal. */
  penaltyChance: number;
  /** Probabilidad de convertir un penal. */
  penaltyConversion: number;
  /** Amarillas por partido en promedio. Solo se muestran, no afectan el juego. */
  yellowsPerMatch: number;
  /**
   * Ritmo del que va ganando: por cada gol de ventaja a partir del segundo, sus habilidades
   * se multiplican por (1 - este valor). Evita las goleadas descontroladas. 0 = sin efecto.
   */
  leadEase: number;
  /**
   * Partido abierto: por cada gol total a partir del cuarto, las defensas de ambos se endurecen
   * en este porcentaje (multiplican por 1 + este valor por gol). Recorta los 7-2 y 6-5. 0 = sin efecto.
   */
  openEase: number;
  /** Probabilidad de convertir un tiro en la tanda de penales. Igual para todos. */
  shootoutConversion: number;
}

export const DEFAULT_PARAMS: EngineParams = {
  minutes: 90,
  defenseConstant: 4.75,
  moraleEffect: 0.05,
  redCardChance: 0.1,
  redCardRepeatFactor: 0.3,
  homeAdvantage: 0.03,
  redCardPenalty: 0.12,
  penaltyChance: 0.2,
  penaltyConversion: 0.76,
  yellowsPerMatch: 3,
  shootoutConversion: 0.75,
  leadEase: 0.4,
  openEase: 0.2,
};

/** Objetivos de calibración acordados para el nivel de goles. */
export const TARGETS = {
  goalsPerMatch: 2.8,
  /** Alrededor de un 24 % de empates. */
  drawRate: 0.24,
  /** Menos del 3 % de partidos con 7 goles o más. */
  sevenPlusMax: 0.03,
} as const;

/** Reglas de competición que cambian entre versiones del motor (ver `versions.ts`). */
export const RULES = {
  /** Grupos de los Shields por parejas de ranking (versión 2). Si es falso, sorteo puro (versión 1). */
  seededShields: true,
  /** Stellar Supercup al final de la temporada (versión 2). */
  supercup: true,
  /** Calendario equilibrado: nadie juega más de 2 partidos seguidos de local o de visita y la vuelta cambia el orden de rivales (versión 2). */
  balancedCalendar: true,
};
