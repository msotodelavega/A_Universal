import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { UniverseSim } from "../src/evolution/universe";
import { CURRENT_ENGINE, LEGACY_ENGINE, isEngineVersion } from "../src/engine/versions";

/** Huella de 8 temporadas completas (resultados de todos los partidos). */
function hash(seed: string, engine: number, seasons = 8): string {
  const sim = new UniverseSim(seed, undefined, engine);
  const h = createHash("sha1");
  for (let i = 0; i < seasons; i++) h.update(JSON.stringify(sim.next().result));
  return h.digest("hex");
}

describe("versiones del motor", () => {
  it("la versión 1 reproduce exactamente el motor anterior a los frenos de goleadas", () => {
    // Huellas tomadas del motor original (antes de leadEase, openEase y los Shields por ranking).
    expect(hash("h1", LEGACY_ENGINE)).toBe("5d846442dfbe6836f16335ade72078f26514db7d");
    expect(hash("h2", LEGACY_ENGINE)).toBe("4177e6f1d1b1519c81929d602fde5adbb3d1f080");
  });

  it("la versión 2 da resultados distintos a la 1 con la misma semilla", () => {
    expect(hash("h1", CURRENT_ENGINE, 3)).not.toBe(hash("h1", LEGACY_ENGINE, 3));
  });

  it("dos universos de versiones distintas pueden alternarse sin contaminarse", () => {
    const a = new UniverseSim("h1", undefined, LEGACY_ENGINE);
    const b = new UniverseSim("h1", undefined, CURRENT_ENGINE);
    const h = createHash("sha1");
    for (let i = 0; i < 8; i++) { h.update(JSON.stringify(a.next().result)); b.next(); }
    expect(h.digest("hex")).toBe("5d846442dfbe6836f16335ade72078f26514db7d");
  });

  it("reconoce las versiones que existen", () => {
    expect(isEngineVersion(1)).toBe(true);
    expect(isEngineVersion(CURRENT_ENGINE)).toBe(true);
    expect(isEngineVersion(99)).toBe(false);
    expect(isEngineVersion(undefined)).toBe(false);
  });
});
