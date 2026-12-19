import { createRng, DEFAULT_PARAMS, EVEN_SHARES, makeMatchTeam, simulateMatch, TARGETS } from "../src/engine/index";
import type { EngineParams } from "../src/engine/index";

const N = 40000;
function stats(k: number, seed = 12345) {
  const params: EngineParams = { ...DEFAULT_PARAMS, defenseConstant: k };
  const rng = createRng(seed);
  const a = makeMatchTeam("a", EVEN_SHARES, 100);
  const b = makeMatchTeam("b", EVEN_SHARES, 100);
  let goals = 0, draws = 0, zero = 0, seven = 0, margin4 = 0;
  for (let i = 0; i < N; i++) {
    const r = simulateMatch(a, b, rng, { params });
    const t = r.goals[0] + r.goals[1];
    goals += t;
    if (r.goals[0] === r.goals[1]) draws++;
    if (t === 0) zero++;
    if (t >= 7) seven++;
    if (Math.abs(r.goals[0] - r.goals[1]) >= 4) margin4++;
  }
  return { goals: goals / N, draws: draws / N, zero: zero / N, seven: seven / N, margin4: margin4 / N };
}

let lo = 1, hi = 10;
for (let i = 0; i < 25; i++) {
  const mid = (lo + hi) / 2;
  if (stats(mid).goals > TARGETS.goalsPerMatch) lo = mid; else hi = mid;
}
const k = Math.round(((lo + hi) / 2) * 100) / 100;
const s = stats(k);
console.log(`defenseConstant = ${k}`);
console.log(`goles/partido ${s.goals.toFixed(3)} (obj ${TARGETS.goalsPerMatch})`);
console.log(`empates ${(s.draws * 100).toFixed(1)}% (obj ~${TARGETS.drawRate * 100}%)`);
console.log(`0-0 ${(s.zero * 100).toFixed(1)}%  7+ goles ${(s.seven * 100).toFixed(2)}% (máx ${TARGETS.sevenPlusMax * 100}%)  margen>=4 ${(s.margin4 * 100).toFixed(2)}%`);
