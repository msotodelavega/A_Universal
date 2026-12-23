import { useSyncExternalStore } from "react";
import { UniverseSim, type UniverseSnapshot } from "../evolution/universe";
import type { MatchRecord, TieRecord } from "../competitions/types";
import { createHost, type SimHost } from "./host";
import { CURRENT_ENGINE, normalizeSchedule, scheduleFromSave, scheduleToSave, versionAt, withChange, type RuleSchedule } from "../engine/versions";
import { loadSave, writeSave, type Save } from "./storage";

/** Un paso de la temporada: una jornada, una ronda o una fase. */
export type CardKind = "league" | "cup" | "shield" | "trophy" | "supercup" | "news";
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

/** Calendario: primero los torneos de las casas (regionales) y el Trophy, después la liga, la copa y la Stellar Supercup. */
type Ev = { k: "L" | "C" | "S" | "SF" | "T" | "LC" | "CC" | "SC" | "TC" | "SP" | "SPC" | "NW" | "X"; i: number };
const CALENDAR: Ev[] = [
  ...[1, 2, 3, 4, 5, 6].map((i) => ({ k: "S", i }) as Ev), { k: "SF", i: 0 }, { k: "SC", i: 0 },
  { k: "T", i: 0 }, { k: "T", i: 1 }, { k: "TC", i: 0 },
  ...Array.from({ length: 14 }, (_, i) => ({ k: "L", i: i + 1 }) as Ev), { k: "LC", i: 0 },
  ...[0, 1, 2, 3, 4].map((i) => ({ k: "C", i }) as Ev), { k: "CC", i: 0 },
  { k: "SP", i: 0 }, { k: "SPC", i: 0 }, { k: "NW", i: 0 }, { k: "X", i: 0 },
];
/** Calendario de la temporada 1: solo Shields y Trophy. */
const CALENDAR_1: Ev[] = CALENDAR.filter((e) => ["S", "SF", "SC", "T", "TC", "NW", "X"].includes(e.k));
/** Calendario sin Stellar Supercup (partidas con el motor v1). */
const CALENDAR_NO_SUPER: Ev[] = CALENDAR.filter((e) => e.k !== "SP" && e.k !== "SPC");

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
    case "NW": return { label: "Noticias de la temporada", group: "Noticias", card: "news" };
    case "SP": return { label: "Stellar Supercup", group: "Stellar Supercup" };
    case "SPC": return { label: "Campeón de la Stellar Supercup", group: "Stellar Supercup", card: "supercup" };
    case "TC": return { label: "Campeón del Trophy", group: "4 Seasons Trophy", card: "trophy" };
    default: return { label: e.i === 0 ? "Semifinales" : "Final", group: "4 Seasons Trophy" };
  }
}

export function buildView(snap: UniverseSnapshot): SeasonView {
  const r = snap.result;
  const hasLeague = r.league !== null;
  const cal = !hasLeague ? CALENDAR_1 : r.supercup ? CALENDAR : CALENDAR_NO_SUPER;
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
  if (r.supercup) stepOf.set(r.supercup.tie, at("SP", 0));
  return { snap, steps, stepOf, hasLeague };
}

export type Speed = "slow" | "normal" | "fast" | "turbo";
export const SPEEDS: Array<[Speed, string]> = [["slow", "Lenta"], ["normal", "Normal"], ["fast", "Rápida"], ["turbo", "Muy rápida"]];
const SPEED_FACTOR: Record<Speed, number> = { slow: 1.7, normal: 1, fast: 0.5, turbo: 0.2 };
const SPEED_KEY = "universal-speed";
function loadSpeed(): Speed {
  try { const v = localStorage.getItem(SPEED_KEY); if (v === "slow" || v === "fast" || v === "turbo") return v; } catch { /* sin almacenamiento */ }
  return "normal";
}

/** Estado de la partida. Todo sale de la semilla, así que guardar la semilla y el avance basta. */
export class Game {
  seasons: SeasonView[] = [];
  done = 0;
  seed = "";
  /** Qué versión de las reglas rige desde cada temporada (ver `engine/versions.ts`). Las ya jugadas no cambian. */
  rules: RuleSchedule = normalizeSchedule(CURRENT_ENGINE);
  /** La partida ya está cargada y se puede usar. */
  ready = false;
  /** Temporadas que se están simulando en segundo plano (en un Web Worker cuando hay). */
  busy: { done: number; total: number } | null = null;
  /** Temporada que se está mirando en Liga, Copas y fichas; null = la actual. */
  viewIndex: number | null = null;
  private host: SimHost = createHost();
  private listeners = new Set<() => void>();
  version = 0;
  /** Reproducción automática: avanza un paso cada cierto tiempo. */
  auto = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  static newSeed(): string {
    return Math.random().toString(36).slice(2, 8);
  }

  /** Carga la partida guardada, o empieza una nueva. */
  async init(): Promise<void> {
    const s = await loadSave();
    if (s) this.boot(s.seed, s.seasons, s.done, scheduleFromSave(s.rules, s.engine)); else this.boot(Game.newSeed(), 1, 0, normalizeSchedule(CURRENT_ENGINE));
  }

  /** Versión de las reglas con que se jugó la temporada actual. */
  get engine(): number { return versionAt(this.rules, this.seasonNumber); }
  /** Versión que regirá la temporada siguiente. */
  get nextEngine(): number { return versionAt(this.rules, this.seasonNumber + 1); }

  /** Cambia las reglas desde la temporada siguiente. Las temporadas ya simuladas no se tocan. */
  changeRules(version: number): void {
    if (this.busy || !this.ready) return;
    this.rules = withChange(this.rules, this.seasonNumber + 1, version);
    this.commit();
  }

  /** Arranca el universo y simula las `count` temporadas que ya llevaba la partida. */
  private boot(seed: string, count: number, done: number, rules: RuleSchedule): void {
    this.setAuto(false);
    this.seed = seed; this.rules = rules; this.seasons = []; this.done = 0; this.viewIndex = null; this.ready = false;
    this.busy = { done: 0, total: count };
    const views: SeasonView[] = [];
    this.host.start(seed, rules, count, (snap) => {
      views.push(buildView(snap));
      this.busy = { done: views.length, total: count };
      this.notify();
    }, () => {
      this.seasons = views;
      this.done = Math.min(Math.max(0, done), this.current.steps.length);
      this.ready = true; this.busy = null;
      this.commit();
    });
    this.notify();
  }

  get current(): SeasonView { return this.seasons[this.seasons.length - 1] as SeasonView; }
  get seasonNumber(): number { return this.seasons.length; }
  get finished(): boolean { return this.done >= this.current.steps.length; }
  get progress(): number { return this.done / this.current.steps.length; }

  /** Temporada que se está mirando. */
  get viewing(): SeasonView { return this.viewIndex === null ? this.current : (this.seasons[this.viewIndex] ?? this.current); }
  setView(i: number | null): void { this.viewIndex = i === null || i >= this.seasons.length - 1 ? null : i; this.notify(); }
  /** Pasos jugados de una temporada: las anteriores están completas. */
  doneIn(view: SeasonView): number { return view === this.current ? this.done : view.steps.length; }
  finishedIn(view: SeasonView): boolean { return this.doneIn(view) >= view.steps.length; }
  /**
   * La temporada ya cuenta para el ranking histórico y las estadísticas: terminó, o ya llegó al paso de Noticias
   * (todas las competiciones están decididas y las noticias anuncian justamente esos cambios).
   */
  closedIn(view: SeasonView): boolean {
    if (view !== this.current || this.finished) return true;
    const nw = view.steps.findIndex((s) => s.card === "news");
    return nw >= 0 && this.done > nw;
  }

  /** Velocidad del modo Automático (se guarda aparte de la partida). */
  speed: Speed = loadSpeed();
  setSpeed(s: Speed): void {
    this.speed = s;
    try { localStorage.setItem(SPEED_KEY, s); } catch { /* sin almacenamiento */ }
    this.notify();
  }

  /** Espera antes del siguiente paso, según la velocidad elegida. */
  private dwell(): number { return Math.round(this.baseDwell() * SPEED_FACTOR[this.speed]); }

  /** Espera base: más larga en las rondas decisivas y al cerrar cada competición. */
  private baseDwell(): number {
    const steps = this.current.steps;
    const cur = steps[this.done - 1];
    const next = steps[this.done];
    if (!cur) return 2600;
    if (cur.card === "news") return 9000;
    if (cur.group === "Stellar Supercup" && !cur.card) return 6000;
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
  nextSeason(): void { if (this.finished) this.more(1); }
  /** Juega varias temporadas completas de una vez, en segundo plano. */
  playSeasons(n: number): void { this.more(n); }
  private more(n: number): void {
    this.setAuto(false);
    if (this.busy || !this.ready || n < 1) return;
    this.done = this.current.steps.length; this.viewIndex = null;
    const views: SeasonView[] = [];
    this.busy = { done: 0, total: n };
    this.notify();
    this.host.more(n, this.rules, (snap) => {
      views.push(buildView(snap));
      this.busy = { done: views.length, total: n };
      this.notify();
    }, () => {
      this.seasons.push(...views); this.done = 0; this.busy = null;
      this.commit();
    });
  }
  restart(seed = Game.newSeed(), version = CURRENT_ENGINE): void { this.boot(seed, 1, 0, normalizeSchedule(version)); }

  /** ¿Este partido o cruce ya se jugó, en la temporada indicada? */
  revealed(view: SeasonView, item: MatchRecord | TieRecord): boolean {
    const isCurrent = view === this.current;
    return !isCurrent || (view.stepOf.get(item) ?? Infinity) < this.done;
  }

  /** Última copia de seguridad exportada de esta partida (se guarda aparte de la partida). */
  get backup(): { seasons: number; date: string } | null {
    try {
      const b = JSON.parse(localStorage.getItem("universal-last-export") ?? "null") as { seed: string; seasons: number; date: string } | null;
      return b && b.seed === this.seed ? { seasons: b.seasons, date: b.date } : null;
    } catch { return null; }
  }
  /** Temporadas jugadas desde la última exportación; null si nunca se exportó. */
  get seasonsSinceBackup(): number | null { const b = this.backup; return b ? Math.max(0, this.seasons.length - b.seasons) : null; }
  private markExported(): void {
    try { localStorage.setItem("universal-last-export", JSON.stringify({ seed: this.seed, seasons: this.seasons.length, date: new Date().toISOString().slice(0, 10) })); } catch { /* sin almacenamiento */ }
    this.notify();
  }
  /** Descarga la partida como archivo y la marca como copiada. */
  saveFile(): void {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([this.export()], { type: "application/json" }));
    a.download = `universal-temporada-${this.seasonNumber}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.markExported();
  }
  /** Copia la partida como texto; rechaza si el navegador no lo permite. */
  async copyText(): Promise<void> {
    if (!navigator.clipboard) throw new Error("sin portapapeles");
    await navigator.clipboard.writeText(this.export());
    this.markExported();
  }

  export(): string { return JSON.stringify({ seed: this.seed, seasons: this.seasons.length, done: this.done, rules: scheduleToSave(this.rules) } satisfies Save); }
  import(text: string): void {
    const s = JSON.parse(text) as Save;
    if (typeof s.seed !== "string" || !(s.seasons >= 1)) throw new Error("Archivo no válido");
    this.boot(s.seed, s.seasons, s.done, scheduleFromSave(s.rules, s.engine));
  }

  subscribe = (fn: () => void): (() => void) => { this.listeners.add(fn); return () => this.listeners.delete(fn); };
  getVersion = (): number => this.version;
  private notify(): void {
    this.version++;
    this.listeners.forEach((f) => f());
  }
  private commit(): void {
    if (this.ready) void writeSave({ seed: this.seed, seasons: this.seasons.length, done: this.done, rules: scheduleToSave(this.rules) });
    this.notify();
  }
}

export const game = new Game();
export function useGame(): Game {
  useSyncExternalStore(game.subscribe, game.getVersion);
  return game;
}
