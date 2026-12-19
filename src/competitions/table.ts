import type { Rng } from "../engine/index";
import type { MatchRecord, TableRow } from "./types";

/**
 * Tabla de posiciones con los desempates acordados, en este orden:
 * puntos, diferencia de goles, goles a favor, goles en contra (menos es mejor),
 * mejor ranking histórico y, si todo empata, un sorteo con la semilla.
 */
export function buildTable(
  ids: readonly string[],
  matches: readonly MatchRecord[],
  rank: (id: string) => number,
  rng: Rng,
): TableRow[] {
  const rows = new Map<string, TableRow>();
  for (const id of ids) {
    rows.set(id, { team: id, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0 });
  }
  for (const m of matches) {
    const h = rows.get(m.home);
    const a = rows.get(m.away);
    if (!h || !a) continue;
    const [gh, ga] = m.goals;
    h.pj++; a.pj++;
    h.gf += gh; h.gc += ga;
    a.gf += ga; a.gc += gh;
    if (gh > ga) { h.g++; a.p++; h.pts += 3; }
    else if (gh < ga) { a.g++; h.p++; a.pts += 3; }
    else { h.e++; a.e++; h.pts++; a.pts++; }
  }
  const draw = new Map<string, number>();
  for (const id of ids) draw.set(id, rng.next());
  const list = [...rows.values()];
  for (const r of list) r.dg = r.gf - r.gc;
  return list.sort(
    (x, y) =>
      y.pts - x.pts ||
      y.dg - x.dg ||
      y.gf - x.gf ||
      x.gc - y.gc ||
      rank(y.team) - rank(x.team) ||
      (draw.get(y.team) ?? 0) - (draw.get(x.team) ?? 0),
  );
}
