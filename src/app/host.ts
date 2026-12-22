import { UniverseSim, type UniverseSnapshot } from "../evolution/universe";
import type { RuleSchedule } from "../engine/versions";

/** Código del Web Worker; lo inserta el empaquetado. Sin él (pruebas, desarrollo) se simula en el hilo principal. */
declare const __WORKER_SRC__: string | undefined;

/** Quien simula el universo: un Web Worker, o el hilo principal por tandas pequeñas si no hay worker. */
export interface SimHost {
  /** Empieza un universo nuevo con esa semilla y simula `count` temporadas. */
  start(seed: string, rules: RuleSchedule, count: number, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void;
  /** Simula `n` temporadas más del universo actual, con el calendario de reglas vigente. */
  more(n: number, rules: RuleSchedule, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void;
}

class InlineHost implements SimHost {
  private sim: UniverseSim | null = null;
  private job = 0;
  private run(n: number, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void {
    const job = ++this.job;
    let i = 0;
    const step = (): void => {
      if (job !== this.job || !this.sim) return;
      const t0 = Date.now();
      while (i < n && Date.now() - t0 < 12) { onSeason(this.sim.next()); i++; }
      if (i < n) setTimeout(step, 0); else onDone();
    };
    setTimeout(step, 0);
  }
  start(seed: string, rules: RuleSchedule, count: number, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void {
    this.sim = new UniverseSim(seed, undefined, rules);
    this.run(count, onSeason, onDone);
  }
  more(n: number, rules: RuleSchedule, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void { this.sim?.setRules(rules); this.run(n, onSeason, onDone); }
}

class WorkerHost implements SimHost {
  private worker: Worker;
  private job = 0;
  private onSeason: (s: UniverseSnapshot) => void = () => {};
  private onDone: () => void = () => {};
  constructor(src: string) {
    this.worker = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    this.worker.onmessage = (e: MessageEvent<{ type: string; job: number; snap?: UniverseSnapshot }>): void => {
      const m = e.data;
      if (m.job !== this.job) return;
      if (m.type === "season" && m.snap) this.onSeason(m.snap);
      else if (m.type === "done") this.onDone();
    };
  }
  private send(type: string, extra: Record<string, unknown>, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void {
    this.onSeason = onSeason; this.onDone = onDone;
    this.worker.postMessage({ type, job: ++this.job, ...extra });
  }
  start(seed: string, rules: RuleSchedule, count: number, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void { this.send("start", { seed, rules, count }, onSeason, onDone); }
  more(n: number, rules: RuleSchedule, onSeason: (s: UniverseSnapshot) => void, onDone: () => void): void { this.send("more", { rules, count: n }, onSeason, onDone); }
}

export function createHost(): SimHost {
  try {
    if (typeof __WORKER_SRC__ === "string" && typeof Worker !== "undefined" && typeof Blob !== "undefined") return new WorkerHost(__WORKER_SRC__);
  } catch { /* sin worker: se simula en el hilo principal */ }
  return new InlineHost();
}
