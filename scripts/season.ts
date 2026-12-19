import { createRng, drawInitialSkills, seedFrom, type Skills } from "../src/engine/index";
import { TEAMS, playSeason, type SeasonResult } from "../src/index";

const seed = process.argv[2] ?? "demo";
const houses: Record<string, string[]> = {};
for (const t of TEAMS) (houses[t.house] ??= []).push(t.name);
const ids = Object.values(houses).flat();
const skills = new Map<string, Skills>(ids.map((id) => [id, drawInitialSkills(createRng(seedFrom(seed, "skills", id)))]));
const sk = (id: string) => skills.get(id) as Skills;

const show = (r: SeasonResult) => {
  console.log(`\n=== Temporada ${r.season} · ${r.matchCount} partidos ===`);
  for (const s of r.shields) {
    const fin = s.final;
    const [gc, gf] = fin.winner === fin.a ? fin.aggregate : [fin.aggregate[1], fin.aggregate[0]];
    console.log(`Shield ${s.house}: campeón ${s.champion}, finalista ${s.finalist} (global ${gc}-${gf}${fin.decidedBy === "penalties" ? ", penales" : ""})`);
  }
  console.log(`4 Seasons Trophy: campeón ${r.trophy.champion}, finalista ${r.trophy.finalist}`);
  if (r.cup) console.log(`Universal Cup: campeón ${r.cup.champion}`);
  if (r.league) {
    r.league.tables.forEach((t, i) => {
      console.log(`\nUniversal League · Nivel ${i + 1}`);
      t.forEach((row, p) => console.log(`${p + 1}. ${row.team.padEnd(18)} PJ${row.pj} G${row.g} E${row.e} P${row.p} DG${String(row.dg).padStart(3)} Pts ${String(row.pts).padStart(2)}  → ${r.points[row.team]?.total} pts temporada`));
    });
  } else {
    r.tiers.forEach((t, i) => console.log(`Nivel ${i + 1} inicial: ${t.join(", ")}`));
  }
};

const s1 = playSeason({ seed, season: 1, houses, tiers: null, skills: sk, previousPoints: null, pointsHistory: {} });
show(s1);
const prev = Object.fromEntries(ids.map((id) => [id, s1.points[id]!.total]));
const s2 = playSeason({ seed, season: 2, houses, tiers: s1.nextTiers, skills: sk, previousPoints: prev, pointsHistory: Object.fromEntries(ids.map((id) => [id, [prev[id]!]])) });
show(s2);
const top = Object.entries(s2.points).sort((a, b) => b[1].total - a[1].total).slice(0, 5);
console.log("\nMejores de la temporada 2:", top.map(([id, p]) => `${id} ${p.total}`).join(" · "));
