import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { UniverseSim } from "../src/evolution/universe";
import { doubleRoundRobin } from "../src/competitions/play";
import { applyEngine, CURRENT_ENGINE, LEGACY_ENGINE, isEngineVersion, normalizeSchedule, scheduleFromSave, scheduleToSave, versionAt, withChange, type RuleSchedule } from "../src/engine/versions";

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

  describe("calendario equilibrado (v2)", () => {
    const names = (n: number): string[] => Array.from({ length: n }, (_, i) => `T${i}`);
    for (const n of [8, 4]) {
      it(`con ${n} equipos: todos se enfrentan ida y vuelta, nadie repite rival en jornadas seguidas ni juega más de 2 seguidos igual`, () => {
        applyEngine(2);
        const ids = names(n); const rounds = doubleRoundRobin(ids);
        expect(rounds).toHaveLength(2 * (n - 1));
        const seen = new Map<string, number>();
        for (const r of rounds) { expect(r).toHaveLength(n / 2); for (const m of r) seen.set(`${m.home}>${m.away}`, (seen.get(`${m.home}>${m.away}`) ?? 0) + 1); }
        expect(seen.size).toBe(n * (n - 1));
        expect([...seen.values()].every((c) => c === 1)).toBe(true);
        for (const id of ids) {
          const seq = rounds.map((r) => r.find((m) => m.home === id || m.away === id)!);
          const rivals = seq.map((m) => (m.home === id ? m.away : m.home));
          const home = seq.map((m) => m.home === id);
          expect(home.filter(Boolean)).toHaveLength(n - 1);
          let run = 1;
          for (let i = 1; i < home.length; i++) { run = home[i] === home[i - 1] ? run + 1 : 1; expect(run).toBeLessThanOrEqual(2); expect(rivals[i]).not.toBe(rivals[i - 1]); }
          expect(rivals.slice(n - 1).join()).not.toBe(rivals.slice(0, n - 1).join());
        }
      });
    }

    it("en la v1 el calendario antiguo se conserva (rachas de 7 de local o de visita)", () => {
      applyEngine(1);
      const rounds = doubleRoundRobin(names(8));
      const id = "T1"; let run = 1, worst = 1; let prev: boolean | null = null;
      for (const r of rounds) { const m = r.find((x) => x.home === id || x.away === id)!; const h = m.home === id; run = prev === h ? run + 1 : 1; worst = Math.max(worst, run); prev = h; }
      expect(worst).toBeGreaterThanOrEqual(5);
      applyEngine(CURRENT_ENGINE);
    });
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
    expect(versionAt(schedule, 4)).toBe(CURRENT_ENGINE);
    expect(versionAt(schedule, 50)).toBe(CURRENT_ENGINE);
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
