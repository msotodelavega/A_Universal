import { useSyncExternalStore } from "react";
import { UniverseSim, type UniverseSnapshot } from "../evolution/universe";
import type { MatchRecord, TieRecord } from "../competitions/types";

/** Un paso de la temporada: una jornada, una ronda o una fase. */
export type CardKind = "league" | "cup" | "shield" | "trophy";
export interface Step {
  label: string;
  group: string;
  /** Paso de tarjetas de campeón de esa competición. */
  card?: CardKind;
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

/** Calendario: primero la liga, después la copa, luego las casas y el Trophy. */
type Ev = { k: "L" | "C" | "S" | "SF" | "T" | "LC" | "CC" | "SC" | "TC" | "X"; i: number };
const CALENDAR: Ev[] = [
  ...Array.from({ length: 14 }, (_, i) => ({ k: "L", i: i + 1 }) as Ev), { k: "LC", i: 0 },
  ...[0, 1, 2, 3, 4].map((i) => ({ k: "C", i }) as Ev), { k: "CC", i: 0 },
  ...[1, 2, 3, 4, 5, 6].map((i) => ({ k: "S", i }) as Ev), { k: "SF", i: 0 }, { k: "SC", i: 0 },
  { k: "T", i: 0 }, { k: "T", i: 1 }, { k: "TC", i: 0 }, { k: "X", i: 0 },
];
/** Calendario de la temporada 1: solo Shields y Trophy. */
const CALENDAR_1: Ev[] = CALENDAR.filter((e) => ["S", "SF", "SC", "T", "TC", "X"].includes(e.k));

function evLabel(e: Ev): Step {
  switch (e.k) {
    case "L": return { label: `Jornada ${e.i}`, group: "Universal League" };
    case "C": return { label: CUP_LABEL[CUP_ORDER[e.i] as string] as string, group: "Universal Cup" };
    case "S": return { label: `Fecha ${e.i} de grupos`, group: "Shields" };
    case "SF": return { label: "Finales de casa", group: "Shields" };
    case "X": return { label: "Resumen de la temporada", group: "4 Seasons Trophy" };
    case "LC": return { label: "Campeones de la liga", group: "Universal League", card: "league" };
    case "CC": return { label: "Campeón de la copa", group: "Universal Cup", card: "cup" };
    case "SC": return { label: "Campeones de las casas", group: "Shields", card: "shield" };
    case "TC": return { label: "Campeón del Trophy", group: "4 Seasons Trophy", card: "trophy" };
    default: return { label: e.i === 0 ? "Semifinales" : "Final", group: "4 Seasons Trophy" };
  }
}

function buildView(snap: UniverseSnapshot): SeasonView {
  const r = snap.result;
  const hasLeague = r.league !== null;
  const cal = hasLeague ? CALENDAR : CALENDAR_1;
  const steps: Step[] = cal.map(evLabel);
  const at = (k: Ev["k"], i: number): number => cal.findIndex((e) => e.k === k && e.i === i);
  const stepOf = new Map<MatchRecord | TieRecord, number>();
  const num = (s: string) => Number(s.split("-J")[1]);
  for (const m of r.league?.matches ?? []) stepOf.set(m, at("L", num(m.stage)));
  for (const t of r.cup?.ties ?? []) stepOf.set(t, at("C", CUP_ORDER.indexOf(t.stage)));
  for (const s of r.shields) {
    for (const m of s.matches) stepOf.set(m, at("S", num(m.stage)));
    stepOf.set(s.final, at("SF", 0));
  }
  for (const t of r.trophy.ties) stepOf.set(t, at("T", t.stage === "Final" ? 1 : 0));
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
  /** Reproducción automática: avanza un paso cada cierto tiempo. */
  auto = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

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

  /** Espera antes del siguiente paso: más larga en las rondas decisivas y al cerrar cada competición. */
  private dwell(): number {
    const steps = this.current.steps;
    const cur = steps[this.done - 1];
    const next = steps[this.done];
    if (!cur) return 2600;
    if (cur.card) return 6000;
    if (cur.label === "Jornada 14" || cur.label === "Finales de casa") return 6000;
    if (cur.group === "Universal Cup") return cur.label === "Final" ? 6000 : ["Cuartos de final", "Semifinales"].includes(cur.label) ? 4000 : 2600;
    if (cur.group === "4 Seasons Trophy") return cur.label === "Final" ? 6000 : 4500;
    return 2600;
  }
  setAuto(on: boolean): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    this.auto = on && !this.finished;
    if (this.auto) {
      const tick = (): void => {
        if (this.finished) { this.setAuto(false); return; }
        this.advance();
        if (this.finished) { this.setAuto(false); return; }
        this.timer = setTimeout(tick, this.dwell());
      };
      this.timer = setTimeout(tick, this.done === 0 ? 1200 : this.dwell());
    }
    this.commit();
  }
  /** Avanza `n` pasos de la temporada. */
  advance(n = 1): void { this.done = Math.min(this.current.steps.length, this.done + n); this.commit(); }
  /** Retrocede un paso de la temporada actual. */
  back(): void { this.setAuto(false); this.done = Math.max(0, this.done - 1); this.commit(); }
  finishSeason(): void { this.setAuto(false); this.advance(this.current.steps.length); }
  nextSeason(): void {
    this.setAuto(false);
    if (!this.finished) return;
    this.seasons.push(buildView(this.sim.next()));
    this.done = 0;
    this.commit();
  }
  /** Juega varias temporadas completas de una vez. */
  playSeasons(n: number): void {
    this.setAuto(false);
    for (let i = 0; i < n; i++) {
      this.finishSeason();
      this.nextSeason();
    }
    this.commit();
  }
  restart(seed = Game.newSeed()): void {
    this.setAuto(false);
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
    this.setAuto(false);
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
