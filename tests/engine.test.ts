import { describe, expect, it } from "vitest";
import {
  chanceProbability, createRng, DEFAULT_PARAMS, EVEN_SHARES, makeMatchTeam,
  playKnockoutMatch, playTwoLegged, simulateMatch, simulateShootout,
} from "../src/engine/index";

const even = (id: string, power = 100, morale = 0) => makeMatchTeam(id, EVEN_SHARES, power, morale);

describe("motor", () => {
  it("es determinista por semilla", () => {
    const a = simulateMatch(even("a"), even("b"), createRng(7), { detail: true });
    const b = simulateMatch(even("a"), even("b"), createRng(7), { detail: false });
    expect(a.goals).toEqual(b.goals);
    expect(a.possession).toEqual(b.possession);
  });

  it("la ocasión depende de la Marcación del rival, no de su Creación", () => {
    const k = DEFAULT_PARAMS.defenseConstant;
    expect(chanceProbability(20, 10, k)).toBeGreaterThan(chanceProbability(20, 30, k));
    const t1 = { ...even("a"), skills: { por: 20, mar: 20, pre: 20, cre: 20, def: 20 } };
    const t2 = { ...even("b"), skills: { por: 20, mar: 20, pre: 20, cre: 60, def: 20 } };
    const t3 = { ...even("b"), skills: { por: 20, mar: 20, pre: 20, cre: 5, def: 20 } };
    const avg = (rival: typeof t2) => {
      const rng = createRng(3); let c = 0;
      for (let i = 0; i < 4000; i++) c += simulateMatch(t1, rival, rng, { params: { ...DEFAULT_PARAMS, leadEase: 0, openEase: 0 } }).chances[0];
      return c / 4000;
    };
    expect(Math.abs(avg(t2) - avg(t3))).toBeLessThan(0.25);
  });

  it("el equipo con más Potencia gana más", () => {
    const rng = createRng(11); let w = 0, l = 0;
    for (let i = 0; i < 4000; i++) {
      const r = simulateMatch(even("a", 108), even("b", 92), rng);
      if (r.goals[0] > r.goals[1]) w++; else if (r.goals[0] < r.goals[1]) l++;
    }
    expect(w).toBeGreaterThan(l);
  });

  it("promedio de goles cerca de 2,8", () => {
    const rng = createRng(5); let g = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const r = simulateMatch(even("a"), even("b"), rng); g += r.goals[0] + r.goals[1]; }
    expect(Math.abs(g / n - 2.8)).toBeLessThan(0.1);
  });

  it("las rojas y penales ocurren con la tasa acordada", () => {
    const rng = createRng(9); let reds = 0, pens = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const r = simulateMatch(even("a"), even("b"), rng); reds += r.reds[0] + r.reds[1]; pens += r.penalties[0] + r.penalties[1]; }
    expect(reds / n).toBeGreaterThan(0.08); expect(reds / n).toBeLessThan(0.12);
    expect(pens / n).toBeGreaterThan(0.17); expect(pens / n).toBeLessThan(0.23);
  });

  it("la tanda termina y es 50/50", () => {
    const rng = createRng(1); let w0 = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const s = simulateShootout(rng); expect(s.score[0]).not.toBe(s.score[1]); if (s.winner === 0) w0++; }
    expect(Math.abs(w0 / n - 0.5)).toBeLessThan(0.02);
  });

  it("ida y vuelta suma goles y desempata por penales", () => {
    const rng = createRng(2);
    for (let i = 0; i < 500; i++) {
      const r = playTwoLegged(even("a"), even("b"), rng);
      expect(r.aggregate[0]).toBe(r.legs[0].goals[0] + r.legs[1].goals[0]);
      if (r.aggregate[0] === r.aggregate[1]) expect(r.decidedBy).toBe("penalties");
      else expect(r.winner).toBe(r.aggregate[0] > r.aggregate[1] ? 0 : 1);
    }
  });

  it("partido único con empate va a penales", () => {
    const rng = createRng(4); let seen = false;
    for (let i = 0; i < 300; i++) { const r = playKnockoutMatch(even("a"), even("b"), rng); if (r.decidedBy === "penalties") { seen = true; expect(r.match.goals[0]).toBe(r.match.goals[1]); } }
    expect(seen).toBe(true);
  });

  it("el local gana más que el visitante", () => {
    const rng = createRng(21); let w = 0, l = 0;
    for (let i = 0; i < 20000; i++) { const r = simulateMatch(even("a"), even("b"), rng); if (r.goals[0] > r.goals[1]) w++; else if (r.goals[0] < r.goals[1]) l++; }
    expect(w / 20000 - l / 20000).toBeGreaterThan(0.05);
  });

  it("en ida y vuelta la localidad se compensa entre los dos equipos", () => {
    const rng = createRng(22); let g0 = 0, g1 = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const r = playTwoLegged(even("a"), even("b"), rng); g0 += r.aggregate[0]; g1 += r.aggregate[1]; }
    expect(Math.abs(g0 - g1) / n).toBeLessThan(0.05);
  });

  it("cada roja reduce la probabilidad de otra", () => {
    const rng = createRng(23); let one = 0, two = 0; const n = 100000;
    for (let i = 0; i < n; i++) { const r = simulateMatch(even("a"), even("b"), rng); const t = r.reds[0] + r.reds[1]; if (t >= 1) one++; if (t >= 2) two++; }
    expect(two / one).toBeLessThan(0.1);
  });
});
