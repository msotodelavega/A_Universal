import { useSyncExternalStore } from "react";
import { UniverseSim, type UniverseSnapshot } from "../evolution/universe";
import type { MatchRecord, TieRecord } from "../competitions/types";

/** Un paso de la temporada: una jornada, una ronda o una fase. */
export interface Step {
  label: string;
  group: string;
}

export interface SeasonView {
  snap: UniverseSnapshot;
  steps: Step[];
  /** Paso en el que se juega cada partido o cruce. */
  stepOf: Map<MatchRecord | TieRecord, number>;
  hasLeague: boolean;
}

const CUP_LABEL: Record<string, string> = {
  R32: "Primera ronda", R16: "Octavos de final", QF: "Cuartos de final", SF: "Semifinales", Final: "Final",
};
const CUP_ORDER = ["R32", "R16", "QF", "SF", "Final"];

function buildView(snap: UniverseSnapshot): SeasonView {
  const r = snap.result;
  const hasLeague = r.league !== null;
  const steps: Step[] = [];
  if (hasLeague) {
    for (let j = 1; j <= 14; j++) steps.push({ label: `Jornada ${j}`, group: "Universal League" });
    for (const c of CUP_ORDER) steps.push({ label: CUP_LABEL[c] as string, group: "Universal Cup" });
  }
  const shieldBase = steps.length;
  for (let j = 1; j <= 6; j++) steps.push({ label: `Fecha ${j} de grupos`, group: "Shields" });
  steps.push({ label: "Finales de casa", group: "Shields" });
  steps.push({ label: "Semifinales", group: "4 Seasons Trophy" });
  steps.push({ label: "Final", group: "4 Seasons Trophy" });

  const stepOf = new Map<MatchRecord | TieRecord, number>();
  const num = (s: string) => Number(s.split("-J")[1]);
  for (const m of r.league?.matches ?? []) stepOf.set(m, num(m.stage) - 1);
  for (const t of r.cup?.ties ?? []) stepOf.set(t, 14 + CUP_ORDER.indexOf(t.stage));
  for (const s of r.shields) {
    for (const m of s.matches) stepOf.set(m, shieldBase + num(m.stage) - 1);
    stepOf.set(s.final, shieldBase + 6);
  }
  for (const t of r.trophy.ties) stepOf.set(t, shieldBase + (t.stage === "Final" ? 8 : 7));
  return { snap, steps, stepOf, hasLeague };
}

interface Save { seed: string; seasons: number; done: number }
const KEY = "universal-save-v1";

/** Estado de la partida. Todo sale de la semilla, así que guardar la semilla y el avance basta. */
export class Game {
  seasons: SeasonView[] = [];
  done = 0;
  private sim: UniverseSim;
  private listeners = new Set<() => void>();
  version = 0;

  constructor(readonly seed: string, seasonsPlayed = 1, done = 0) {
    this.sim = new UniverseSim(seed);
    for (let i = 0; i < seasonsPlayed; i++) this.seasons.push(buildView(this.sim.next()));
    this.done = Math.min(done, this.current.steps.length);
  }

  static newSeed(): string {
    return Math.random().toString(36).slice(2, 8);
  }

  static load(): Game {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw) as Save;
        return new Game(s.seed, s.seasons, s.done);
      }
    } catch { /* partida corrupta: se empieza otra */ }
    return new Game(Game.newSeed());
  }

  get current(): SeasonView { return this.seasons[this.seasons.length - 1] as SeasonView; }
  get seasonNumber(): number { return this.seasons.length; }
  get finished(): boolean { return this.done >= this.current.steps.length; }
  get progress(): number { return this.done / this.current.steps.length; }

  /** Avanza `n` pasos de la temporada. */
  advance(n = 1): void { this.done = Math.min(this.current.steps.length, this.done + n); this.commit(); }
  finishSeason(): void { this.advance(this.current.steps.length); }
  nextSeason(): void {
    if (!this.finished) return;
    this.seasons.push(buildView(this.sim.next()));
    this.done = 0;
    this.commit();
  }
  /** Juega varias temporadas completas de una vez. */
  playSeasons(n: number): void {
    for (let i = 0; i < n; i++) {
      this.finishSeason();
      this.nextSeason();
    }
    this.commit();
  }
  restart(seed = Game.newSeed()): void {
    const g = new Game(seed);
    this.seasons = g.seasons; this.sim = g.sim; this.done = 0; (this as { seed: string }).seed = seed;
    this.commit();
  }

  /** ¿Este partido o cruce ya se jugó, en la temporada indicada? */
  revealed(view: SeasonView, item: MatchRecord | TieRecord): boolean {
    const isCurrent = view === this.current;
    return !isCurrent || (view.stepOf.get(item) ?? Infinity) < this.done;
  }

  export(): string { return JSON.stringify({ seed: this.seed, seasons: this.seasons.length, done: this.done } satisfies Save); }
  import(text: string): void {
    const s = JSON.parse(text) as Save;
    if (typeof s.seed !== "string" || !(s.seasons >= 1)) throw new Error("Archivo no válido");
    const g = new Game(s.seed, s.seasons, s.done);
    this.seasons = g.seasons; this.sim = g.sim; this.done = g.done; (this as { seed: string }).seed = s.seed;
    this.commit();
  }

  subscribe = (fn: () => void): (() => void) => { this.listeners.add(fn); return () => this.listeners.delete(fn); };
  getVersion = (): number => this.version;
  private commit(): void {
    this.version++;
    try { localStorage.setItem(KEY, this.export()); } catch { /* sin almacenamiento */ }
    this.listeners.forEach((f) => f());
  }
}

export const game = Game.load();
export function useGame(): Game {
  useSyncExternalStore(game.subscribe, game.getVersion);
  return game;
}
