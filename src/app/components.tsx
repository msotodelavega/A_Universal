import type { ReactNode } from "react";
import type { MatchRecord, TieRecord } from "../competitions/types";
import type { Game } from "./game";
import { HOUSE_COLOR, houseName, TEAM_BY_ID, houseOf, isTie, stageName, competitionName } from "./derive";

export type Open = (item: MatchRecord | TieRecord) => void;
export type OpenTeam = (id: string) => void;

export function Badge({ id }: { id: string }): ReactNode {
  const cs = TEAM_BY_ID.get(id)?.colors ?? ["#ccc"];
  const bg = cs.length > 1 ? `linear-gradient(135deg,${cs[0]} 50%,${cs[1]} 50%)` : (cs[0] as string);
  return <span className="dot" style={{ background: bg }} />;
}

/** Colores del equipo como variables de estilo, para teñir una tarjeta (--t1 y --t2; con un solo color, los dos iguales). */
export function teamTint(id: string): Record<string, string> {
  const cs = TEAM_BY_ID.get(id)?.colors ?? ["#999"];
  return { "--t1": cs[0] as string, "--t2": (cs[1] ?? cs[0]) as string };
}

/** Torneos que defiende cada equipo (claves de competición): los campeones de la temporada anterior a la que se está mirando. */
let reigning = new Map<string, string[]>();

export function setReigning(game: Game): void {
  const m = new Map<string, string[]>();
  const idx = game.viewIndex ?? game.seasons.length - 1;
  const prev = game.seasons[idx - 1]?.snap.result;
  if (prev) {
    const add = (team: string | undefined, key: string): void => { if (team) m.set(team, [...(m.get(team) ?? []), key]); };
    for (const s of prev.shields) add(s.champion, `shield:${s.house}`);
    add(prev.trophy.champion, "trophy");
    add(prev.league ? (prev.league.tables[0] as Array<{ team: string }>)[0]?.team : undefined, "league");
    add(prev.cup?.champion, "cup");
    add(prev.supercup?.champion, "supercup");
  }
  reigning = m;
}

/** Nombres de los torneos que defiende un equipo (campeón anterior), para la ficha. */
export function defending(id: string): string[] { return (reigning.get(id) ?? []).map(competitionName); }

const CROWN = <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 19h19v2.5h-19zM3 8l4.5 4L12 4l4.5 8L21 8l-2 9H5z" fill="currentColor" /></svg>;

/**
 * Corona dorada pequeña: el equipo es el campeón anterior (defensor).
 * Con `comp` (clave del torneo: league, cup, trophy, supercup, shield:Casa) solo se marca al defensor de ese torneo;
 * con `comp="any"` se marca a quien defienda cualquier torneo (listas y fichas que no son de un torneo).
 */
export function Crown({ id, comp }: { id: string; comp?: string }): ReactNode {
  const d = reigning.get(id);
  if (!d || !comp) return null;
  if (comp !== "any" && !d.includes(comp)) return null;
  const names = (comp === "any" ? d : [comp]).map(competitionName).join(", ");
  return <span className="crown" title={`Campeón anterior: ${names}`} aria-label={`Campeón anterior: ${names}`}>{CROWN}</span>;
}

/** Inicial de la casa, pequeña y con el color de la casa. */
export function HouseMark({ id }: { id: string }): ReactNode {
  const h = houseOf(id);
  return <b className="hm" style={{ color: HOUSE_COLOR[h] }} title={houseName(h)}>{houseName(h).charAt(0)}</b>;
}

export function TeamName({ id, onTeam, comp }: { id: string; onTeam?: OpenTeam; comp?: string }): ReactNode {
  return (
    <span className="team" onClick={onTeam ? (e) => { e.stopPropagation(); onTeam(id); } : undefined}>
      <Badge id={id} />{id}<HouseMark id={id} /><Crown id={id} comp={comp} />
    </span>
  );
}

/** Fila de resultado: local, marcador y visitante. Al pulsarla se abre el partido. */
export function MatchRow({ item, onOpen }: { item: MatchRecord | TieRecord; onOpen: Open }): ReactNode {
  const tie = isTie(item);
  const left = tie ? item.a : item.home;
  const right = tie ? item.b : item.away;
  const score = tie ? item.aggregate : item.goals;
  const note = tie && item.decidedBy === "penalties" && item.shootout ? ` (${item.shootout[0]}-${item.shootout[1]} pen.)` : "";
  return (
    <div className="match" onClick={() => onOpen(item)}>
      <div className="t"><Badge id={left} /><span>{left}</span><HouseMark id={left} /><Crown id={left} comp={item.competition} /></div>
      <div className="score num">{score[0]} – {score[1]}<div className="mute" style={{ fontSize: 11, fontWeight: 400 }}>{note.trim()}</div></div>
      <div className="t r"><Crown id={right} comp={item.competition} /><HouseMark id={right} /><span>{right}</span><Badge id={right} /></div>
    </div>
  );
}

export function Title({ kicker, title, sub }: { kicker: string; title: string; sub?: string }): ReactNode {
  return (<><h1>{kicker}</h1><div className="big">{title}</div>{sub ? <div className="sub">{sub}</div> : null}</>);
}

export function itemLabel(item: MatchRecord | TieRecord): string {
  return `${competitionName(item.competition)} · ${stageName(item.competition, item.stage)}`;
}

/** Leyenda de los colores de casa: la barra que acompaña a cada equipo. */
export function HouseLegend(): ReactNode {
  return (
    <div className="legend" style={{ display: "flex", gap: 14, flexWrap: "wrap", margin: "10px 0" }}>
      {Object.entries(HOUSE_COLOR).map(([h, c]) => (<span key={h}><b className="hm" style={{ color: c }}>{houseName(h).charAt(0)}</b> {houseName(h)}</span>))}
      {reigning.size > 0 && <span><span className="crown">{CROWN}</span> Campeón anterior</span>}
    </div>
  );
}

/** Selector de la temporada que se mira en Liga, Copas y fichas. */
export function SeasonPicker({ game }: { game: Game }): ReactNode {
  if (game.seasons.length < 2) return null;
  const cur = game.viewIndex ?? game.seasons.length - 1;
  return (
    <div style={{ margin: "6px 0" }}>
      <select value={cur} onChange={(e) => game.setView(Number(e.target.value))} aria-label="Temporada">
        {game.seasons.map((v, i) => i).reverse().map((i) => (
          <option key={i} value={i}>Temporada {i + 1}{i === game.seasons.length - 1 ? " (actual)" : ""}</option>
        ))}
      </select>
    </div>
  );
}
