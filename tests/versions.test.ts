import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { UniverseSim } from "../src/evolution/universe";
import { CURRENT_ENGINE, LEGACY_ENGINE, isEngineVersion, normalizeSchedule, scheduleFromSave, scheduleToSave, versionAt, withChange, type RuleSchedule } from "../src/engine/versions";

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

  const hashRange = (sim: UniverseSim, from: number, to: number): string => {
    const h = createHash("sha1");
    for (let s = sim.season + 1; s <= to; s++) { const r = JSON.stringify(sim.next().result); if (s >= from) h.update(r); }
    return h.digest("hex");
  };
  const schedule: RuleSchedule = [{ from: 1, version: LEGACY_ENGINE }, { from: 4, version: CURRENT_ENGINE }];

  it("cambiar de reglas a mitad de partida no toca las temporadas ya jugadas", () => {
    const old = hashRange(new UniverseSim("h1", undefined, LEGACY_ENGINE), 1, 3);
    const changed = hashRange(new UniverseSim("h1", undefined, schedule), 1, 3);
    expect(changed).toBe(old);
  });

  it("desde la temporada del cambio rigen las reglas nuevas", () => {
    const stayed = hashRange(new UniverseSim("h1", undefined, LEGACY_ENGINE), 4, 6);
    const changed = hashRange(new UniverseSim("h1", undefined, schedule), 4, 6);
    expect(changed).not.toBe(stayed);
  });

  it("programar el cambio en pleno juego da lo mismo que tenerlo desde el principio", () => {
    const fromStart = hashRange(new UniverseSim("h1", undefined, schedule), 4, 6);
    const live = new UniverseSim("h1", undefined, LEGACY_ENGINE);
    for (let i = 0; i < 3; i++) live.next();
    live.setRules(schedule);
    expect(hashRange(live, 4, 6)).toBe(fromStart);
  });

  it("recalcular una partida con cambios de reglas da exactamente lo mismo", () => {
    const a = hashRange(new UniverseSim("h2", undefined, schedule), 1, 6);
    const b = hashRange(new UniverseSim("h2", undefined, schedule), 1, 6);
    expect(a).toBe(b);
  });

  it("el calendario de reglas se lee, se cambia y se guarda", () => {
    expect(versionAt(schedule, 1)).toBe(1);
    expect(versionAt(schedule, 3)).toBe(1);
    expect(versionAt(schedule, 4)).toBe(2);
    expect(versionAt(schedule, 50)).toBe(2);
    // Partidas antiguas: una sola versión, o ninguna (versión 1).
    expect(scheduleFromSave(undefined, 2)).toEqual([{ from: 1, version: 2 }]);
    expect(scheduleFromSave(undefined, undefined)).toEqual([{ from: 1, version: 1 }]);
    expect(scheduleFromSave([[1, 1], [8, 2]])).toEqual([{ from: 1, version: 1 }, { from: 8, version: 2 }]);
    expect(scheduleFromSave("basura", 99)).toEqual([{ from: 1, version: 1 }]);
    expect(scheduleFromSave(scheduleToSave(schedule))).toEqual(schedule);
    // Un cambio programado se puede rehacer, y repetir la versión vigente no añade nada.
    const pending = withChange(normalizeSchedule(1), 5, 2);
    expect(pending).toEqual([{ from: 1, version: 1 }, { from: 5, version: 2 }]);
    expect(withChange(pending, 5, 1)).toEqual([{ from: 1, version: 1 }]);
    expect(withChange(pending, 5, 2)).toEqual(pending);
  });
});
