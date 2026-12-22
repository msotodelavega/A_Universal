import { historicalRanking } from "../competitions/points";
import type { MatchRecord, TableRow, TieRecord } from "../competitions/types";
import { houseName, TEAM_BY_ID } from "./derive";
import type { SeasonView } from "./game";

/** Un titular de fin de temporada, calculado solo con lo ya jugado. */
export interface NewsItem {
  /** Tipo, para agrupar y para los iconos. */
  kind: "triple" | "double" | "title" | "streakTitle" | "drought" | "underdog" | "tier" | "ranking" | "best" | "record" | "streak" | "drama";
  text: string;
  /** Equipos mencionados (para abrir su ficha). */
  teams: string[];
  /** Importancia: ordena los titulares. */
  weight: number;
}

const ordinal = (n: number): string => `${n}.º`;
const times = (n: number): string => (n === 1 ? "su primer título" : `su ${ordinal(n)} título`);

interface Game90 { season: number; seq: number; home: string; away: string; gh: number; ga: number; where: string }

/** Partidos de 90 minutos de una temporada con su orden dentro del calendario. */
function gamesOf(view: SeasonView): Game90[] {
  const r = view.snap.result;
  const out: Game90[] = [];
  const m = (x: MatchRecord, where: string): void => { out.push({ season: r.season, seq: (view.stepOf.get(x) ?? 0) * 4, home: x.home, away: x.away, gh: x.goals[0], ga: x.goals[1], where }); };
  const t = (x: TieRecord, where: string): void => {
    const s = (view.stepOf.get(x) ?? 0) * 4;
    x.legs.forEach((l, k) => out.push(k === 0
      ? { season: r.season, seq: s, home: x.a, away: x.b, gh: l[0], ga: l[1], where }
      : { season: r.season, seq: s + 1, home: x.b, away: x.a, gh: l[1], ga: l[0], where }));
  };
  r.league?.matches.forEach((x) => m(x, "Universal League"));
  r.cup?.ties.forEach((x) => t(x, "Universal Cup"));
  for (const s of r.shields) { s.matches.forEach((x) => m(x, `Shield de ${houseName(s.house)}`)); t(s.final, `Shield de ${houseName(s.house)}`); }
  r.trophy.ties.forEach((x) => t(x, "4 Seasons Trophy"));
  if (r.supercup) t(r.supercup.tie, "Stellar Supercup");
  return out;
}

/** Titulares de la temporada en la posición `index` de la lista, usando solo ella y las anteriores. */
export function seasonNews(seasons: SeasonView[], index: number): NewsItem[] {
  const out: NewsItem[] = [];
  const cur = (seasons[index] as SeasonView).snap.result;
  const past = seasons.slice(0, index).map((v) => v.snap.result);
  const all = [...past, cur];
  const add = (n: NewsItem): void => { out.push(n); };

  const leagueChamp = (r: typeof cur): string | null => (r.league ? (r.league.tables[0] as TableRow[])[0]?.team ?? null : null);

  /* ---- Dobletes y tripletes (cubren los títulos sueltos del mismo equipo) ---- */
  const lc = leagueChamp(cur), cc = cur.cup?.champion, tc = cur.trophy.champion;
  const covered = new Set<string>();
  const treble = !!lc && lc === cc && lc === tc;
  if (treble && lc) { add({ kind: "triple", text: `${lc} gana el triplete: Universal League, Universal Cup y 4 Seasons Trophy.`, teams: [lc], weight: 120 }); covered.add("la Universal League"); covered.add("la Universal Cup"); covered.add("el 4 Seasons Trophy"); }
  else if (lc && cc && lc === cc) { add({ kind: "double", text: `${lc} hace el doblete: Universal League y Universal Cup.`, teams: [lc], weight: 95 }); covered.add("la Universal League"); covered.add("la Universal Cup"); }

  /* ---- Títulos ---- */
  type Comp = { name: string; who: (r: typeof cur) => string | null | undefined; weight: number };
  const comps: Comp[] = [
    { name: "la Universal League", who: leagueChamp, weight: 70 },
    { name: "la Universal Cup", who: (r) => r.cup?.champion, weight: 65 },
    { name: "el 4 Seasons Trophy", who: (r) => r.trophy.champion, weight: 65 },
    { name: "la Stellar Supercup", who: (r) => r.supercup?.champion, weight: 35 },
  ];
  for (const h of ["Spring", "Summer", "Autumn", "Winter"]) comps.push({ name: `el Shield de ${houseName(h)}`, who: (r) => r.shields.find((s) => s.house === h)?.champion, weight: 30 });
  for (const c of comps) {
    const w = c.who(cur);
    if (!w || covered.has(c.name)) continue;
    const seasonsWon: number[] = [];
    for (const r of all) if (c.who(r) === w) seasonsWon.push(r.season);
    const prevWins = seasonsWon.length - 1;
    // Racha de títulos seguidos hasta esta temporada.
    let streak = 0;
    for (let i = all.length - 1; i >= 0 && c.who(all[i] as typeof cur) === w; i--) streak++;
    const bigOne = c.weight >= 60;
    const champTier = cur.league ? cur.tiers.findIndex((t) => t.includes(w)) + 1 : 0;
    const cinderella = c.name === "la Universal Cup" && champTier >= 2;
    if (cinderella && (prevWins === 0 || streak < 2)) continue;
    if (prevWins === 0) {
      if (bigOne || c.name.includes("Stellar Supercup") === false) add({ kind: "title", text: `${w} gana ${c.name} por primera vez en su historia.`, teams: [w], weight: c.weight + 20 });
    } else if (streak >= 3) {
      add({ kind: "streakTitle", text: `${w} suma ${streak} títulos seguidos en ${c.name}.`, teams: [w], weight: c.weight + 15 + streak });
    } else if (streak === 2) {
      add({ kind: "streakTitle", text: `${w} revalida ${c.name}: ${times(prevWins + 1)}.`, teams: [w], weight: c.weight - 5 });
    } else {
      const last = seasonsWon[seasonsWon.length - 2] as number;
      const gap = cur.season - last;
      if (gap >= 6) add({ kind: "drought", text: `${w} vuelve a ganar ${c.name} tras ${gap} temporadas.`, teams: [w], weight: c.weight + 10 });
    }
  }

  /* ---- Cenicienta de la copa ---- */
  if (cur.cup && cur.league) {
    const tier = cur.tiers.findIndex((t) => t.includes(cur.cup!.champion)) + 1;
    const firstCup = !past.some((r) => r.cup?.champion === cur.cup!.champion);
    if (tier >= 2) add({ kind: "underdog", text: `Sorpresa: ${cur.cup.champion}, del nivel ${tier}, gana la Universal Cup${firstCup ? " por primera vez" : ""}.`, teams: [cur.cup.champion], weight: tier === 4 ? 100 : tier === 3 ? 90 : 70 });
    const fin = cur.cup.ties.find((x) => x.stage === "Final");
    if (fin) {
      const lowest = [fin.winner, fin.loser].map((id) => cur.tiers.findIndex((t) => t.includes(id)) + 1);
      if (Math.min(...lowest) >= 3 && lowest[0] !== undefined) add({ kind: "underdog", text: `Final de la Universal Cup entre dos equipos de niveles bajos: ${fin.a} y ${fin.b}.`, teams: [fin.a, fin.b], weight: 55 });
    }
  }

  /* ---- Ascensos y descensos ---- */
  if (cur.league) {
    const tierOf = (r: typeof cur, id: string): number => r.tiers.findIndex((t) => t.includes(id)) + 1;
    const nextTier = (id: string): number => cur.nextTiers.findIndex((t) => t.includes(id)) + 1;
    const everN1 = new Set<string>();
    for (const r of past) if (r.league) for (const id of r.tiers[0] as string[]) everN1.add(id);
    for (const id of cur.nextTiers[0] as string[]) {
      if (tierOf(cur, id) === 1) continue;
      if (!everN1.has(id) && !(cur.tiers[0] as string[]).includes(id)) add({ kind: "tier", text: `${id} asciende por primera vez al nivel 1.`, teams: [id], weight: 72 });
      else {
        let away = 0;
        for (let i = past.length - 1; i >= 0 && past[i]!.league && !(past[i]!.tiers[0] as string[]).includes(id); i--) away++;
        if (away >= 4) add({ kind: "tier", text: `${id} vuelve al nivel 1 tras ${away} temporadas fuera.`, teams: [id], weight: 60 });
      }
    }
    for (const id of cur.tiers[0] as string[]) {
      if (nextTier(id) >= 3) add({ kind: "tier", text: `${id} se desploma del nivel 1 al nivel ${nextTier(id)}.`, teams: [id], weight: 75 });
    }
    // Equipos que bajan al nivel 4 estando campeones antes: cae un campeón.
    const dropFromTop = (cur.tiers[0] as string[]).filter((id) => nextTier(id) === 2);
    for (const id of dropFromTop) {
      const wasChamp = past.some((r) => leagueChamp(r) === id);
      if (wasChamp) add({ kind: "tier", text: `${id}, excampeón de la liga, desciende al nivel 2.`, teams: [id], weight: 58 });
    }
  }

  /* ---- Ranking histórico ---- */
  const rankAfter = (upTo: number): Array<{ id: string; v: number }> => {
    const out2: Array<{ id: string; v: number }> = [];
    for (const id of TEAM_BY_ID.keys()) {
      const pts = all.slice(0, upTo).map((r) => r.points[id]?.total ?? 0).reverse();
      out2.push({ id, v: historicalRanking(pts) });
    }
    return out2.sort((a, b) => b.v - a.v);
  };
  if (all.length >= 3) {
    const nowTop = rankAfter(all.length)[0];
    const beforeTop = rankAfter(all.length - 1)[0];
    if (nowTop && beforeTop && nowTop.id !== beforeTop.id) add({ kind: "ranking", text: `${nowTop.id} desplaza a ${beforeTop.id} y se pone primero en el ranking histórico.`, teams: [nowTop.id, beforeTop.id], weight: 68 });
  }

  /* ---- Récords ---- */
  const prevGames = seasons.slice(0, index).flatMap(gamesOf);
  const curGames = gamesOf(seasons[index] as SeasonView);
  const bestMargin = Math.max(0, ...prevGames.map((g) => Math.abs(g.gh - g.ga)));
  const bestGoals = Math.max(0, ...prevGames.map((g) => g.gh + g.ga));
  const topMargin = [...curGames].sort((a, b) => Math.abs(b.gh - b.ga) - Math.abs(a.gh - a.ga))[0];
  if (topMargin && index >= 3 && Math.abs(topMargin.gh - topMargin.ga) > bestMargin) {
    const g = topMargin;
    add({ kind: "record", text: `Récord de goleada: ${g.home} ${g.gh}–${g.ga} ${g.away} (${g.where}).`, teams: [g.home, g.away], weight: 64 });
  }
  const topGoals = [...curGames].sort((a, b) => b.gh + b.ga - (a.gh + a.ga))[0];
  if (topGoals && index >= 3 && topGoals.gh + topGoals.ga > bestGoals && !(topMargin && topMargin === topGoals)) {
    const g = topGoals;
    add({ kind: "record", text: `Partido con más goles de la historia: ${g.home} ${g.gh}–${g.ga} ${g.away} (${g.where}).`, teams: [g.home, g.away], weight: 58 });
  }
  if (cur.league) {
    const pointsOf = (r: typeof cur): Array<{ id: string; pts: number }> => (r.league ? (r.league.tables[0] as TableRow[]).map((x) => ({ id: x.team, pts: x.pts })) : []);
    const bestPrev = Math.max(0, ...past.flatMap((r) => pointsOf(r).map((x) => x.pts)));
    const top = pointsOf(cur).sort((a, b) => b.pts - a.pts)[0];
    if (top && past.filter((r) => r.league).length >= 3 && top.pts > bestPrev) add({ kind: "record", text: `${top.id} firma la mejor campaña de la historia del nivel 1: ${top.pts} puntos.`, teams: [top.id], weight: 70 });
  }
  const bestSeason = Math.max(0, ...past.flatMap((r) => Object.values(r.points).map((p) => p.total)));
  const topSeason = Object.entries(cur.points).sort((a, b) => b[1].total - a[1].total)[0];
  if (topSeason && index >= 4 && topSeason[1].total > bestSeason) add({ kind: "record", text: `${topSeason[0]} suma ${topSeason[1].total} puntos de temporada, la mejor marca de todas las competiciones.`, teams: [topSeason[0]], weight: 66 });

  /* ---- Mejor equipo de la temporada: primero del ranking de puntos de la temporada ---- */
  {
    const ranked = Object.entries(cur.points).sort((x, y) => y[1].total - x[1].total);
    const first = ranked[0], second = ranked[1];
    if (first && first[1].total > 0) {
      const tied = second && second[1].total === first[1].total;
      const gap = second ? first[1].total - second[1].total : 0;
      const text = tied && second ? `${first[0]} y ${second[0]} empatan como mejores equipos de la temporada, con ${first[1].total} puntos.`
        : `${first[0]} es el mejor equipo de la temporada: ${first[1].total} puntos${second ? `, ${gap} más que ${second[0]}` : ""}.`;
      add({ kind: "best", text, teams: tied && second ? [first[0], second[0]] : [first[0]], weight: 100 });
    }
  }

  /* ---- Rachas ---- */
  {
    type St = { unb: number; win: number };
    const state = new Map<string, St>();
    const best = { unb: 0, win: 0 };
    const pending = { unb: null as null | { team: string; len: number }, win: null as null | { team: string; len: number } };
    for (let i = 0; i <= index; i++) {
      pending.unb = null; pending.win = null;
      const list = gamesOf(seasons[i] as SeasonView).sort((a, b) => a.seq - b.seq);
      for (const g of list) {
        for (const [team, gf, gc] of [[g.home, g.gh, g.ga], [g.away, g.ga, g.gh]] as const) {
          const s = state.get(team) ?? { unb: 0, win: 0 };
          s.unb = gf >= gc ? s.unb + 1 : 0;
          s.win = gf > gc ? s.win + 1 : 0;
          state.set(team, s);
          if (s.unb > best.unb) { best.unb = s.unb; pending.unb = { team, len: s.unb }; }
          if (s.win > best.win) { best.win = s.win; pending.win = { team, len: s.win }; }
        }
      }
    }
    if (index >= 2 && pending.unb && pending.unb.len >= 12) add({ kind: "streak", text: `${pending.unb.team} llega a ${pending.unb.len} partidos sin perder, la mayor racha del universo.`, teams: [pending.unb.team], weight: 62 });
    if (index >= 2 && pending.win && pending.win.len >= 7) add({ kind: "streak", text: `${pending.win.team} encadena ${pending.win.len} victorias seguidas, un récord del universo.`, teams: [pending.win.team], weight: 60 });
  }

  /* ---- Finales con drama ---- */
  const finals: Array<[string, TieRecord | undefined]> = [["el 4 Seasons Trophy", cur.trophy.ties.find((x) => x.stage === "Final")], ["la Universal Cup", cur.cup?.ties.find((x) => x.stage === "Final")], ["la Stellar Supercup", cur.supercup?.tie]];
  for (const [name, f] of finals) {
    if (f && f.decidedBy === "penalties") add({ kind: "drama", text: `${f.winner} gana ${name} en los penales ante ${f.loser}${f.shootout ? ` (${f.shootout[f.winner === f.a ? 0 : 1]}–${f.shootout[f.winner === f.a ? 1 : 0]})` : ""}.`, teams: [f.winner, f.loser], weight: 45 });
  }

  return out.sort((a, b) => b.weight - a.weight);
}

const cache = new WeakMap<SeasonView, NewsItem[]>();
/** Titulares de una temporada, con caché por vista. */
export function newsOf(seasons: SeasonView[], index: number): NewsItem[] {
  const view = seasons[index] as SeasonView;
  const hit = cache.get(view);
  if (hit) return hit;
  const n = seasonNews(seasons, index);
  cache.set(view, n);
  return n;
}
