import { describe, expect, it } from "vitest";
import { createRng } from "../src/engine/index";
import {
  DEFAULT_DEVELOPMENT, UNIVERSE_TEAMS, developSkills, investmentWave, phaseIndex, powerAt, simulateUniverse,
} from "../src/index";

describe("Inversión", () => {
  it("las 16 fases son distintas y las 4 parejas de cada casa también", () => {
    expect(new Set(UNIVERSE_TEAMS.map((t) => t.phase)).size).toBe(16);
    for (const house of ["Spring", "Summer", "Autumn", "Winter"]) {
      const phases = new Set(UNIVERSE_TEAMS.filter((t) => t.house === house).map((t) => t.phase));
      expect(phases.size).toBe(4);
    }
  });
  it("los dos equipos de un par comparten fase", () => {
    for (let i = 0; i < 32; i += 2) expect(UNIVERSE_TEAMS[i]?.phase).toBe(UNIVERSE_TEAMS[i + 1]?.phase);
  });
  it("la onda tiene ciclo de 6 y la Potencia queda entre 92 y 108", () => {
    expect(investmentWave(1, 0)).toBeCloseTo(0);
    for (let p = 0; p < 16; p++) {
      expect(investmentWave(7, p)).toBeCloseTo(investmentWave(1, p));
      for (let s = 1; s <= 12; s++) { expect(powerAt(s, p)).toBeGreaterThanOrEqual(92 - 1e-9); expect(powerAt(s, p)).toBeLessThanOrEqual(108 + 1e-9); }
    }
    expect(phaseIndex(0, 0)).toBe(0);
  });
});

describe("Desarrollo", () => {
  it("mantiene la suma en 100 y cada habilidad entre 10 y 60", () => {
    const rng = createRng(1);
    let s = { por: 20, mar: 20, pre: 20, cre: 20, def: 20 };
    for (let i = 0; i < 2000; i++) {
      s = developSkills(s, rng);
      const v = Object.values(s);
      expect(v.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 6);
      for (const x of v) { expect(x).toBeGreaterThanOrEqual(10 - 1e-9); expect(x).toBeLessThanOrEqual(60 + 1e-9); }
    }
  });
  it("el cambio anual es suave: típico cerca del 2 % y nunca más del 9 % antes de normalizar", () => {
    const rng = createRng(2); const ch: number[] = [];
    for (let i = 0; i < 4000; i++) {
      const a = { por: 25, mar: 15, pre: 20, cre: 22, def: 18 }; const b = developSkills(a, rng, DEFAULT_DEVELOPMENT);
      for (const k of ["por", "mar", "pre", "cre", "def"] as const) ch.push(Math.abs(b[k] / a[k] - 1));
    }
    ch.sort((x, y) => x - y);
    expect(ch[ch.length >> 1]).toBeGreaterThan(0.01); expect(ch[ch.length >> 1]).toBeLessThan(0.03);
    expect(ch[ch.length - 1]).toBeLessThan(0.15);
  });
});

describe("universo", () => {
  it("simula varias temporadas seguidas y es determinista", () => {
    const run = () => { const out: string[] = []; simulateUniverse("u", 4, (s) => out.push(`${s.result.season}:${s.result.trophy.champion}:${s.result.cup?.champion ?? "-"}`)); return out; };
    const a = run();
    expect(a).toHaveLength(4);
    expect(run()).toEqual(a);
  });
});

describe("reproducción de partidos", () => {
  it("un partido reproducido con detalle da el mismo marcador que el guardado", async () => {
    const { UniverseSim, replayMatch, replayTie } = await import("../src/index");
    const sim = new UniverseSim("replay");
    sim.next();
    const snap = sim.next();
    const team = (id: string) => ({ id, skills: snap.skills[id]!, morale: snap.morale[id] ?? 0 });
    for (const m of snap.result.league!.matches.slice(0, 40)) {
      const r = replayMatch(m, team);
      expect([r.goals[0], r.goals[1]]).toEqual(m.goals);
      expect(r.events.filter((e) => e.type === "goal" || e.type === "penalty_goal")).toHaveLength(m.goals[0] + m.goals[1]);
    }
    for (const t of snap.result.cup!.ties) {
      const r = replayTie(t, team);
      expect(r.winner === 0 ? t.a : t.b).toBe(t.winner);
    }
  });
});
