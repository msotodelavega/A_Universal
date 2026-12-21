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
export interface Record5 { pj: number; g: number; e: number; p: number; gf: number; gc: number }
export interface TeamStats {
  id: string;
  /** Temporadas terminadas. */
  seasons: number;
  pts: number;
  bestPts: number;
  titles: { league: number; tier2: number; tier3: number; tier4: number; cup: number; shield: number; trophy: number };
  finals: { cup: number; shield: number; trophy: number };
  tierSeasons: [number, number, number, number];
  promotions: number;
  relegations: number;
  bestLeague: { tier: number; pos: number } | null;
  rec: Record5;
  pens: { w: number; l: number };
  history: Array<{ season: number; tier: number | null; pos: number | null; points: number; cup: number | null; shield: number; trophy: number; rank: number }>;
}

const blank = (id: string): TeamStats => ({
  id, seasons: 0, pts: 0, bestPts: 0,
  titles: { league: 0, tier2: 0, tier3: 0, tier4: 0, cup: 0, shield: 0, trophy: 0 },
  finals: { cup: 0, shield: 0, trophy: 0 }, tierSeasons: [0, 0, 0, 0], promotions: 0, relegations: 0,
  bestLeague: null, rec: { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0 }, pens: { w: 0, l: 0 }, history: [],
});

export const totalTitles = (s: TeamStats): number => s.titles.league + s.titles.cup + s.titles.shield + s.titles.trophy;

/** Estadísticas de todos los equipos, sumando lo jugado hasta ahora en todas las temporadas. */
export function allStats(game: Game): Map<string, TeamStats> {
  const out = new Map<string, TeamStats>(TEAMS.map((t) => [t.name, blank(t.name)]));
  const S = (id: string): TeamStats => out.get(id) as TeamStats;
  const play = (home: string, away: string, gh: number, ga: number): void => {
    for (const [id, f, c] of [[home, gh, ga], [away, ga, gh]] as const) {
      const r = S(id).rec; r.pj++; r.gf += f; r.gc += c;
      if (f > c) r.g++; else if (f < c) r.p++; else r.e++;
    }
  };
  const tie = (t: TieRecord): void => {
    t.legs.forEach((l, k) => (k === 0 ? play(t.a, t.b, l[0], l[1]) : play(t.b, t.a, l[1], l[0])));
    if (t.decidedBy === "penalties") { S(t.winner).pens.w++; S(t.loser).pens.l++; }
  };
  let prevTier: Record<string, number> | null = null;
  for (const view of game.seasons) {
    const r = view.snap.result;
    const closed = view !== game.current || game.finished;
    const shown = <T extends MatchRecord | TieRecord>(x: T): boolean => game.revealed(view, x);
    for (const m of r.league?.matches ?? []) if (shown(m)) play(m.home, m.away, m.goals[0], m.goals[1]);
    for (const t of r.cup?.ties ?? []) if (shown(t)) { tie(t); if (t.stage === "Final") { S(t.winner).titles.cup++; S(t.loser).finals.cup++; } }
    for (const s of r.shields) {
      for (const m of s.matches) if (shown(m)) play(m.home, m.away, m.goals[0], m.goals[1]);
      if (shown(s.final)) { tie(s.final); S(s.final.winner).titles.shield++; S(s.final.loser).finals.shield++; }
    }
    for (const t of r.trophy.ties) if (shown(t)) { tie(t); if (t.stage === "Final") { S(t.winner).titles.trophy++; S(t.loser).finals.trophy++; } }
    if (!closed) continue;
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
      st.history.push({ season: r.season, tier: r.league ? (tierNow[t.name] as number) : null, pos, points: pts, cup: r.cup ? (tp?.cup ?? 0) : null, shield: tp?.shield ?? 0, trophy: tp?.trophy ?? 0, rank: 0 });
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
export interface ChampionCard {
  heading: string;
  team: string;
  /** Títulos de ese torneo, contando el de esta temporada. */
  titles: number;
  /** Temporadas desde el título anterior (1 = consecutivo); null si es el primero. */
  since: number | null;
  streak: number;
  previous: string | null;
  best: { team: string; titles: number };
  row?: TableRow;
  final?: MatchRecord | TieRecord;
  runnerUp?: string;
}

function winners(game: Game, pick: (r: SeasonView["snap"]["result"]) => string | null): Array<{ season: number; team: string }> {
  const out: Array<{ season: number; team: string }> = [];
  for (const v of game.seasons) { const t = pick(v.snap.result); if (t) out.push({ season: v.snap.result.season, team: t }); }
  return out;
}

function cardFrom(heading: string, list: Array<{ season: number; team: string }>, extra: Partial<ChampionCard>): ChampionCard | null {
  const cur = list[list.length - 1];
  if (!cur) return null;
  const mine = list.filter((w) => w.team === cur.team);
  const prevTitle = mine.length > 1 ? (mine[mine.length - 2] as { season: number }).season : null;
  let streak = 0;
  for (let i = list.length - 1; i >= 0 && (list[i] as { team: string }).team === cur.team; i--) streak++;
  const counts = new Map<string, number>();
  for (const w of list) counts.set(w.team, (counts.get(w.team) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] as [string, number];
  return {
    heading, team: cur.team, titles: mine.length, since: prevTitle === null ? null : cur.season - prevTitle, streak,
    previous: list.length > 1 ? (list[list.length - 2] as { team: string }).team : null,
    best: { team: best[0], titles: best[1] }, ...extra,
  };
}

/** Tarjetas de los campeones de la temporada actual para una competición. */
export function championCards(game: Game, kind: CardKind): ChampionCard[] {
  const r = game.current.snap.result;
  const out: Array<ChampionCard | null> = [];
  if (kind === "league" && r.league) {
    for (let t = 0; t < 4; t++) {
      const rows = r.league.tables[t] as TableRow[];
      out.push(cardFrom(`Universal League · Nivel ${t + 1}`, winners(game, (x) => x.league?.tables[t]?.[0]?.team ?? null), { row: rows[0], runnerUp: rows[1]?.team }));
    }
  } else if (kind === "cup" && r.cup) {
    const fin = r.cup.ties.find((x) => x.stage === "Final");
    out.push(cardFrom("Universal Cup", winners(game, (x) => x.cup?.champion ?? null), { final: fin, runnerUp: fin?.loser }));
  } else if (kind === "shield") {
    for (const h of ["Spring", "Summer", "Autumn", "Winter"]) {
      const s = r.shields.find((x) => x.house === h);
      out.push(cardFrom(`Shield de ${houseName(h)}`, winners(game, (x) => x.shields.find((y) => y.house === h)?.champion ?? null), { final: s?.final, runnerUp: s?.finalist }));
    }
  } else if (kind === "trophy") {
    const fin = r.trophy.ties.find((x) => x.stage === "Final");
    out.push(cardFrom("4 Seasons Trophy", winners(game, (x) => x.trophy.champion), { final: fin, runnerUp: fin?.loser }));
  }
  return out.filter((c): c is ChampionCard => c !== null);
}
