import { describe, expect, it } from "vitest";
import { createRng, drawInitialSkills, seedFrom, type Skills } from "../src/engine/index";
import {
  TEAMS, CUP_CHAMPION_POINTS, CUP_CHAMPION_POINTS_V2, CUP_POINTS, SHIELD_POINTS, SUPERCUP_POINTS, TROPHY_POINTS, leaguePoints, applyPromotions, buildTable, historicalRanking, moraleFromPoints, playSeason,
  type SeasonInput, type SeasonResult,
} from "../src/index";
import { applyEngine, CURRENT_ENGINE } from "../src/engine/versions";
import { doubleRoundRobin } from "../src/competitions/play";

const houses: Record<string, string[]> = {};
for (const t of TEAMS) (houses[t.house] ??= []).push(t.name);
const allIds = Object.values(houses).flat();
const skillMap = new Map<string, Skills>();
for (const id of allIds) skillMap.set(id, drawInitialSkills(createRng(seedFrom("skills", id))));

function input(over: Partial<SeasonInput>): SeasonInput {
  return {
    seed: "test", season: 1, houses, tiers: null, skills: (id) => skillMap.get(id) as Skills,
    previousPoints: null, pointsHistory: {}, ...over,
  };
}
function play2(): { s1: SeasonResult; s2: SeasonResult } {
  const s1 = playSeason(input({}));
  const history: Record<string, number[]> = {};
  const prev: Record<string, number> = {};
  for (const id of allIds) { prev[id] = (s1.points[id] as { total: number }).total; history[id] = [prev[id] as number]; }
  const s2 = playSeason(input({ season: 2, tiers: s1.nextTiers, previousPoints: prev, pointsHistory: history }));
  return { s1, s2 };
}

describe("calendario y tabla", () => {
  it("ida y vuelta: 14 jornadas de 4 partidos y cada equipo enfrenta a cada rival una vez en casa y una fuera", () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    const rounds = doubleRoundRobin(ids);
    expect(rounds).toHaveLength(14);
    const seen = new Set<string>();
    for (const r of rounds) { expect(r).toHaveLength(4); for (const m of r) seen.add(`${m.home}>${m.away}`); }
    expect(seen.size).toBe(56);
    for (const r of rounds) expect(new Set(r.flatMap((m) => [m.home, m.away])).size).toBe(8);
  });
  it("desempates: puntos, diferencia, goles a favor, goles en contra, ranking y sorteo", () => {
    const m = (home: string, away: string, g: [number, number]) => ({ competition: "x", stage: "s", home, away, seed: 0, goals: g });
    const rng = () => createRng(1);
    const t1 = buildTable(["a", "b"], [m("a", "b", [1, 1])], (id) => (id === "b" ? 5 : 0), rng());
    expect(t1.map((r) => r.team)).toEqual(["b", "a"]); // todo igual: gana el mejor ranking
    const t2 = buildTable(["a", "b", "c"], [m("a", "c", [2, 0]), m("b", "c", [1, 0])], () => 0, rng());
    expect(t2.map((r) => r.team)).toEqual(["a", "b", "c"]); // mismos puntos: diferencia de goles
  });
});

describe("puntos y moral", () => {
  it("moral: +1 para el mejor, −1 para el peor y promedio en empates", () => {
    const mo = moraleFromPoints({ a: 10, b: 5, c: 5, d: 0 });
    expect(mo.a).toBeCloseTo(1); expect(mo.d).toBeCloseTo(-1);
    expect(mo.b).toBeCloseTo(mo.c as number); expect(mo.b).toBeCloseTo(0);
  });
  it("ranking histórico con peso 0,8 por temporada y 12 temporadas", () => {
    expect(historicalRanking([10])).toBe(10);
    expect(historicalRanking([10, 10])).toBeCloseTo(18);
    expect(historicalRanking(new Array(20).fill(1))).toBeCloseTo((1 - 0.8 ** 12) / 0.2);
  });
  it("ascensos y descensos mantienen 4 niveles de 8", () => {
    const tables = [0, 1, 2, 3].map((t) => Array.from({ length: 8 }, (_, i) => ({ team: `t${t}-${i}`, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0 })));
    const next = applyPromotions(tables);
    expect(next.map((t) => t.length)).toEqual([8, 8, 8, 8]);
    expect(next[0]).toContain("t1-0"); expect(next[1]).toContain("t0-7"); expect(next[3]).toContain("t2-7");
  });
});

describe("temporada", () => {
  const { s1, s2 } = play2();
  it("la temporada 1 solo juega Shields y Trophy: 107 partidos", () => {
    expect(s1.matchCount).toBe(107);
    expect(s1.league).toBeNull(); expect(s1.cup).toBeNull();
  });
  it("la pirámide inicial tiene 8 equipos por nivel, 2 de cada casa", () => {
    expect(s1.tiers.map((t) => t.length)).toEqual([8, 8, 8, 8]);
    const house = new Map(TEAMS.map((t) => [t.name, t.house]));
    for (const tier of s1.tiers) {
      const count: Record<string, number> = {};
      for (const id of tier) count[house.get(id) as string] = (count[house.get(id) as string] ?? 0) + 1;
      expect(Object.values(count)).toEqual([2, 2, 2, 2]);
    }
    expect(new Set(s1.tiers.flat()).size).toBe(32);
  });
  it("una temporada completa tiene 394 partidos (393 más la Stellar Supercup)", () => {
    expect(s2.matchCount).toBe(394);
    expect(s2.league?.matches).toHaveLength(224);
    expect(s2.cup?.ties).toHaveLength(31);
  });
  it("los puntos de temporada son válidos y la liga reparte la tabla completa", () => {
    for (const id of allIds) {
      const p = s2.points[id]!;
      expect(p.total).toBeLessThanOrEqual(100);
      expect(p.total).toBeGreaterThanOrEqual(0);
    }
    const champs = s2.league!.tables.map((t) => t[0]!.team);
    champs.forEach((id, t) => expect(s2.points[id]!.league).toBe([54, 31, 17, 7][t]));
  });
  it("la pirámide siguiente sigue teniendo 32 equipos distintos", () => {
    expect(s2.nextTiers.map((t) => t.length)).toEqual([8, 8, 8, 8]);
    expect(new Set(s2.nextTiers.flat()).size).toBe(32);
  });
  it("es determinista con la misma semilla", () => {
    const again = play2();
    expect(again.s2.points).toEqual(s2.points);
    expect(again.s2.nextTiers).toEqual(s2.nextTiers);
  });

  it("los grupos de los Shields reparten las parejas de ranking: uno de cada pareja por grupo", () => {
    // Se reconstruye el sorteo con el ranking de la temporada 2 (puntos de la 1).
    const s1 = playSeason(input({}));
    const prev = Object.fromEntries(allIds.map((id) => [id, (s1.points[id] as { total: number }).total]));
    const hist = Object.fromEntries(allIds.map((id) => [id, [prev[id] as number]]));
    const r2 = playSeason(input({ season: 2, tiers: s1.nextTiers, previousPoints: prev, pointsHistory: hist }));
    const rk = (id: string): number => historicalRanking(hist[id] as number[]);
    for (const sh of r2.shields) {
      const sorted = [...sh.groups[0]!.ids, ...sh.groups[1]!.ids].sort((a, b) => rk(b) - rk(a));
      for (let i = 0; i < 8; i += 2) {
        const a = sorted[i] as string, b = sorted[i + 1] as string;
        const ga = sh.groups[0]!.ids.includes(a) ? 0 : 1, gb = sh.groups[0]!.ids.includes(b) ? 0 : 1;
        if (rk(a) !== rk(b)) expect(ga).not.toBe(gb);
      }
    }
  });

  it("la Stellar Supercup enfrenta al campeón de liga con el de copa, a partido único y sin puntos", () => {
    const sc = s2.supercup;
    expect(sc).toBeDefined();
    const top = (s2.league as { tables: { team: string }[][] }).tables[0] as { team: string }[];
    const champ = top[0]?.team as string;
    expect(sc?.leagueChampion).toBe(champ);
    const cupChamp = (s2.cup as { champion: string }).champion;
    expect(sc?.opponent).toBe(cupChamp === champ ? top[1]?.team : cupChamp);
    expect(sc?.tie.legs.length).toBe(1);
    expect(sc?.tie.neutral).toBe(true);
    expect([sc?.tie.a, sc?.tie.b]).toContain(sc?.champion);
    expect(sc?.opponent).not.toBe(sc?.leagueChampion);
  });

  it("el campeón de la Stellar Supercup suma 3 puntos y el finalista ninguno", () => {
    const sc = s2.supercup as { champion: string; finalist: string };
    const pw = s2.points[sc.champion] as { league: number; cup: number; shield: number; trophy: number; supercup?: number; total: number };
    expect(pw.supercup).toBe(3);
    expect(pw.total).toBe(pw.league + pw.cup + pw.shield + pw.trophy + 3);
    expect((s2.points[sc.finalist] as { supercup?: number }).supercup).toBeUndefined();
    const others = Object.entries(s2.points).filter(([id]) => id !== sc.champion);
    expect(others.every(([, p]) => (p as { supercup?: number }).supercup === undefined)).toBe(true);
  });

  it("la temporada 1 no tiene Stellar Supercup", () => {
    expect(s1.supercup).toBeUndefined();
  });

  it("con el motor v2 una temporada perfecta sigue sumando 100 puntos", () => {
    const perfect = leaguePoints(1, 1) + CUP_CHAMPION_POINTS_V2 + SHIELD_POINTS.champion + TROPHY_POINTS.champion + SUPERCUP_POINTS.champion;
    expect(leaguePoints(1, 1)).toBe(54);
    expect(CUP_CHAMPION_POINTS_V2).toBe(28);
    expect(perfect).toBe(100);
    // Ningún equipo sin título de copa llega al valor del campeón por la copa sola.
    expect(CUP_POINTS.Final).toBeLessThan(CUP_CHAMPION_POINTS_V2);
    // El subcampeón del nivel 1 suma 47 y sigue por encima del 3.º (42).
    expect(leaguePoints(1, 2)).toBe(47);
    expect(leaguePoints(1, 2)).toBeGreaterThan(leaguePoints(1, 3));
  });

  it("con el motor v1 una temporada perfecta suma 100 sin Stellar Supercup", () => {
    applyEngine(1);
    try {
      expect(leaguePoints(1, 1) + CUP_CHAMPION_POINTS + SHIELD_POINTS.champion + TROPHY_POINTS.champion).toBe(100);
      expect(leaguePoints(1, 1)).toBe(55);
      expect(leaguePoints(1, 2)).toBe(48);
    } finally { applyEngine(CURRENT_ENGINE); }
  });
});
