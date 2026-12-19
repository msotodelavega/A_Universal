/**
 * Generador de números aleatorios con semilla (sfc32).
 *
 * Con la misma semilla produce siempre la misma secuencia, de modo que un partido
 * se puede reproducir idéntico guardando solo su semilla.
 */
export interface Rng {
  /** Número en [0, 1). */
  next(): number;
  /** Verdadero con probabilidad p. */
  chance(p: number): boolean;
  /** Entero en [min, max], ambos incluidos. */
  int(min: number, max: number): number;
  /** Número con distribución normal estándar. */
  normal(): number;
}

/** Mezcla de texto a un entero de 32 bits (xmur3). */
function hashString(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

/** Convierte cualquier combinación de textos y números en una semilla de 32 bits. */
export function seedFrom(...parts: Array<string | number>): number {
  return hashString(parts.join("|"))();
}

/** Crea un generador a partir de una semilla (número o texto). */
export function createRng(seed: number | string): Rng {
  const next32 = hashString(String(seed));
  let a = next32();
  let b = next32();
  let c = next32();
  let d = next32();

  const raw = (): number => {
    // sfc32
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };

  // Se descartan las primeras salidas para mezclar bien la semilla.
  for (let i = 0; i < 12; i++) raw();

  return {
    next: raw,
    chance: (p) => raw() < p,
    int: (min, max) => min + Math.floor(raw() * (max - min + 1)),
    normal: () => {
      const u = 1 - raw();
      const v = raw();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
  };
}
