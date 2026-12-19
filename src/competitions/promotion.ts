import type { ShieldResult } from "./shield";
import type { TableRow } from "./types";

/**
 * Ascensos y descensos directos: suben los 2 primeros de cada nivel y bajan los 2 últimos.
 * Cada nivel sigue con 8 equipos.
 */
export function applyPromotions(tables: readonly (readonly TableRow[])[]): string[][] {
  const ids = tables.map((t) => t.map((r) => r.team));
  const at = (tier: number, from: number, to?: number): string[] => (ids[tier] ?? []).slice(from, to);
  return [
    [...at(0, 0, 6), ...at(1, 0, 2)],
    [...at(0, 6), ...at(1, 2, 6), ...at(2, 0, 2)],
    [...at(1, 6), ...at(2, 2, 6), ...at(3, 0, 2)],
    [...at(2, 6), ...at(3, 2)],
  ];
}

/**
 * Pirámide inicial a partir de los Shields de la temporada 1.
 * En cada casa: campeón y finalista al nivel 1, los dos 2.º de grupo al nivel 2,
 * los dos 3.º al nivel 3 y los dos 4.º al nivel 4.
 */
export function initialTiers(shields: readonly ShieldResult[]): string[][] {
  const tiers: string[][] = [[], [], [], []];
  for (const s of shields) {
    tiers[0]?.push(s.champion, s.finalist);
    for (const g of s.groups) {
      tiers[1]?.push((g.table[1] as TableRow).team);
      tiers[2]?.push((g.table[2] as TableRow).team);
      tiers[3]?.push((g.table[3] as TableRow).team);
    }
  }
  return tiers;
}
