import { createRng } from "../engine/index";
import { buildTable } from "../competitions/table";
import { historicalRanking } from "../competitions/points";
import type { MatchRecord, TableRow, TieRecord } from "../competitions/types";
import { TEAMS, type TeamSeed } from "../data/teams";
import type { Game, SeasonView } from "./game";

export const TEAM_BY_ID = new Map<string, TeamSeed>(TEAMS.map((t) => [t.name, t]));
export const HOUSES = ["Spring", "Summer", "Autumn", "Winter"] as const;

export function competitionName(c: string): string {
  if (c === "league") return "Universal League";
  if (c === "cup") return "Universal Cup";
  if (c === "trophy") return "4 Seasons Trophy";
  if (c.startsWith("shield:")) return `${c.slice(7)} Shield`;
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
