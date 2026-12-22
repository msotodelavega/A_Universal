// Cuánto aporta cada competencia a la variación de los puntos de temporada. Uso: npx tsx scripts/points-share.ts [versión del motor]
import { UniverseSim } from "../src/evolution/universe";
import { CURRENT_ENGINE } from "../src/engine/versions";

const engine = Number(process.argv[2] ?? CURRENT_ENGINE);
const seeds = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
const N = 40;
type P = { league: number; cup: number; shield: number; trophy: number; supercup?: number; total: number };
const rows: Array<{ p: P; tier: number }> = [];
for (const seed of seeds) {
  const sim = new UniverseSim(seed, undefined, engine);
  for (let s = 1; s <= N; s++) {
    const r = sim.next().result;
    if (!r.league) continue;
    for (const [id, p] of Object.entries(r.points)) rows.push({ p: p as P, tier: r.tiers.findIndex((t) => t.includes(id)) + 1 });
  }
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const cov = (a: number[], b: number[]) => { const ma = mean(a), mb = mean(b); return mean(a.map((x, i) => (x - ma) * ((b[i] as number) - mb))); };
const tot = rows.map((r) => r.p.total);
const comps: Array<[string, (p: P) => number]> = [["Liga", (p) => p.league], ["Universal Cup", (p) => p.cup], ["Shield", (p) => p.shield], ["Trophy", (p) => p.trophy], ["Stellar Supercup", (p) => p.supercup ?? 0]];
console.log(`Motor v${engine} · ${rows.length} equipos-temporada (temporadas 2 a ${N}, ${seeds.length} universos)`);
console.log("Parte de la variación de los puntos de temporada que explica cada competencia:");
for (const [n, f] of comps) console.log(`  ${n.padEnd(14)} ${((100 * cov(rows.map((r) => f(r.p)), tot)) / cov(tot, tot)).toFixed(1)} %`);
const sd = (a: number[]) => Math.sqrt(cov(a, a));
const n1 = rows.filter((r) => r.tier === 1);
const lg = sd(n1.map((r) => r.p.league)), cups = sd(n1.map((r) => r.p.cup + r.p.shield + r.p.trophy + (r.p.supercup ?? 0)));
console.log(`Nivel 1: la liga separa ${(lg / cups).toFixed(2)} veces más que todas las copas juntas (desviación ${lg.toFixed(1)} contra ${cups.toFixed(1)})`);
console.log("Puntos medios por nivel:", [1, 2, 3, 4].map((t) => mean(rows.filter((r) => r.tier === t).map((r) => r.p.total)).toFixed(1)).join(" · "));
console.log("Máximo visto:", Math.max(...tot), "· supercopa media por equipo:", mean(rows.map((r) => r.p.supercup ?? 0)).toFixed(2));
