// Comprobaciones de lógica sobre muchas temporadas: busca resultados o tablas que no tengan sentido.
// Uso: npx tsx scripts/invariants.ts [versión] [universos] [temporadas]
import { UniverseSim } from "../src/evolution/universe";
import { CURRENT_ENGINE } from "../src/engine/versions";
import type { TieRecord } from "../src/competitions/types";

const engine = Number(process.argv[2] ?? CURRENT_ENGINE), U = Number(process.argv[3] ?? 10), N = Number(process.argv[4] ?? 30);
const errors = new Map<string, { n: number; example: string }>();
const bad = (rule: string, detail: string): void => { const e = errors.get(rule); if (e) e.n++; else errors.set(rule, { n: 1, example: detail }); };
const tieCheck = (t: TieRecord, where: string): void => {
  const sa = t.legs.reduce((x, l) => x + l[0], 0), sb = t.legs.reduce((x, l) => x + l[1], 0);
  if (sa !== t.aggregate[0] || sb !== t.aggregate[1]) bad("cruce: el global no suma los partidos", where);
  if (t.winner === t.loser || ![t.a, t.b].includes(t.winner) || ![t.a, t.b].includes(t.loser)) bad("cruce: ganador/perdedor no son los dos equipos", where);
  if (t.decidedBy === "score" && ((sa > sb ? t.a : t.b) !== t.winner || sa === sb)) bad("cruce: gana quien no tiene más goles sin penales", where);
  if (t.decidedBy === "penalties" && (sa !== sb || !t.shootout || t.shootout[0] === t.shootout[1] || (t.shootout[0] > t.shootout[1] ? t.a : t.b) !== t.winner)) bad("cruce: penales mal decididos", where);
  if (t.a === t.b) bad("cruce: un equipo contra sí mismo", where);
};
for (let u = 0; u < U; u++) {
  const sim = new UniverseSim(`inv${u}`, undefined, engine);
  const seenChamps = new Set<string>();
  for (let s = 1; s <= N; s++) {
    const snap = sim.next(); const r = snap.result; const w = `universo ${u} temporada ${s}`;
    const all = Object.keys(r.points);
    if (new Set(all).size !== 32) bad("hay menos o más de 32 equipos con puntos", w);
    for (const [id, p] of Object.entries(r.points)) {
      const sum = p.league + p.cup + p.shield + p.trophy + (p.supercup ?? 0);
      if (Math.abs(sum - p.total) > 1e-9) bad("puntos: el total no es la suma de las competiciones", `${w} ${id}`);
      if (p.total > 100 || p.total < 0) bad("puntos fuera de 0..100", `${w} ${id} ${p.total}`);
    }
    // Shields
    const champs: string[] = [];
    for (const sh of r.shields) {
      for (const g of sh.groups) {
        const t = g.table;
        if (t.length !== 4) bad("grupo de Shield sin 4 equipos", w);
        for (const row of t) { if (row.pj !== 6 || row.pts !== 3 * row.g + row.e || row.g + row.e + row.p !== row.pj || row.dg !== row.gf - row.gc) bad("grupo de Shield: fila incoherente", `${w} ${row.team}`); }
        for (let i = 1; i < t.length; i++) if (t[i - 1]!.pts < t[i]!.pts) bad("grupo de Shield: tabla mal ordenada", w);
        if (t.reduce((x, y) => x + y.gf, 0) !== t.reduce((x, y) => x + y.gc, 0)) bad("grupo de Shield: goles a favor ≠ en contra", w);
      }
      const win = sh.groups.map((g) => g.table[0]!.team);
      if (![sh.final.a, sh.final.b].every((x) => win.includes(x))) bad("final de Shield no la juegan los ganadores de grupo", w);
      tieCheck(sh.final, `${w} final ${sh.house}`);
      champs.push(sh.champion);
    }
    if (r.shields.length !== 4) bad("no hay 4 Shields", w);
    if (new Set(r.trophy.ties.flatMap((t) => [t.a, t.b])).size !== 4 || !r.trophy.ties.flatMap((t) => [t.a, t.b]).every((x) => champs.includes(x) || r.trophy.ties.some((q) => q.winner === x))) bad("Trophy: no lo juegan los 4 campeones de Shield", w);
    r.trophy.ties.forEach((t) => tieCheck(t, `${w} trophy`));
    if (r.league && r.cup) {
      r.league.tables.forEach((t, i) => {
        if (t.length !== 8) bad("tabla de liga sin 8 equipos", w);
        for (const row of t) if (row.pj !== 14 || row.pts !== 3 * row.g + row.e || row.g + row.e + row.p !== 14 || row.dg !== row.gf - row.gc) bad("liga: fila incoherente", `${w} N${i + 1} ${row.team}`);
        for (let j = 1; j < t.length; j++) if (t[j - 1]!.pts < t[j]!.pts) bad("liga: tabla mal ordenada", `${w} N${i + 1}`);
        if (t.reduce((x, y) => x + y.gf, 0) !== t.reduce((x, y) => x + y.gc, 0)) bad("liga: goles a favor ≠ en contra", w);
        if (new Set(t.map((x) => x.team)).size !== 8) bad("liga: equipo repetido en la tabla", w);
      });
      // ascensos y descensos: 2 suben y 2 bajan de cada nivel contiguo
      const nt = r.nextTiers;
      if (nt.some((t) => t.length !== 8) || new Set(nt.flat()).size !== 32) bad("pirámide siguiente inválida", w);
      for (let t = 0; t < 3; t++) {
        const down = r.league.tables[t]!.slice(6).map((x) => x.team), up = r.league.tables[t + 1]!.slice(0, 2).map((x) => x.team);
        if (!down.every((x) => nt[t + 1]!.includes(x)) || !up.every((x) => nt[t]!.includes(x))) bad("ascensos/descensos: no suben los 2 primeros o no bajan los 2 últimos", `${w} nivel ${t + 1}`);
      }
      // copa
      if (r.cup.ties.length !== 31) bad("la copa no tiene 31 cruces", w);
      r.cup.ties.forEach((t) => tieCheck(t, `${w} copa ${t.stage}`));
      const final = r.cup.ties.find((t) => t.stage === "Final")!;
      if (final.winner !== r.cup.champion) bad("campeón de copa ≠ ganador de la final", w);
      const rounds = ["R32", "R16", "QF", "SF", "Final"];
      let alive = new Set(all);
      for (const rd of rounds) { const ts = r.cup.ties.filter((t) => t.stage === rd); const part = new Set(ts.flatMap((t) => [t.a, t.b])); if (part.size !== alive.size || ![...part].every((x) => alive.has(x))) bad("copa: en una ronda juegan equipos que ya habían caído", `${w} ${rd}`); alive = new Set(ts.map((t) => t.winner)); }
      // Supercopa
      if (r.supercup) {
        const sc = r.supercup, lc = r.league.tables[0]![0]!.team;
        if (sc.leagueChampion !== lc) bad("Supercup: no juega el campeón de liga", w);
        if (sc.opponent !== r.cup.champion && !(lc === r.cup.champion && sc.opponent === r.league.tables[0]![1]!.team)) bad("Supercup: el rival no es el campeón de copa (o el subcampeón de liga si repite)", w);
        if (!sc.tie.neutral || sc.tie.legs.length !== 1) bad("Supercup: no es partido único neutral", w);
        tieCheck(sc.tie, `${w} supercup`);
        if (r.points[sc.champion]?.supercup !== 3) bad("Supercup: el campeón no suma 3 puntos", w);
        if (all.filter((id) => r.points[id]!.supercup).length !== 1) bad("Supercup: suma puntos más de un equipo", w);
      }
      // puntos de liga/copa consistentes con posiciones
      const champ = r.league.tables[0]![0]!.team; seenChamps.add(champ);
      if (r.points[champ]!.league < r.points[r.league.tables[0]![1]!.team]!.league) bad("puntos: el campeón de liga suma menos que el segundo", w);
      for (let t = 0; t < 4; t++) for (let j = 1; j < 8; j++) { const a = r.points[r.league.tables[t]![j - 1]!.team]!.league, b = r.points[r.league.tables[t]![j]!.team]!.league; if (a < b) bad("puntos de liga no decrecen con la posición", w); }
      // un equipo con más de 14+ partidos de liga? / partidos de liga: 4*56
      if (r.league.matches.length !== 224) bad("la liga no tiene 224 partidos", w);
      // calendario: nadie repite rival en jornadas seguidas
      const byTeam = new Map<string, string[]>();
      for (const m of r.league.matches) { const j = Number(m.stage.split("-J")[1]); for (const [x, y] of [[m.home, m.away], [m.away, m.home]] as const) { const l = byTeam.get(x) ?? []; l[j - 1] = y; byTeam.set(x, l); } }
      for (const [x, l] of byTeam) for (let j = 1; j < l.length; j++) if (l[j] === l[j - 1]) bad("calendario: mismo rival en jornadas seguidas", `${w} ${x}`);
    }
    // goles sanos
    const ms = [...(r.league?.matches ?? []), ...r.shields.flatMap((x) => x.matches)];
    for (const m of ms) if (!Number.isInteger(m.goals[0]) || !Number.isInteger(m.goals[1]) || m.goals[0] < 0 || m.goals[1] < 0 || m.goals[0] + m.goals[1] > 14) bad("partido con goles absurdos", `${w} ${m.home}-${m.away} ${m.goals}`);
    // la liga y la pirámide: el campeón no puede ser de un nivel distinto al 1
  }
}
console.log(`Reglas v${engine} · ${U} universos × ${N} temporadas`);
if (errors.size === 0) console.log("Sin incoherencias.");
for (const [rule, e] of errors) console.log(`✗ ${rule}: ${e.n} veces · ej.: ${e.example}`);
