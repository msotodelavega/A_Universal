import { createRng, EVEN_SHARES, makeMatchTeam, simulateMatch } from "../src/engine/index";
const a = makeMatchTeam("a", EVEN_SHARES, 100), b = makeMatchTeam("b", EVEN_SHARES, 100);
const rng = createRng(1), n = 200000, t = performance.now();
for (let i = 0; i < n; i++) simulateMatch(a, b, rng);
const us = ((performance.now() - t) * 1000) / n;
console.log(`${us.toFixed(1)} µs/partido; temporada de 344 partidos ≈ ${((us * 344) / 1000).toFixed(1)} ms`);
