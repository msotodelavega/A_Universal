// Paridad y dinastías del universo. Uso: npx tsx scripts/parity.ts [versión] [universos] [temporadas]
import { UniverseSim } from "../src/evolution/universe";
import { CURRENT_ENGINE } from "../src/engine/versions";

const engine = Number(process.argv[2] ?? CURRENT_ENGINE);
const U = Number(process.argv[3] ?? 20);
const N = Number(process.argv[4] ?? 40);
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (x: number) => `${(100 * x).toFixed(1)} %`;

const distinct: number[] = [], topShare: number[] = [], top3Share: number[] = [], streaks: number[] = [];
const cupDistinct: number[] = [], cupTop: number[] = [];
const lift: number[] = [], tierSeasonRuns: number[][] = [[], [], [], []];
const n1Turnover: number[] = [], champTier: number[] = [], gap: number[] = [], champPts: number[] = [];
let repeatLeague = 0, repeatLeagueN = 0, firstTimeChamp = 0, champs = 0;
const everChamp = new Set<string>();
const tierOf = (tiers: string[][], id: string) => tiers.findIndex((t) => t.includes(id));

for (let u = 0; u < U; u++) {
  const sim = new UniverseSim(`par${u}`, undefined, engine);
  const titles: Record<string, number> = {}, cups: Record<string, number> = {};
  let prevTiers: string[][] | null = null, last = "", run = 0, best = 0;
  const tierRun: Record<string, { t: number; n: number }> = {};
  const seen = new Set<string>();
  for (let s = 1; s <= N; s++) {
    const r = sim.next().result;
    if (!r.league || !r.cup) { prevTiers = r.nextTiers; continue; }
    const table = r.league.tables[0]!;
    const champ = table[0]!.team;
    titles[champ] = (titles[champ] ?? 0) + 1;
    cups[r.cup.champion] = (cups[r.cup.champion] ?? 0) + 1;
    if (!seen.has(champ)) { firstTimeChamp++; seen.add(champ); }
    champs++;
    if (last) { repeatLeagueN++; if (champ === last) repeatLeague++; }
    run = champ === last ? run + 1 : 1; best = Math.max(best, run); last = champ;
    gap.push(table[0]!.pts - table[1]!.pts);
    champPts.push(r.points[champ]!.total);
    if (prevTiers) {
      const before = new Set(prevTiers[0]); const now = r.tiers[0]!;
      n1Turnover.push(now.filter((id) => !before.has(id)).length);
    }
    prevTiers = r.tiers;
    for (const id of Object.keys(r.points)) {
      const t = tierOf(r.tiers, id);
      const cur = tierRun[id];
      if (cur && cur.t === t) cur.n++; else { if (cur) tierSeasonRuns[cur.t]!.push(cur.n); tierRun[id] = { t, n: 1 }; }
    }
  }
  for (const [id, cur] of Object.entries(tierRun)) { void id; tierSeasonRuns[cur.t]!.push(cur.n); }
  const arr = Object.values(titles).sort((a, b) => b - a), tot = arr.reduce((x, y) => x + y, 0);
  distinct.push(arr.length); topShare.push((arr[0] ?? 0) / tot); top3Share.push(arr.slice(0, 3).reduce((x, y) => x + y, 0) / tot); streaks.push(best);
  const ca = Object.values(cups).sort((a, b) => b - a); cupDistinct.push(ca.length); cupTop.push((ca[0] ?? 0) / ca.reduce((x, y) => x + y, 0));
  for (const id of Object.keys(titles)) everChamp.add(`${u}:${id}`);
  void lift;
}
const seasons = N - 1;
console.log(`Reglas v${engine} · ${U} universos × ${N} temporadas (la liga empieza en la 2: ${seasons} ligas por universo)`);
console.log("\nLIGA · NIVEL 1");
console.log(`  Campeones distintos por universo: ${mean(distinct).toFixed(1)} de 32 (mín ${Math.min(...distinct)}, máx ${Math.max(...distinct)})`);
console.log(`  Títulos del mayor campeón: ${pct(mean(topShare))} · los 3 mayores: ${pct(mean(top3Share))}`);
console.log(`  Racha más larga de títulos seguidos: media ${mean(streaks).toFixed(1)}, máx ${Math.max(...streaks)}`);
console.log(`  Repite campeón de un año a otro: ${pct(repeatLeague / repeatLeagueN)}  (con 8 equipos parejos sería ~12,5 %)`);
console.log(`  Campeón que lo es por primera vez: ${pct(firstTimeChamp / champs)}`);
console.log(`  Puntos del campeón: ${mean(champPts).toFixed(1)} · ventaja sobre el 2.º en la tabla: ${mean(gap).toFixed(1)} pts`);
console.log("\nUNIVERSAL CUP");
console.log(`  Campeones distintos por universo: ${mean(cupDistinct).toFixed(1)} · títulos del mayor: ${pct(mean(cupTop))}`);
console.log("\nMOVILIDAD");
console.log(`  Equipos nuevos en el nivel 1 cada año: ${mean(n1Turnover).toFixed(2)} de 8`);
console.log(`  Permanencia media seguida en un nivel (temporadas): N1 ${mean(tierSeasonRuns[0]!).toFixed(1)} · N2 ${mean(tierSeasonRuns[1]!).toFixed(1)} · N3 ${mean(tierSeasonRuns[2]!).toFixed(1)} · N4 ${mean(tierSeasonRuns[3]!).toFixed(1)}`);
