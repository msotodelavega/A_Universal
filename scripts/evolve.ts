import { SKILL_KEYS } from "../src/engine/index";
import { DEFAULT_DEVELOPMENT, UNIVERSE_TEAMS, simulateUniverse } from "../src/index";

const RUNS = Number(process.argv[2] ?? 30);
const SEASONS = Number(process.argv[3] ?? 100);
const dev = { ...DEFAULT_DEVELOPMENT, pull: Number(process.argv[4] ?? DEFAULT_DEVELOPMENT.pull), sigma: Number(process.argv[5] ?? DEFAULT_DEVELOPMENT.sigma) };
const ids = UNIVERSE_TEAMS.map((t) => t.id);
const phase = new Map(UNIVERSE_TEAMS.map((t) => [t.id, t.phase]));
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a: number[]) => { const m = avg(a); return Math.sqrt(avg(a.map((x) => (x - m) ** 2))); };

const titlesByPhase = new Array(16).fill(0);
const cupByPhase = new Array(16).fill(0);
const l1ByPhase = new Array(16).fill(0); // temporadas en nivel 1
let leagueSeasons = 0, repeat = 0, matches = 0, goals = 0, draws = 0, seven = 0, margin4 = 0;
const distinctChamps: number[] = [], tier1Teams: number[] = [];
const corrNext: number[] = [], corrPower: number[] = [];
const skillSd: Record<number, number[]> = { 1: [], 50: [], [SEASONS]: [] };
const atBound: Record<number, number[]> = { 1: [], 50: [], [SEASONS]: [] };
const topShare: number[] = [];

function corr(a: number[], b: number[]) { const ma = avg(a), mb = avg(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i]! - ma) * (b[i]! - mb); x += (a[i]! - ma) ** 2; y += (b[i]! - mb) ** 2; } return s / Math.sqrt(x * y); }

for (let r = 0; r < RUNS; r++) {
  let prev: Record<string, number> | null = null, lastChamp = "";
  const champs = new Set<string>(), tier1 = new Set<string>();
  simulateUniverse(`calib-${r}`, SEASONS, ({ result, base, power }) => {
    const s = result.season;
    if (skillSd[s]) {
      skillSd[s]!.push(avg(SKILL_KEYS.map((k) => sd(ids.map((id) => base[id]![k])))));
      atBound[s]!.push(ids.flatMap((id) => SKILL_KEYS.map((k) => base[id]![k])).filter((x) => x <= 10.5 || x >= 59.5).length / (32 * 5));
    }
    const pts = Object.fromEntries(ids.map((id) => [id, result.points[id]!.total]));
    if (prev) { corrNext.push(corr(ids.map((i) => prev![i]!), ids.map((i) => pts[i]!))); }
    corrPower.push(corr(ids.map((i) => power[i]!), ids.map((i) => pts[i]!)));
    prev = pts;
    if (result.league) {
      leagueSeasons++;
      const champ = result.league.tables[0]![0]!.team;
      titlesByPhase[phase.get(champ)!]++;
      if (champ === lastChamp) repeat++;
      lastChamp = champ; champs.add(champ);
      cupByPhase[phase.get(result.cup!.champion)!]++;
      for (const t of result.tiers[0]!) { tier1.add(t); l1ByPhase[phase.get(t)!]++; }
      topShare.push(Math.max(...Object.values(pts)));
      for (const m of result.league.matches) { const t = m.goals[0] + m.goals[1]; matches++; goals += t; if (m.goals[0] === m.goals[1]) draws++; if (t >= 7) seven++; if (Math.abs(m.goals[0] - m.goals[1]) >= 4) margin4++; }
    }
  }, dev);
  distinctChamps.push(champs.size); tier1Teams.push(tier1.size);
}
const pct = (x: number) => (x * 100).toFixed(1) + "%";
const T = titlesByPhase.reduce((a, b) => a + b, 0), C = cupByPhase.reduce((a, b) => a + b, 0);
console.log(`${RUNS} universos × ${SEASONS} temporadas (${leagueSeasons} temporadas de liga)\n`);
console.log("Partidos de liga: goles", (goals / matches).toFixed(2), "| empates", pct(draws / matches), "| 7+ goles", pct(seven / matches), "| margen≥4", pct(margin4 / matches));
console.log("\nTítulos de liga (nivel 1) por fase de Inversión; reparto ideal", pct(1 / 16));
console.log(titlesByPhase.map((x, i) => `${i}:${pct(x / T)}`).join("  "));
console.log("máx/mín:", (Math.max(...titlesByPhase) / Math.min(...titlesByPhase)).toFixed(2), "| desv. típica del reparto", pct(sd(titlesByPhase.map((x) => x / T))));
console.log("Copas por fase:", cupByPhase.map((x, i) => `${i}:${pct(x / C)}`).join("  "));
console.log("\nRotación: campeones distintos de liga por cada", SEASONS - 1, "temporadas:", avg(distinctChamps).toFixed(1), "| equipos distintos que pasan por el nivel 1:", avg(tier1Teams).toFixed(1), "de 32");
console.log("Campeón de liga repite al año siguiente:", pct(repeat / leagueSeasons), "| puntos del mejor equipo de la temporada:", avg(topShare).toFixed(1));
console.log("\nCorrelación de puntos entre temporadas seguidas:", avg(corrNext).toFixed(2), "| con la Potencia de la temporada:", avg(corrPower).toFixed(2));
for (const s of [1, 50, SEASONS]) console.log(`Habilidades base, temporada ${s}: dispersión ${avg(skillSd[s]!).toFixed(2)} | en el límite ${pct(avg(atBound[s]!))}`);
