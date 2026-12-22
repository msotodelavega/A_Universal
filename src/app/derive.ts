import { createRng } from "../engine/index";
import { buildTable } from "../competitions/table";
import { historicalRanking } from "../competitions/points";
import type { MatchRecord, TableRow, TieRecord } from "../competitions/types";
import { TEAMS, type TeamSeed } from "../data/teams";
import type { CardKind, Game, SeasonView } from "./game";

export const TEAM_BY_ID = new Map<string, TeamSeed>(TEAMS.map((t) => [t.name, t]));
export const HOUSE_ES: Record<string, string> = { Spring: "Primavera", Summer: "Verano", Autumn: "Otoño", Winter: "Invierno" };
export const houseName = (h: string): string => HOUSE_ES[h] ?? h;
export const HOUSES = ["Spring", "Summer", "Autumn", "Winter"] as const;

export function competitionName(c: string): string {
  if (c === "league") return "Universal League";
  if (c === "cup") return "Universal Cup";
  if (c === "trophy") return "4 Seasons Trophy";
  if (c === "supercup") return "Stellar Supercup";
  if (c.startsWith("shield:")) return `Shield de ${houseName(c.slice(7))}`;
  return c;
}

export function stageName(competition: string, stage: string): string {
  if (competition === "league") { const [n, j] = stage.split("-J"); return `Nivel ${(n ?? "").slice(1)} · Jornada ${j}`; }
  if (competition.startsWith("shield:")) {
    if (stage === "Final") return "Final";
    const [g, j] = stage.split("-J"); return `Grupo ${(g ?? "").slice(1)} · Fecha ${j}`;
  }
  const cup: Record<string, string> = { R32: "Primera ronda", R16: "Octavos de final", QF: "Cuartos de final", SF: "Semifinales", Final: "Final", SF1: "Semifinal 1", SF2: "Semifinal 2" };
  return cup[stage] ?? stage;
}

export function leagueTable(game: Game, view: SeasonView, tier: number): TableRow[] {
  const league = view.snap.result.league;
  if (!league) return [];
  const prefix = `N${tier + 1}-`;
  const shown = league.matches.filter((m) => m.stage.startsWith(prefix) && game.revealed(view, m));
  if (shown.length === league.matches.length / 4) return league.tables[tier] as TableRow[];
  return buildTable(view.snap.result.tiers[tier] ?? [], shown, (id) => view.snap.ranking[id] ?? 0, createRng(1));
}

export function groupTable(game: Game, view: SeasonView, house: string, gi: number): TableRow[] {
  const s = view.snap.result.shields.find((x) => x.house === house);
  if (!s) return [];
  const g = s.groups[gi];
  if (!g) return [];
  const shown = s.matches.filter((m) => m.stage.startsWith(`G${gi + 1}-`) && game.revealed(view, m));
  if (shown.length === s.matches.length / 2) return g.table;
  return buildTable(g.ids, shown, (id) => view.snap.ranking[id] ?? 0, createRng(1));
}

/** Ranking histórico y puntos de la última temporada cerrada. */
export function standings(game: Game): Array<{ id: string; ranking: number; last: number; seasons: number[] }> {
  const closed = game.seasons.filter((v) => v !== game.current || game.finished);
  return TEAMS.map((t) => {
    const pts = closed.map((v) => v.snap.result.points[t.name]?.total ?? 0).reverse();
    return { id: t.name, ranking: historicalRanking(pts), last: pts[0] ?? 0, seasons: pts };
  }).sort((a, b) => b.ranking - a.ranking || b.last - a.last);
}

export function teamMatches(game: Game, view: SeasonView, id: string): Array<MatchRecord | TieRecord> {
  const r = view.snap.result;
  const all: Array<MatchRecord | TieRecord> = [...(r.league?.matches ?? []), ...(r.cup?.ties ?? [])];
  for (const s of r.shields) all.push(...s.matches, s.final);
  all.push(...r.trophy.ties);
  if (r.supercup) all.push(r.supercup.tie);
  return all
    .filter((m) => ("home" in m ? m.home === id || m.away === id : m.a === id || m.b === id) && game.revealed(view, m))
    .sort((x, y) => (view.stepOf.get(x) ?? 0) - (view.stepOf.get(y) ?? 0));
}
export const isTie = (m: MatchRecord | TieRecord): m is TieRecord => "legs" in m;

/* ---------- Casas ---------- */
export const HOUSE_COLOR: Record<string, string> = {
  Spring: "#6BAA4F", Summer: "#E2A91F", Autumn: "#C4622D", Winter: "#4A7FB5",
};
export const houseOf = (id: string): string => TEAM_BY_ID.get(id)?.house ?? "";
export const houseStyle = (id: string): { borderLeft: string; paddingLeft: number } => ({
  borderLeft: `3px solid ${HOUSE_COLOR[houseOf(id)] ?? "#ccc"}`, paddingLeft: 7,
});

/* ---------- Estadísticas acumuladas ---------- */
export type CompKey = "league" | "cup" | "shield" | "trophy" | "supercup";
export interface Record5 { pj: number; g: number; e: number; p: number; gf: number; gc: number }
export interface TeamStats {
  id: string;
  /** Temporadas terminadas. */
  seasons: number;
  pts: number;
  bestPts: number;
  titles: { league: number; tier2: number; tier3: number; tier4: number; cup: number; shield: number; trophy: number; supercup: number };
  finals: { cup: number; shield: number; trophy: number; supercup: number };
  tierSeasons: [number, number, number, number];
  promotions: number;
  relegations: number;
  bestLeague: { tier: number; pos: number } | null;
  rec: Record5;
  /** Récord separado por competición. */
  recBy: Record<CompKey, Record5>;
  pens: { w: number; l: number };
  history: Array<{ season: number; tier: number | null; pos: number | null; points: number; cup: number | null; shield: number; trophy: number; rank: number; next: number | null }>;
  /**
   * Temporada en curso (todavía sin cerrar): solo trae lo de los torneos que ya terminaron; lo demás va en null.
   * Las gráficas lo usan para mostrar el punto de cada torneo en cuanto este termina, sin esperar al cierre de la temporada.
   */
  live: { season: number; tier: number | null; pos: number | null; next: number | null; cup: number | null; shield: number | null; trophy: number | null } | null;
}

const z5 = (): Record5 => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0 });
const blank = (id: string): TeamStats => ({
  id, seasons: 0, pts: 0, bestPts: 0,
  titles: { league: 0, tier2: 0, tier3: 0, tier4: 0, cup: 0, shield: 0, trophy: 0, supercup: 0 },
  finals: { cup: 0, shield: 0, trophy: 0, supercup: 0 }, tierSeasons: [0, 0, 0, 0], promotions: 0, relegations: 0,
  bestLeague: null, rec: { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0 }, recBy: { league: z5(), cup: z5(), shield: z5(), trophy: z5(), supercup: z5() }, pens: { w: 0, l: 0 }, history: [], live: null,
});

export const totalTitles = (s: TeamStats): number => s.titles.league + s.titles.cup + s.titles.shield + s.titles.trophy + s.titles.supercup;

/** Estadísticas de todos los equipos, sumando lo jugado hasta ahora en todas las temporadas. */
const statsCache = new WeakMap<Game, { v: number; out: Map<string, TeamStats> }>();
export function allStats(game: Game): Map<string, TeamStats> {
  const c = statsCache.get(game);
  if (c && c.v === game.version) return c.out;
  const out = computeStats(game);
  statsCache.set(game, { v: game.version, out });
  return out;
}
function computeStats(game: Game): Map<string, TeamStats> {
  const out = new Map<string, TeamStats>(TEAMS.map((t) => [t.name, blank(t.name)]));
  const S = (id: string): TeamStats => out.get(id) as TeamStats;
  const play = (home: string, away: string, gh: number, ga: number, comp: CompKey): void => {
    for (const [id, f, c] of [[home, gh, ga], [away, ga, gh]] as const) {
      for (const r of [S(id).rec, S(id).recBy[comp]]) {
        r.pj++; r.gf += f; r.gc += c;
        if (f > c) r.g++; else if (f < c) r.p++; else r.e++;
      }
    }
  };
  const tie = (t: TieRecord, comp: CompKey): void => {
    t.legs.forEach((l, k) => (k === 0 ? play(t.a, t.b, l[0], l[1], comp) : play(t.b, t.a, l[1], l[0], comp)));
    if (t.decidedBy === "penalties") { S(t.winner).pens.w++; S(t.loser).pens.l++; }
  };
  let prevTier: Record<string, number> | null = null;
  for (const view of game.seasons) {
    const r = view.snap.result;
    const closed = view !== game.current || game.finished;
    const shown = <T extends MatchRecord | TieRecord>(x: T): boolean => game.revealed(view, x);
    for (const m of r.league?.matches ?? []) if (shown(m)) play(m.home, m.away, m.goals[0], m.goals[1], "league");
    for (const t of r.cup?.ties ?? []) if (shown(t)) { tie(t, "cup"); if (t.stage === "Final") { S(t.winner).titles.cup++; S(t.loser).finals.cup++; } }
    for (const s of r.shields) {
      for (const m of s.matches) if (shown(m)) play(m.home, m.away, m.goals[0], m.goals[1], "shield");
      if (shown(s.final)) { tie(s.final, "shield"); S(s.final.winner).titles.shield++; S(s.final.loser).finals.shield++; }
    }
    for (const t of r.trophy.ties) if (shown(t)) { tie(t, "trophy"); if (t.stage === "Final") { S(t.winner).titles.trophy++; S(t.loser).finals.trophy++; } }
    if (r.supercup && shown(r.supercup.tie)) { const f = r.supercup.tie; tie(f, "supercup"); S(f.winner).titles.supercup++; S(f.loser).finals.supercup++; }
    if (!closed) {
      // Temporada a medias: se guarda el resultado de cada torneo que ya terminó (y solo de esos).
      const leagueDone = !!r.league && r.league.matches.every(shown);
      const cupDone = !!r.cup && r.cup.ties.some((x) => x.stage === "Final" && shown(x));
      const trophyDone = r.trophy.ties.some((x) => x.stage === "Final" && shown(x));
      const tierPlayed: Record<string, number> = {};
      r.tiers.forEach((ids, ti) => ids.forEach((id) => { tierPlayed[id] = ti + 1; }));
      for (const t of TEAMS) {
        const tp = r.points[t.name];
        const tier = tierPlayed[t.name] as number;
        const pos = leagueDone && r.league ? (r.league.tables[tier - 1] as TableRow[]).findIndex((row) => row.team === t.name) + 1 : null;
        const sh = r.shields.find((x) => x.house === houseOf(t.name));
        S(t.name).live = {
          season: r.season, tier: leagueDone ? tier : null, pos,
          next: leagueDone ? r.nextTiers.findIndex((ids) => ids.includes(t.name)) + 1 : null,
          cup: cupDone ? (tp?.cup ?? 0) : null,
          shield: sh && shown(sh.final) ? (tp?.shield ?? 0) : null,
          trophy: trophyDone ? (tp?.trophy ?? 0) : null,
        };
      }
      continue;
    }
    const tierNow: Record<string, number> = {};
    r.tiers.forEach((ids, ti) => ids.forEach((id) => { tierNow[id] = ti + 1; }));
    for (const t of TEAMS) {
      const st = S(t.name);
      st.seasons++;
      const pts = r.points[t.name]?.total ?? 0;
      st.pts += pts; st.bestPts = Math.max(st.bestPts, pts);
      let pos: number | null = null;
      if (r.league) {
        const tier = tierNow[t.name] as number;
        pos = (r.league.tables[tier - 1] as TableRow[]).findIndex((row) => row.team === t.name) + 1;
        st.tierSeasons[tier - 1]!++;
        if (pos === 1) { if (tier === 1) st.titles.league++; else if (tier === 2) st.titles.tier2++; else if (tier === 3) st.titles.tier3++; else st.titles.tier4++; }
        if (!st.bestLeague || tier < st.bestLeague.tier || (tier === st.bestLeague.tier && pos < st.bestLeague.pos)) st.bestLeague = { tier, pos };
        const before = prevTier?.[t.name];
        if (before !== undefined) { if (tier < before) st.promotions++; else if (tier > before) st.relegations++; }
      }
      const tp = r.points[t.name];
      st.history.push({ season: r.season, tier: r.league ? (tierNow[t.name] as number) : null, pos, points: pts, cup: r.cup ? (tp?.cup ?? 0) : null, shield: tp?.shield ?? 0, trophy: tp?.trophy ?? 0, rank: 0, next: r.league ? r.nextTiers.findIndex((ids) => ids.includes(t.name)) + 1 : null });
    }
    prevTier = tierNow;
  }
  // Puesto en el ranking histórico (entre los 32) al cierre de cada temporada.
  const n = S(TEAMS[0]!.name).history.length;
  for (let k = 0; k < n; k++) {
    const order = TEAMS.map((t) => {
      const pts = S(t.name).history.slice(0, k + 1).map((h) => h.points).reverse();
      return { id: t.name, ranking: historicalRanking(pts), last: pts[0] ?? 0 };
    }).sort((a, b) => b.ranking - a.ranking || b.last - a.last);
    order.forEach((o, i) => { (S(o.id).history[k] as { rank: number }).rank = i + 1; });
  }
  return out;
}

export function houseTotals(stats: Map<string, TeamStats>, house: string): TeamStats {
  const t = blank(house);
  for (const s of stats.values()) {
    if (houseOf(s.id) !== house) continue;
    t.seasons = Math.max(t.seasons, s.seasons); t.pts += s.pts; t.bestPts = Math.max(t.bestPts, s.bestPts);
    for (const k of Object.keys(t.titles) as Array<keyof TeamStats["titles"]>) t.titles[k] += s.titles[k];
    for (const k of Object.keys(t.finals) as Array<keyof TeamStats["finals"]>) t.finals[k] += s.finals[k];
    for (let i = 0; i < 4; i++) t.tierSeasons[i]! += s.tierSeasons[i]!;
    t.promotions += s.promotions; t.relegations += s.relegations;
    for (const k of Object.keys(t.rec) as Array<keyof Record5>) t.rec[k] += s.rec[k];
    t.pens.w += s.pens.w; t.pens.l += s.pens.l;
  }
  return t;
}

/* ---------- Tarjetas de campeón ---------- */
export interface Rec { pj: number; g: number; e: number; p: number; gf: number; gc: number }
export interface ChampionCard {
  heading: string;
  team: string;
  /** Títulos del equipo en ese torneo, contando el de esta temporada. */
  titles: number;
  /** Finales perdidas (en la liga, segundos puestos) en ese torneo. */
  runnerUps: number;
  /** Temporadas desde su título anterior (1 = consecutivo); null si es el primero. */
  since: number | null;
  streak: number;
  /** Récord del equipo en ese torneo esta temporada y en toda la historia. */
  season: Rec;
  history: Rec;
  row?: TableRow;
  final?: MatchRecord | TieRecord;
}

const zero = (): Rec => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0 });
function addGame(r: Rec, f: number, c: number): void { r.pj++; r.gf += f; r.gc += c; if (f > c) r.g++; else if (f < c) r.p++; else r.e++; }

/** Partidos de 90 minutos de un equipo en un torneo de una temporada. */
function recordIn(res: SeasonView["snap"]["result"], kind: CardKind, house: string, team: string, into: Rec): void {
  const m = (x: MatchRecord): void => { if (x.home === team) addGame(into, x.goals[0], x.goals[1]); else if (x.away === team) addGame(into, x.goals[1], x.goals[0]); };
  const t = (x: TieRecord): void => {
    if (x.a !== team && x.b !== team) return;
    for (const l of x.legs) { if (x.a === team) addGame(into, l[0], l[1]); else addGame(into, l[1], l[0]); }
  };
  if (kind === "league") res.league?.matches.forEach(m);
  else if (kind === "cup") res.cup?.ties.forEach(t);
  else if (kind === "shield") { const s = res.shields.find((y) => y.house === house); s?.matches.forEach(m); if (s) t(s.final); }
  else if (kind === "supercup") { if (res.supercup) t(res.supercup.tie); }
  else res.trophy.ties.forEach(t);
}

/** Tarjetas de los campeones de la temporada actual: detalle de cada campeón en ese torneo. */
export function championCards(game: Game, kind: CardKind): ChampionCard[] {
  const cur = game.current.snap.result;
  const out: ChampionCard[] = [];
  const build = (heading: string, house: string, tier: number): void => {
    const champ = (r: SeasonView["snap"]["result"]): { champion: string; second: string | null } | null => {
      if (kind === "league") { const tb = r.league?.tables[tier]; return tb ? { champion: (tb[0] as TableRow).team, second: (tb[1] as TableRow).team } : null; }
      if (kind === "cup") { const f = r.cup?.ties.find((x) => x.stage === "Final"); return r.cup && f ? { champion: r.cup.champion, second: f.loser } : null; }
      if (kind === "shield") { const s = r.shields.find((y) => y.house === house); return s ? { champion: s.champion, second: s.finalist } : null; }
      if (kind === "supercup") return r.supercup ? { champion: r.supercup.champion, second: r.supercup.finalist } : null;
      return { champion: r.trophy.champion, second: r.trophy.ties.find((x) => x.stage === "Final")?.loser ?? null };
    };
    const now = champ(cur);
    if (!now) return;
    const team = now.champion;
    const won: number[] = []; let runnerUps = 0; const history = zero();
    let streak = 0;
    for (const v of game.seasons) {
      const r = v.snap.result; const c = champ(r);
      if (c?.champion === team) { won.push(r.season); streak++; } else streak = 0;
      if (c?.second === team) runnerUps++;
      if (kind === "league") { if (r.league?.tables[tier]?.some((x) => x.team === team)) recordIn(r, kind, house, team, history); }
      else recordIn(r, kind, house, team, history);
    }
    const season = zero(); recordIn(cur, kind, house, team, season);
    const prev = won.length > 1 ? (won[won.length - 2] as number) : null;
    const extra: Partial<ChampionCard> = {};
    if (kind === "league") extra.row = (cur.league?.tables[tier] as TableRow[]).find((x) => x.team === team);
    else extra.final = kind === "cup" ? cur.cup?.ties.find((x) => x.stage === "Final") : kind === "shield" ? cur.shields.find((y) => y.house === house)?.final : kind === "supercup" ? cur.supercup?.tie : cur.trophy.ties.find((x) => x.stage === "Final");
    out.push({ heading, team, titles: won.length, runnerUps, since: prev === null ? null : cur.season - prev, streak, season, history, ...extra });
  };
  if (kind === "league") for (let t = 0; t < 4; t++) build(`Universal League · Nivel ${t + 1}`, "", t);
  else if (kind === "cup") build("Universal Cup", "", 0);
  else if (kind === "shield") for (const h of ["Spring", "Summer", "Autumn", "Winter"]) build(`Shield de ${houseName(h)}`, h, 0);
  else if (kind === "supercup") build("Stellar Supercup", "", 0);
  else build("4 Seasons Trophy", "", 0);
  return out;
}

/* ---------- Enfrentamientos directos ---------- */
export interface Meeting { season: number; item: MatchRecord | TieRecord; stepIndex: number; games: Array<[number, number]> }
export const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Todos los enfrentamientos jugados entre cada pareja de equipos. Los goles van en el orden alfabético de la pareja. */
const meetCache = new WeakMap<Game, { v: number; out: Map<string, Meeting[]> }>();
export function meetings(game: Game): Map<string, Meeting[]> {
  const c = meetCache.get(game);
  if (c && c.v === game.version) return c.out;
  const out = computeMeetings(game);
  meetCache.set(game, { v: game.version, out });
  return out;
}
function computeMeetings(game: Game): Map<string, Meeting[]> {
  const out = new Map<string, Meeting[]>();
  const add = (view: SeasonView, item: MatchRecord | TieRecord): void => {
    if (!game.revealed(view, item)) return;
    const tie = "legs" in item;
    const a = tie ? item.a : item.home, b = tie ? item.b : item.away;
    const raw: Array<[number, number]> = tie ? item.legs.map((l) => [l[0], l[1]] as [number, number]) : [[item.goals[0], item.goals[1]]];
    // En un partido, goals es [local, visitante]; en un cruce, cada partido va como [goles de a, goles de b].
    const games = a < b ? raw : raw.map(([x, y]) => [y, x] as [number, number]);
    const k = pairKey(a, b);
    const list = out.get(k) ?? [];
    list.push({ season: view.snap.result.season, item, stepIndex: view.stepOf.get(item) ?? 0, games });
    out.set(k, list);
  };
  for (const view of game.seasons) {
    const r = view.snap.result;
    r.league?.matches.forEach((m) => add(view, m));
    r.cup?.ties.forEach((t) => add(view, t));
    for (const s of r.shields) { s.matches.forEach((m) => add(view, m)); add(view, s.final); }
    r.trophy.ties.forEach((t) => add(view, t));
    if (r.supercup) add(view, r.supercup.tie);
  }
  for (const list of out.values()) list.sort((x, y) => x.season - y.season || x.stepIndex - y.stepIndex);
  return out;
}

/* ---------- Marcas del universo ---------- */
export interface GameRow { season: number; item: MatchRecord | TieRecord; home: string; away: string; gh: number; ga: number; seq: number }
export interface Streak { team: string; length: number; from: number; to: number }
export interface Marks {
  biggestWins: GameRow[];
  mostGoals: GameRow[];
  unbeaten: Streak[];
  wins: Streak[];
  losses: Streak[];
  titleStreaks: Array<{ label: string; best: Streak | null }>;
  bestLeague: Array<{ team: string; season: number; pts: number; tier: number }>;
  bestSeasons: Array<{ team: string; season: number; pts: number }>;
}

const marksCache = new WeakMap<Game, { v: number; ns: boolean; out: Marks }>();
export function marks(game: Game, noShield: boolean): Marks {
  const c = marksCache.get(game);
  if (c && c.v === game.version && c.ns === noShield) return c.out;
  const out = computeMarks(game, noShield);
  marksCache.set(game, { v: game.version, ns: noShield, out });
  return out;
}

function computeMarks(game: Game, noShield: boolean): Marks {
  const rows: GameRow[] = [];
  const perTeam = new Map<string, Array<{ seq: number; gf: number; gc: number; season: number }>>();
  const push = (team: string, seq: number, gf: number, gc: number, season: number): void => {
    const l = perTeam.get(team) ?? []; l.push({ seq, gf, gc, season }); perTeam.set(team, l);
  };
  const addGame = (season: number, item: MatchRecord | TieRecord, home: string, away: string, gh: number, ga: number, seq: number): void => {
    rows.push({ season, item, home, away, gh, ga, seq });
    push(home, seq, gh, ga, season); push(away, seq, ga, gh, season);
  };
  for (const view of game.seasons) {
    const r = view.snap.result;
    const seqOf = (item: MatchRecord | TieRecord, leg: number): number => season0(r.season) + (view.stepOf.get(item) ?? 0) * 4 + leg;
    const m = (x: MatchRecord): void => { if (game.revealed(view, x)) addGame(r.season, x, x.home, x.away, x.goals[0], x.goals[1], seqOf(x, 0)); };
    const t = (x: TieRecord): void => {
      if (!game.revealed(view, x)) return;
      x.legs.forEach((l, k) => (k === 0 ? addGame(r.season, x, x.a, x.b, l[0], l[1], seqOf(x, 0)) : addGame(r.season, x, x.b, x.a, l[1], l[0], seqOf(x, 1))));
    };
    r.league?.matches.forEach(m);
    r.cup?.ties.forEach(t);
    if (!noShield) for (const s of r.shields) { s.matches.forEach(m); t(s.final); }
    r.trophy.ties.forEach(t);
    if (r.supercup) t(r.supercup.tie);
  }
  const top = (list: GameRow[], f: (g: GameRow) => number): GameRow[] => [...list].sort((a, b) => f(b) - f(a) || a.season - b.season).slice(0, 5);
  const streaks = (ok: (g: { gf: number; gc: number }) => boolean): Streak[] => {
    const out: Streak[] = [];
    for (const [team, list] of perTeam) {
      list.sort((a, b) => a.seq - b.seq);
      let len = 0, from = 0, best: Streak | null = null;
      for (const g of list) {
        if (ok(g)) { if (len === 0) from = g.season; len++; if (!best || len > best.length) best = { team, length: len, from, to: g.season }; } else len = 0;
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => b.length - a.length || a.from - b.from).slice(0, 5);
  };
  // Títulos seguidos por competición.
  const finishedSeasons = game.seasons.filter((v) => v !== game.current || game.finished);
  const longest = (pick: (r: SeasonView["snap"]["result"]) => string | null | undefined): Streak | null => {
    const st: { cur: Streak | null; best: Streak | null } = { cur: null, best: null };
    for (const v of finishedSeasons) {
      const r = v.snap.result;
      const w = pick(r);
      if (!w) { st.cur = null; continue; }
      const p = st.cur;
      const next: Streak = p && p.team === w ? { team: w, length: p.length + 1, from: p.from, to: r.season } : { team: w, length: 1, from: r.season, to: r.season };
      st.cur = next;
      if (!st.best || next.length > st.best.length) st.best = next;
    }
    return st.best;
  };
  const titleStreaks: Marks["titleStreaks"] = [
    { label: "Liga · nivel 1", best: longest((r) => (r.league ? (r.league.tables[0] as TableRow[])[0]?.team : null)) },
    { label: "Universal Cup", best: longest((r) => r.cup?.champion) },
    { label: "4 Seasons Trophy", best: longest((r) => r.trophy.champion) },
    { label: "Stellar Supercup", best: longest((r) => r.supercup?.champion) },
  ];
  if (!noShield) for (const h of ["Spring", "Summer", "Autumn", "Winter"]) titleStreaks.push({ label: `Shield de ${houseName(h)}`, best: longest((r) => r.shields.find((s) => s.house === h)?.champion) });
  const bestLeague: Marks["bestLeague"] = [];
  const bestSeasons: Marks["bestSeasons"] = [];
  for (const v of finishedSeasons) {
    const r = v.snap.result;
    (r.league?.tables[0] as TableRow[] | undefined)?.forEach((row) => bestLeague.push({ team: row.team, season: r.season, pts: row.pts, tier: 1 }));
    for (const [team, p] of Object.entries(r.points)) bestSeasons.push({ team, season: r.season, pts: p.total });
  }
  return {
    biggestWins: top(rows, (g) => Math.abs(g.gh - g.ga) * 100 + Math.max(g.gh, g.ga)),
    mostGoals: top(rows, (g) => g.gh + g.ga),
    unbeaten: streaks((g) => g.gf >= g.gc),
    wins: streaks((g) => g.gf > g.gc),
    losses: streaks((g) => g.gf < g.gc),
    titleStreaks,
    bestLeague: bestLeague.sort((a, b) => b.pts - a.pts || a.season - b.season).slice(0, 5),
    bestSeasons: bestSeasons.sort((a, b) => b.pts - a.pts || a.season - b.season).slice(0, 5),
  };
}
const season0 = (season: number): number => season * 100000;
