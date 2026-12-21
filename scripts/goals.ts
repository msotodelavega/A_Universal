import { UniverseSim } from "../src/evolution/universe";
import { DEFAULT_PARAMS } from "../src/engine/params";
if (process.argv[2]) DEFAULT_PARAMS.defenseConstant = Number(process.argv[2]);
if (process.argv[4]) DEFAULT_PARAMS.openEase = Number(process.argv[4]);
if (process.argv[3]) DEFAULT_PARAMS.leadEase = Number(process.argv[3]);
console.log("defenseConstant", DEFAULT_PARAMS.defenseConstant, "leadEase", DEFAULT_PARAMS.leadEase, "openEase", DEFAULT_PARAMS.openEase);

const seeds = ["a1", "b2", "c3", "d4"];
const N = 40;
type Row = { gh: number; ga: number; kind: string; season: number };
const rows: Row[] = [];
for (const seed of seeds) {
  const sim = new UniverseSim(seed);
  for (let i = 0; i < N; i++) {
    const r = sim.next().result;
    const add = (gh: number, ga: number, kind: string) => rows.push({ gh, ga, kind, season: r.season });
    r.league?.matches.forEach((m) => add(m.goals[0], m.goals[1], "liga"));
    r.cup?.ties.forEach((t) => t.legs.forEach((l) => add(l[0], l[1], "copa")));
    r.shields.forEach((s) => { s.matches.forEach((m) => add(m.goals[0], m.goals[1], "shield")); s.final.legs.forEach((l) => add(l[0], l[1], "shield")); });
    r.trophy.ties.forEach((t) => t.legs.forEach((l) => add(l[0], l[1], "trophy")));
  }
}
const pct = (n: number, d: number) => ((100 * n) / d).toFixed(2) + "%";
function report(name: string, rs: Row[]) {
  const n = rs.length, tot = rs.reduce((a, r) => a + r.gh + r.ga, 0);
  const c = (f: (r: Row) => boolean) => rs.filter(f).length;
  console.log(`${name.padEnd(8)} n=${String(n).padStart(6)} goles/partido ${(tot / n).toFixed(2)} · empates ${pct(c((r) => r.gh === r.ga), n)} · 5+ goles ${pct(c((r) => r.gh + r.ga >= 5), n)} · 7+ ${pct(c((r) => r.gh + r.ga >= 7), n)} · 9+ ${pct(c((r) => r.gh + r.ga >= 9), n)} · dif≥3 ${pct(c((r) => Math.abs(r.gh - r.ga) >= 3), n)} · dif≥4 ${pct(c((r) => Math.abs(r.gh - r.ga) >= 4), n)} · dif≥5 ${pct(c((r) => Math.abs(r.gh - r.ga) >= 5), n)} · máx ${Math.max(...rs.map((r) => r.gh + r.ga))} · mayor dif ${Math.max(...rs.map((r) => Math.abs(r.gh - r.ga)))}`);
}
report("TODOS", rows);
for (const k of ["liga", "copa", "shield", "trophy"]) report(k, rows.filter((r) => r.kind === k));
const early = rows.filter((r) => r.season <= 10), late = rows.filter((r) => r.season > 30);
report("t1-10", early); report("t31-40", late);
const hist = new Map<number, number>();
for (const r of rows) hist.set(r.gh + r.ga, (hist.get(r.gh + r.ga) ?? 0) + 1);
console.log("\nTotal goles → % de partidos");
for (let g = 0; g <= 12; g++) console.log(String(g).padStart(2), pct(hist.get(g) ?? 0, rows.length));
