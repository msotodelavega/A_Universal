import { UniverseSim } from "../evolution/universe";
import type { RuleSchedule } from "../engine/versions";

/** Web Worker: guarda el universo y entrega cada temporada simulada. Se corta si llega una orden nueva. */
interface Msg { type: "start" | "more"; job: number; seed?: string; rules?: RuleSchedule; count: number }
const ctx = self as unknown as { onmessage: ((e: { data: Msg }) => void) | null; postMessage: (m: unknown) => void };

let sim: UniverseSim | null = null;
let latest = 0;

async function run(job: number, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    if (job !== latest || !sim) return;
    ctx.postMessage({ type: "season", job, snap: sim.next() });
    await new Promise<void>((r) => setTimeout(r, 0));
  }
  if (job === latest) ctx.postMessage({ type: "done", job });
}

ctx.onmessage = (e): void => {
  const m = e.data;
  latest = m.job;
  if (m.type === "start") sim = new UniverseSim(m.seed ?? "", undefined, m.rules);
  else if (m.rules) sim?.setRules(m.rules);
  void run(m.job, m.count);
};
