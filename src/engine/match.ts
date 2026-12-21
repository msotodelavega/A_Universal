import { DEFAULT_PARAMS, type EngineParams } from "./params";
import type { Rng } from "./rng";
import type {
  MatchEvent,
  MatchResult,
  MatchTeam,
  Side,
  Skills,
} from "./types";

export interface MatchOptions {
  /** Si es verdadero, devuelve la lista de sucesos. No cambia el resultado. */
  detail?: boolean;
  params?: EngineParams;
  /** Cancha neutral: sin ventaja de local. */
  neutral?: boolean;
}

/** Probabilidad de que un equipo tenga el balón en un minuto: Presión contra Presión. */
export function possessionProbability(preA: number, preB: number): number {
  return preA / (preA + preB);
}

/** Probabilidad de crear una ocasión: Creación del atacante contra Marcación del defensor. */
export function chanceProbability(
  creationAttacker: number,
  markingDefender: number,
  defenseConstant: number,
): number {
  return creationAttacker / (creationAttacker + defenseConstant * markingDefender);
}

/** Probabilidad de convertir una ocasión: Definición del atacante contra Portería del defensor. */
export function goalProbability(
  finishingAttacker: number,
  goalkeepingDefender: number,
  defenseConstant: number,
): number {
  return finishingAttacker / (finishingAttacker + defenseConstant * goalkeepingDefender);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Habilidades con la moral aplicada. */
export function withMorale(skills: Skills, morale: number, params: EngineParams): Skills {
  const factor = 1 + params.moraleEffect * clamp(morale, -1, 1);
  return {
    por: skills.por * factor,
    mar: skills.mar * factor,
    pre: skills.pre * factor,
    cre: skills.cre * factor,
    def: skills.def * factor,
  };
}

/**
 * Simula un partido de 90 minutos. `team0` es el local (salvo `neutral`).
 *
 * En cada minuto:
 *  1. La Presión decide quién tiene el balón.
 *  2. La Creación del que ataca se enfrenta a la Marcación del que defiende para crear una ocasión.
 *  3. La Definición del que ataca se enfrenta a la Portería del que defiende para marcar.
 *
 * Además, en pocos partidos hay una roja, un penal o amarillas. El consumo del generador
 * aleatorio no depende de `detail`, así que el resultado es el mismo con o sin sucesos.
 */
export function simulateMatch(
  team0: MatchTeam,
  team1: MatchTeam,
  rng: Rng,
  options: MatchOptions = {},
): MatchResult {
  const p = options.params ?? DEFAULT_PARAMS;
  const detail = options.detail ?? false;
  const k = p.defenseConstant;

  const base: [Skills, Skills] = [
    withMorale(team0.skills, team0.morale, p),
    withMorale(team1.skills, team1.morale, p),
  ];
  const strength: [number, number] = [options.neutral ? 1 : 1 + p.homeAdvantage, 1];

  const goals: [number, number] = [0, 0];
  const possession: [number, number] = [0, 0];
  const chances: [number, number] = [0, 0];
  const penalties: [number, number] = [0, 0];
  const yellows: [number, number] = [0, 0];
  const reds: [number, number] = [0, 0];
  const events: MatchEvent[] = [];

  const penaltyPerMinute = p.penaltyChance / p.minutes;
  const redPerMinute = p.redCardChance / p.minutes;
  let redsSoFar = 0;
  const yellowChance = p.yellowsPerMatch / p.minutes;

  for (let minute = 1; minute <= p.minutes; minute++) {
    if (rng.next() < redPerMinute * p.redCardRepeatFactor ** redsSoFar) {
      redsSoFar++;
      const redSide = rng.int(0, 1) as Side;
      strength[redSide] *= 1 - p.redCardPenalty;
      reds[redSide]++;
      if (detail) events.push({ minute, team: redSide, type: "red" });
    }
    const isPenalty = rng.next() < penaltyPerMinute;
    const kNow = k * (1 + p.openEase * Math.max(0, goals[0] + goals[1] - 3));

    // El que va ganando por mucho baja el ritmo (solo afecta a su ataque y su control).
    const lead = goals[0] - goals[1];
    const ease: [number, number] = [1, 1];
    if (p.leadEase > 0 && Math.abs(lead) >= 2) ease[lead > 0 ? 0 : 1] = Math.max(0.4, 1 - p.leadEase * (Math.abs(lead) - 1));
    const pre0 = base[0].pre * strength[0] * ease[0];
    const pre1 = base[1].pre * strength[1] * ease[1];
    const attacker: Side = rng.next() < possessionProbability(pre0, pre1) ? 0 : 1;
    const defender: Side = attacker === 0 ? 1 : 0;
    possession[attacker]++;

    if (isPenalty) {
      penalties[attacker]++;
      if (rng.chance(p.penaltyConversion)) {
        goals[attacker]++;
        if (detail) events.push({ minute, team: attacker, type: "penalty_goal" });
      } else if (detail) {
        events.push({ minute, team: attacker, type: "penalty_miss" });
      }
    } else {
      const creation = base[attacker].cre * strength[attacker];
      const marking = base[defender].mar * strength[defender];
      if (rng.next() < chanceProbability(creation, marking, kNow)) {
        chances[attacker]++;
        if (detail) events.push({ minute, team: attacker, type: "chance" });
        const finishing = base[attacker].def * strength[attacker];
        const goalkeeping = base[defender].por * strength[defender];
        if (rng.next() < goalProbability(finishing, goalkeeping, kNow)) {
          goals[attacker]++;
          if (detail) events.push({ minute, team: attacker, type: "goal" });
        }
      }
    }

    if (rng.next() < yellowChance) {
      const side = rng.int(0, 1) as Side;
      yellows[side]++;
      if (detail) events.push({ minute, team: side, type: "yellow" });
    }
  }

  return { goals, possession, chances, penalties, yellows, reds, events };
}
