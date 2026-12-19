import { createRng, seedFrom, type Rng } from "../engine/index";
import type { Context } from "./types";

/** Generador de una competición o sorteo, derivado de la semilla del universo. */
export function rngFor(ctx: Context, ...parts: Array<string | number>): Rng {
  return createRng(seedFrom(ctx.seed, ctx.season, ...parts));
}

/** Mezcla Fisher-Yates con el generador dado. No modifica el original. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}
