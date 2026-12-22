// Cuánto cambian las rachas según el orden de los torneos. Uso: npx tsx scripts/streak-order.ts [universos] [temporadas]
import { UniverseSim } from "../src/evolution/universe";

const U = Number(process.argv[2] ?? 20), N = Number(process.argv[3] ?? 40);
type G = { team: string; gf: number; gc: number; key: number };
const CUP = ["R32", "R16", "QF", "SF", "Final"];
// Orden A (actual): liga, copa, Shields, Trophy, Supercup. Orden B: las rondas de copa intercaladas en la liga.
const cupAfterJ = [3, 6, 9, 11, 14]; // la ronda i de copa se juega tras esta jornada
const orderA = { league: (j: number) => j, cup: (c: number) => 20 + c };
const orderB = { league: (j: number) => j + cupAfterJ.filter((x) => x < j).length * 0 + cupAfterJ.filter((x) => x < j).length * 0.0, cup: (c: number) => (cupAfterJ[c] as number) + 0.5 };
const orders = { "A · liga, luego copa (actual)": orderA, "B · copa intercalada en la liga": orderB };

const res: Record<string, { unb: number[]; win: number[]; los: number[]; top: { unb: number; win: number; los: number } }> = {};
for (const k of Object.keys(orders)) res[k] = { unb: [], win: [], los: [], top: { unb: 0, win: 0, los: 0 } };
for (let u = 0; u < U; u++) {
  const sim = new UniverseSim(`ord${u}`);
  const games: Array<Map<string, G[]>> = []; // por orden
  const perOrder = Object.fromEntries(Object.keys(orders).map((k) => [k, new Map<string, Array<{ gf: number; gc: number; key: number }>>()])) as Record<string, Map<string, Array<{ gf: number; gc: number; key: number }>>>;
  void games;
  for (let s = 1; s <= N; s++) {
    const r = sim.next().result; if (!r.league || !r.cup) continue;
    for (const [name, o] of Object.entries(orders)) {
      const map = perOrder[name]!;
      const add = (team: string, gf: number, gc: number, key: number): void => { const l = map.get(team) ?? []; l.push({ gf, gc, key: s * 1000 + key }); map.set(team, l); };
      const j = (stage: string): number => Number(stage.split("-J")[1]);
      for (const m of r.league.matches) { const k = o.league(j(m.stage)); add(m.home, m.goals[0], m.goals[1], k); add(m.away, m.goals[1], m.goals[0], k); }
      for (const t of r.cup.ties) { const k = o.cup(CUP.indexOf(t.stage)); t.legs.forEach((l, i) => { const a = i === 0 ? t.a : t.b, b = i === 0 ? t.b : t.a; const [ga, gb] = i === 0 ? [l[0], l[1]] : [l[1], l[0]]; add(a, ga, gb, k + i * 0.01); add(b, gb, ga, k + i * 0.01); }); }
      let base = 40;
      for (const sh of r.shields) { for (const m of sh.matches) { const k = base + Number(m.stage.split("-J")[1]); add(m.home, m.goals[0], m.goals[1], k); add(m.away, m.goals[1], m.goals[0], k); } }
      for (const sh of r.shields) sh.final.legs.forEach((l, i) => { const a = i === 0 ? sh.final.a : sh.final.b, b = i === 0 ? sh.final.b : sh.final.a; const [ga, gb] = i === 0 ? [l[0], l[1]] : [l[1], l[0]]; add(a, ga, gb, 50 + i); add(b, gb, ga, 50 + i); });
      for (const t of r.trophy.ties) { const k = 60 + (t.stage === "Final" ? 1 : 0); add(t.a, t.legs[0]![0], t.legs[0]![1], k); add(t.b, t.legs[0]![1], t.legs[0]![0], k); }
      if (r.supercup) { const t = r.supercup.tie; add(t.a, t.legs[0]![0], t.legs[0]![1], 70); add(t.b, t.legs[0]![1], t.legs[0]![0], 70); }
    }
  }
  for (const [name, map] of Object.entries(perOrder)) {
    let bu = 0, bw = 0, bl = 0;
    for (const [, l] of map) {
      l.sort((a, b) => a.key - b.key);
      let cu = 0, cw = 0, cl = 0, mu = 0, mw = 0, ml = 0;
      for (const g of l) { cu = g.gf >= g.gc ? cu + 1 : 0; cw = g.gf > g.gc ? cw + 1 : 0; cl = g.gf < g.gc ? cl + 1 : 0; mu = Math.max(mu, cu); mw = Math.max(mw, cw); ml = Math.max(ml, cl); }
      res[name]!.unb.push(mu); res[name]!.win.push(mw); res[name]!.los.push(ml);
      bu = Math.max(bu, mu); bw = Math.max(bw, mw); bl = Math.max(bl, ml);
    }
    const t = res[name]!.top; t.unb += bu / U; t.win += bw / U; t.los += bl / U;
  }
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`${U} universos × ${N} temporadas. Racha máxima por equipo (media) y la mayor de cada universo (media):`);
for (const [name, r] of Object.entries(res)) console.log(`  ${name}\n    invicto ${mean(r.unb).toFixed(1)} (máx. del universo ${r.top.unb.toFixed(1)}) · victorias ${mean(r.win).toFixed(1)} (${r.top.win.toFixed(1)}) · derrotas ${mean(r.los).toFixed(1)} (${r.top.los.toFixed(1)})`);
