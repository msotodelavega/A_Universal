// Muestra los titulares que salen en un universo. Uso: npx tsx scripts/news-sample.ts [semilla] [temporadas]
import { UniverseSim } from "../src/evolution/universe";
import { buildView } from "../src/app/game";
import { newsOf } from "../src/app/news";

const seed = process.argv[2] ?? "demo";
const n = Number(process.argv[3] ?? 12);
const sim = new UniverseSim(seed);
const views = Array.from({ length: n }, () => buildView(sim.next()));
const counts: Record<string, number> = {};
views.forEach((_, i) => {
  const items = newsOf(views, i);
  console.log(`\nTemporada ${i + 1} (${items.length} titulares)`);
  items.slice(0, 8).forEach((x) => console.log(`  [${x.weight}] ${x.kind}: ${x.text}`));
  for (const x of items) counts[x.kind] = (counts[x.kind] ?? 0) + 1;
});
console.log("\nTotales por tipo:", counts);
