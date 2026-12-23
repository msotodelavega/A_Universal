import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { SKILL_KEYS } from "../engine/index";
import { replayMatch, replayTie } from "../competitions/replay";
import type { MatchRecord, TableRow, TieRecord } from "../competitions/types";
import { TEAMS } from "../data/teams";
import { UNIVERSE_TEAMS } from "../evolution/universe";
import { powerAt } from "../evolution/inversion";
import { APP_VERSION, CHANGES } from "./version";
import { Badge, Crown, defending, teamTint, HouseLegend, HouseMark, SeasonPicker, MatchRow, TeamName, Title, itemLabel, type Open, type OpenTeam } from "./components";
import { HOUSES, houseName, competitionName, championCards, HOUSE_COLOR, isTie, TEAM_BY_ID, allStats, marks, meetings, pairKey, groupTable, houseOf, houseTotals, leagueTable, standings, teamMatches, totalTitles, type TeamStats, type CompKey, type Record5 } from "./derive";
import { CURRENT_ENGINE, ENGINE_LABELS } from "../engine/versions";
import { newsOf, type NewsItem } from "./news";
import { getTheme, setTheme, type Theme } from "./theme";
import { useStored } from "./stored";
import { versionAt, withEngine } from "../engine/versions";
import { SPEEDS, type CardKind, type Game, type SeasonView, type Step } from "./game";

const SKILL_NAME = { por: "Portería", mar: "Marcación", pre: "Presión", cre: "Creación", def: "Definición" } as const;
const pct = (x: number) => `${Math.round(x)}%`;

interface P { game: Game; onOpen: Open; onTeam: OpenTeam; go: (tab: string) => void; canBack?: boolean }

/* ---------------- Inicio ---------------- */
export function Home({ game, onOpen, onTeam, go }: P): ReactNode {
  const v = game.current;
  const r = v.snap.result;
  const step = v.steps[Math.min(game.done, v.steps.length - 1)] as { label: string; group: string };
  const last = game.done > 0 ? v.steps[game.done - 1] : undefined;
  const lastItems = [...v.stepOf.entries()].filter(([, s]) => s === game.done - 1).map(([m]) => m).slice(0, 8);
  const table = (t: number) => (v.hasLeague ? leagueTable(game, v, t) : []);
  const [speedMenu, setSpeedMenu] = useState(false);
  const [asked, setAsked] = useStored("backup-asked", "");
  const since = game.seasonsSinceBackup;
  const remind = game.ready && !game.busy && asked !== String(game.seasonNumber) && (since === null ? game.seasons.length >= 3 : since >= 5);
  return (
    <section>
      {remind && (
        <div className="notice" role="status">
          <span>{since === null ? "Todavía no has guardado una copia de esta partida." : `Hace ${since} temporadas que no guardas una copia.`}</span>
          <button className="btn" onClick={() => game.saveFile()}>Guardar copia</button>
          <button className="btn ghost" onClick={() => setAsked(String(game.seasonNumber))}>Ahora no</button>
        </div>
      )}
      <Title kicker={`Temporada ${game.seasonNumber}`}
        title={game.finished ? "Temporada terminada" : last ? last.label : "Por comenzar"}
        sub={game.finished ? "Se jugaron todas las competiciones" : `${last ? `${last.group} · ` : ""}${game.done} de ${v.steps.length} pasos`} />
      <div className="bar"><i style={{ width: `${game.progress * 100}%` }} /></div>
      <div className="btns">
        {game.finished ? (<>
          <button className="btn ghost back-btn" title="Paso anterior" onClick={() => game.back()}>‹</button>
          <button className="btn" disabled={!!game.busy} onClick={() => game.nextSeason()}>Empezar la temporada {game.seasonNumber + 1}</button>
        </>) : (<>
          <button className="btn ghost back-btn" title="Paso anterior" disabled={game.done === 0} onClick={() => game.back()}>‹</button>
          <button className="btn" title="Simular el siguiente paso" disabled={game.auto} onClick={() => game.advance()}>Siguiente</button>
          <button className={`btn ${game.auto ? "" : "ghost"}`} onClick={() => game.setAuto(!game.auto)}>{game.auto ? "⏸ Pausar" : "▶ Automático"}</button>
          <button className="btn ghost" title="Terminar la temporada" onClick={() => game.finishSeason()}>Terminar</button>
        </>)}
        <button className="btn ghost icon" title="Velocidad del automático" aria-label="Velocidad del automático" aria-haspopup="dialog" onClick={() => setSpeedMenu(true)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 13V8M9 2h6" /></svg>
        </button>
      </div>
      {speedMenu && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Velocidad del automático" onClick={() => setSpeedMenu(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Velocidad del automático</h2>
            <div className="grid">{SPEEDS.map(([k, l]) => <button key={k} className={`tile ${game.speed === k ? "on" : ""}`} aria-pressed={game.speed === k} onClick={() => { game.setSpeed(k); setSpeedMenu(false); }}>{l}</button>)}</div>
          </div>
        </div>
      )}
      {!v.hasLeague && <p className="help">La temporada 1 es la fundacional: solo se juegan los Shields y el 4 Seasons Trophy. Con sus resultados se arma la pirámide de la Universal League, que empieza en la temporada 2.</p>}

      {game.finished && (<>
        <h2>Campeones</h2>
        {r.shields.map((s) => (<div className="row" key={s.house}><span className="grow">Shield de {houseName(s.house)}</span><TeamName id={s.champion} onTeam={onTeam} /></div>))}
        <div className="row"><span className="grow">4 Seasons Trophy</span><TeamName id={r.trophy.champion} onTeam={onTeam} /></div>
        {r.league && r.league.tables.map((t, i) => (
          <div className="row" key={i}><span className="grow">Universal League · Nivel {i + 1}</span><TeamName id={(t[0] as TableRow).team} onTeam={onTeam} /></div>
        ))}
        {r.cup && <div className="row"><span className="grow">Universal Cup</span><TeamName id={r.cup.champion} onTeam={onTeam} /></div>}
        {r.supercup && <div className="row"><span className="grow">Stellar Supercup</span><TeamName id={r.supercup.champion} onTeam={onTeam} /></div>}
      </>)}

      {!game.finished && last?.card === "news" && <NewsCard game={game} onTeam={onTeam} go={go} />}
      {!game.finished && last?.card && last.card !== "news" && <Champions game={game} kind={last.card} onOpen={onOpen} onTeam={onTeam} />}
      {!game.finished && !last?.card && <HomeDetail game={game} onOpen={onOpen} onTeam={onTeam} />}

      {!game.finished && last && lastItems.length > 0 && last.group !== "Universal League" && last.group !== "Universal Cup" && last.group !== "4 Seasons Trophy" && last.group !== "Stellar Supercup" && last.label !== "Finales de casa" && !last.card && (<>
        <h2>{last.group} · {last.label}</h2>
        {lastItems.map((m, i) => <MatchRow key={i} item={m} onOpen={onOpen} />)}
        {[...v.stepOf.values()].filter((s) => s === game.done - 1).length > 8 && <button className="back" onClick={() => go(last.group === "Universal League" ? "liga" : "copas")}>Ver todos →</button>}
      </>)}
    </section>
  );
}

function HomeDetail({ game, onOpen, onTeam }: D & { onTeam: OpenTeam }): ReactNode {
  const v = game.current;
  const phase = (v.steps[Math.max(0, Math.min(game.done - 1, v.steps.length - 1))] as Step).group;
  const key = phase === "Universal League" ? "league" : phase === "Universal Cup" ? "cup" : phase === "Shields" ? "shield" : phase === "Stellar Supercup" ? "supercup" : "trophy";
  const [pick, setPick] = useState<string | null>(null);
  const [tier, setTier] = useState(0);
  const [house, setHouse] = useState("Spring");
  const cur = pick ?? key;
  const jornada = v.steps.slice(0, game.done).filter((x) => x.label.startsWith("Jornada")).length;
  // Mismo orden en que se juega la temporada: casas, Trophy, liga, copa y Stellar Supercup.
  const opts: Array<[string, string]> = [["shield", "Shields"], ["trophy", "Trophy"], ...(v.hasLeague ? [["league", "Liga"], ["cup", "Copa"]] : []), ...(v.snap.result.supercup ? [["supercup", "Stellar"]] : [])] as Array<[string, string]>;
  return (<>
    <h2>Detalle · {opts.find(([k]) => k === cur)?.[1]}</h2>
    <div className="tabs">{opts.map(([k, l]) => <button key={k} className={`tab ${k === cur ? "on" : ""}`} onClick={() => setPick(k === key ? null : k)}>{l}{k === key ? " •" : ""}</button>)}</div>
    {cur === "league" && (<>
      <div className="tabs">{[0, 1, 2, 3].map((t) => <button key={t} className={`tab ${t === tier ? "on" : ""}`} onClick={() => setTier(t)}>Nivel {t + 1}</button>)}</div>
      <TableView rows={leagueTable(game, v, tier)} tier={tier} onTeam={onTeam} onStarts />
      {jornada > 0 && (<>
        <h2>Partidos · nivel {tier + 1} · jornada {jornada}</h2>
        {(v.snap.result.league?.matches ?? []).filter((m) => m.stage === `N${tier + 1}-J${jornada}`).map((m, i) => <MatchRow key={i} item={m} onOpen={onOpen} />)}
      </>)}
    </>)}
    {cur === "cup" && <CupDetail game={game} onOpen={onOpen} />}
    {cur === "shield" && <ShieldDetail game={game} onOpen={onOpen} onTeam={onTeam} house={house} setHouse={setHouse} />}
    {cur === "trophy" && <TrophyDetail game={game} onOpen={onOpen} />}
    {cur === "supercup" && v.snap.result.supercup && (game.revealed(v, v.snap.result.supercup.tie)
      ? <SupercupMatch sc={v.snap.result.supercup} cupChampion={v.snap.result.cup?.champion} onOpen={onOpen} />
      : <p className="help">La Stellar Supercup se juega al final de la temporada.</p>)}
  </>);
}

const recTxt = (r: { pj: number; g: number; e: number; p: number; gf: number; gc: number }): string =>
  `${r.g * 3 + r.e} pts · ${r.g}G ${r.e}E ${r.p}P · ${r.gf}-${r.gc}`;
function Champions({ game, kind, onOpen, onTeam }: { game: Game; kind: CardKind; onOpen: Open; onTeam: OpenTeam }): ReactNode {
  const cards = championCards(game, kind);
  const word = kind === "league" ? "en este nivel" : kind === "cup" ? "de la copa" : kind === "shield" ? "de su Shield" : kind === "supercup" ? "de la Stellar Supercup" : "del Trophy";
  return (<>
    <h2>{cards.length > 1 ? "Campeones" : "Campeón"}</h2>
    {cards.map((c, i) => {
      const since = c.since === null ? "Primer título" : c.since === 1 ? "La temporada pasada" : `Hace ${c.since} temporadas`;
      if (kind === "shield" || (kind === "league" && i > 0)) return (
        <div className="card mini tinted" key={c.heading} style={teamTint(c.team) as CSSProperties}>
          <div className="mute" style={{ fontSize: 11, letterSpacing: ".06em", textTransform: "uppercase" }}>{c.heading}</div>
          <div className="miniRow"><TeamName id={c.team} onTeam={onTeam} /><b className="num">{c.titles} {c.titles === 1 ? "título" : "títulos"}</b></div>
          <div className="mute" style={{ fontSize: 12 }}>Título anterior: {since}{c.streak > 1 ? ` · racha de ${c.streak}` : ""}</div>
        </div>
      );
      return (
      <div className="card tinted" key={c.heading} style={teamTint(c.team) as CSSProperties}>
        <div className="mute" style={{ fontSize: 12, letterSpacing: ".06em", textTransform: "uppercase" }}>{c.heading}</div>
        <div className="big" style={{ margin: "5px 0 6px", fontSize: 20 }}><TeamName id={c.team} onTeam={onTeam} /></div>
        <div className="kv"><span>Títulos {word}</span><b className="num">{c.titles}</b></div>
        <div className="kv"><span>{kind === "league" ? "Segundos puestos" : "Finales perdidas"}</span><b className="num">{c.runnerUps}</b></div>
        <div className="kv"><span>Título anterior</span><b>{since}</b></div>
        {c.streak > 1 && <div className="kv"><span>Racha</span><b className="num">{c.streak} títulos seguidos</b></div>}
        {c.row ? <div className="kv"><span>Campaña</span><b className="num">{c.row.pts} pts · {c.row.g}G {c.row.e}E {c.row.p}P · {c.row.gf}-{c.row.gc}</b></div>
          : <div className="kv"><span>Esta temporada</span><b className="num">{recTxt(c.season)}</b></div>}
        <div className="kv"><span>Historial en el torneo</span><b className="num">{recTxt(c.history)}</b></div>
        {c.final && <MatchRow item={c.final} onOpen={onOpen} />}
      </div>
      );
    })}
  </>);
}

/* ---------------- Liga ---------------- */
function TableView({ rows, tier, onTeam, onStarts }: { rows: TableRow[]; tier: number; onTeam: OpenTeam; onStarts?: boolean }): ReactNode {
  return (
    <table>
      <thead><tr><th /><th>EQUIPO</th><th>PJ</th><th>G</th><th>E</th><th>P</th><th>DG</th><th>PTS</th></tr></thead>
      <tbody>
        {rows.map((r, i) => {
          const zone = onStarts && ((tier > 0 && i === 1) || (tier < 3 && i === 5));
          return (
            <tr key={r.team} className={`click ${zone ? "zone" : ""}`} onClick={() => onTeam(r.team)}>
              <td className="num">{i + 1}</td><td><span className="team"><Badge id={r.team} />{r.team}<HouseMark id={r.team} /><Crown id={r.team} comp="league" /></span></td>
              <td className="num">{r.pj}</td><td className="num">{r.g}</td><td className="num">{r.e}</td><td className="num">{r.p}</td>
              <td className="num">{r.dg > 0 ? "+" : ""}{r.dg}</td><td className="num pts">{r.pts}</td>
            </tr>);
        })}
      </tbody>
    </table>
  );
}

export function League({ game, onOpen, onTeam }: P): ReactNode {
  const [tier, setTier] = useState(0);
  const [jr, setJr] = useState<number | null>(null);
  const v = game.viewing;
  const vDone = game.doneIn(v);
  const vFinished = game.finishedIn(v);
  const vSeason = v.snap.result.season;
  if (!v.hasLeague) {
    return (<section><Title kicker="Universal League" title="Empieza en la temporada 2" sub="Los Shields de la temporada 1 arman la pirámide." /><SeasonPicker game={game} />
      {vFinished && v.snap.result.tiers.map((t, i) => (<div key={i}><h2>Nivel {i + 1} inicial</h2>{t.map((id) => <div className="row" key={id}><TeamName id={id} onTeam={onTeam} /></div>)}</div>))}
      {!vFinished && <p className="help">Termina la temporada para ver los 4 niveles iniciales.</p>}</section>);
  }
  const rows = leagueTable(game, v, tier);
  const played = v.steps.slice(0, vDone).filter((x) => x.label.startsWith("Jornada")).length;
  const jornada = jr ?? Math.max(1, Math.min(14, played));
  const matches = (v.snap.result.league?.matches ?? []).filter((m) => m.stage === `N${tier + 1}-J${jornada}` && game.revealed(v, m));
  return (
    <section>
      <Title kicker="Universal League" title={`Temporada ${vSeason}`} sub={`${played} de 14 jornadas`} /><SeasonPicker game={game} />
      <div className="tabs">{[0, 1, 2, 3].map((t) => <button key={t} className={`tab ${t === tier ? "on" : ""}`} onClick={() => setTier(t)}>Nivel {t + 1}</button>)}</div>
      <TableView rows={rows} tier={tier} onTeam={onTeam} onStarts />
      <div className="legend">{tier > 0 && <div><i />Los 2 primeros ascienden</div>}{tier < 3 && <div><i />Los 2 últimos descienden</div>}</div>
      <h2>Partidos · jornada {jornada}</h2>
      <div className="tabs">{Array.from({ length: 14 }, (_, j) => <button key={j} className={`tab ${j + 1 === jornada ? "on" : ""}`} onClick={() => setJr(j + 1)}>{j + 1}</button>)}</div>
      {matches.length ? matches.map((m, i) => <MatchRow key={i} item={m} onOpen={onOpen} />) : <p className="help">Esta jornada todavía no se juega.</p>}
    </section>
  );
}

/* ---------------- Copas ---------------- */
export function Cups({ game, onOpen, onTeam }: P): ReactNode {
  const [tab, setTab] = useState(() => { const g = game.current.steps[Math.max(0, Math.min(game.done - 1, game.current.steps.length - 1))]?.group; return g === "Stellar Supercup" && game.current.snap.result.supercup ? "supercup" : g === "4 Seasons Trophy" ? "trophy" : g === "Shields" || !game.current.hasLeague ? "shield" : "cup"; });
  const [house, setHouse] = useState<string>("Spring");
  const v = game.viewing;
  const r = v.snap.result;
  const ties = (list: TieRecord[]) => list.filter((t) => game.revealed(v, t));
  const shield = r.shields.find((s) => s.house === house);
  return (
    <section>
      <Title kicker="Copas" title={tab === "cup" ? "Universal Cup" : tab === "supercup" ? "Stellar Supercup" : tab === "shield" ? `Shield de ${houseName(house)}` : "4 Seasons Trophy"} sub={`Temporada ${r.season}`} /><SeasonPicker game={game} />
      <div className="tabs">
        <button className={`tab ${tab === "shield" ? "on" : ""}`} onClick={() => setTab("shield")}>Shields</button>
        <button className={`tab ${tab === "trophy" ? "on" : ""}`} onClick={() => setTab("trophy")}>Trophy</button>
        {v.hasLeague && <button className={`tab ${tab === "cup" ? "on" : ""}`} onClick={() => setTab("cup")}>Universal Cup</button>}
        {r.supercup && <button className={`tab ${tab === "supercup" ? "on" : ""}`} onClick={() => setTab("supercup")}>Stellar</button>}
      </div>
      {tab === "cup" && <CupDetail game={game} view={v} onOpen={onOpen} />}
      {tab === "shield" && <ShieldDetail game={game} view={v} onOpen={onOpen} onTeam={onTeam} house={house} setHouse={setHouse} />}
      {tab === "trophy" && <TrophyDetail game={game} view={v} onOpen={onOpen} />}
      {tab === "supercup" && r.supercup && (game.revealed(v, r.supercup.tie)
        ? <SupercupMatch sc={r.supercup} cupChampion={r.cup?.champion} onOpen={onOpen} />
        : <p className="help">La Stellar Supercup se juega al final de la temporada.</p>)}
    </section>
  );
}
function GroupTable({ rows, onTeam, comp }: { rows: TableRow[]; onTeam: OpenTeam; comp: string }): ReactNode {
  return (<table><thead><tr><th /><th>EQUIPO</th><th>PJ</th><th>DG</th><th>PTS</th></tr></thead><tbody>
    {rows.map((r, i) => (<tr key={r.team} className="click" onClick={() => onTeam(r.team)}><td className="num">{i + 1}</td><td><span className="team"><Badge id={r.team} />{r.team}<HouseMark id={r.team} /><Crown id={r.team} comp={comp} /></span></td><td className="num">{r.pj}</td><td className="num">{r.dg > 0 ? "+" : ""}{r.dg}</td><td className="num pts">{r.pts}</td></tr>))}
  </tbody></table>);
}

/* ---------------- Equipos ---------------- */
export function Teams({ game, onOpen, onTeam, selected, canBack }: P & { selected: string | null }): ReactNode {
  if (!selected) {
    return (<section><Title kicker="Equipos" title="Los 32 equipos" /><HouseLegend />
      {HOUSES.map((h) => (<div key={h}><h2>{houseName(h)}</h2>{TEAMS.filter((t) => t.house === h).map((t) => (
        <div className="row click" key={t.name} onClick={() => onTeam(t.name)}><TeamName id={t.name} /></div>))}</div>))}</section>);
  }
  const v = game.viewing;
  const vSeason = v.snap.result.season;
  const seed = TEAM_BY_ID.get(selected)!;
  const ut = UNIVERSE_TEAMS.find((t) => t.id === selected)!;
  const tier = v.snap.result.tiers.findIndex((t) => t.includes(selected)) + 1;
  const rival = TEAMS.find((t) => t.pair === seed.pair && t.name !== selected)!;
  const skills = v.snap.skills[selected]!;
  const power = v.snap.power[selected]!;
  const moral = v.snap.morale[selected] ?? 0;
  const st = standings(game);
  const pos = st.findIndex((s) => s.id === selected) + 1;
  const from = Math.max(1, vSeason - 5);
  const cycle = Array.from({ length: 12 }, (_, i) => from + i);
  const W = 300, H = 60;
  const pts = cycle.map((s, i) => `${(i / 11) * W},${H - ((powerAt(s, ut.phase) - 92) / 16) * H}`).join(" ");
  const cur = cycle.indexOf(vSeason);
  const mine = teamMatches(game, v, selected);
  return (
    <section>
      <button className="back" onClick={() => onTeam("")}>{canBack ? "← Volver" : "← Equipos"}</button>
      <h1>Nivel {tier || "—"}</h1>
      <div className="big" style={{ display: "flex", alignItems: "center", gap: 10 }}><Badge id={selected} />{selected}</div>
      <div className="sub">Casa <b style={{ color: HOUSE_COLOR[seed.house] }}>{houseName(seed.house)}</b> · Rival: <span style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => onTeam(rival.name)}>{rival.name}</span></div>
      <SeasonPicker game={game} />
      <h2>Estadísticas</h2>
      <TeamStatsBlock s={allStats(game).get(selected) as TeamStats} rankPos={pos} />
      <h2>Habilidades · temporada {vSeason}</h2>
      {SKILL_KEYS.map((k) => (<div className="skill" key={k}><span>{SKILL_NAME[k]}</span><span className="tr"><i style={{ width: `${(skills[k] / 60) * 100}%` }} /></span><span className="num">{skills[k].toFixed(1)}</span></div>))}
      <div className="kv"><span>Potencia</span><b className="num">{power.toFixed(1)}</b></div>
      <div className="kv"><span>Moral</span><b className="num">{moral > 0 ? "+" : ""}{moral.toFixed(2)}</b></div>
            <h2>Inversión (Potencia, 92 a 108)</h2>
      <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} width="100%" style={{ display: "block" }}>
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--line)" />
        <polyline points={pts} fill="none" stroke="var(--ink)" strokeWidth="1.5" />
        {cur >= 0 && <circle cx={(cur / 11) * W} cy={H - ((powerAt(vSeason, ut.phase) - 92) / 16) * H} r="4" fill="var(--ink)" />}
      </svg>
      <div className="help">Temporadas {from} a {from + 11}. El punto es la actual.</div>
      <TeamCharts s={allStats(game).get(selected) as TeamStats} />
      <TeamDuel key={selected} game={game} team={selected} onOpen={onOpen} />
      <TeamSeasons s={allStats(game).get(selected) as TeamStats} />
      <h2>Partidos · temporada {vSeason}</h2>
      {mine.length ? mine.map((m, i) => (<div key={i}><div className="mute" style={{ fontSize: 12, marginTop: 6 }}>{itemLabel(m)}</div><MatchRow item={m} onOpen={onOpen} /></div>)) : <p className="help">{game.finishedIn(v) ? "No jugó partidos." : "Todavía no jugó."}</p>}
    </section>
  );
}

/* ---------------- Datos: ranking, títulos, récord, casas, historia ---------------- */

/** Comparación lado a lado de dos equipos: ranking, títulos, niveles de liga y rendimiento. El mejor valor de cada fila va en negrita. */
function Compare({ game, a, b }: { game: Game; a: string; b: string }): ReactNode {
  const all = allStats(game);
  const sa = all.get(a), sb = all.get(b);
  if (!sa || !sb) return null;
  const tiers = game.current.snap.result.tiers;
  const tierOf = (id: string): number | null => { const i = tiers.findIndex((x) => x.includes(id)); return game.current.hasLeague && i >= 0 ? i + 1 : null; };
  const rankNow = (s: TeamStats): number | null => s.history.length ? (s.history[s.history.length - 1] as { rank: number }).rank || null : null;
  const rankBest = (s: TeamStats): number | null => { const r = s.history.map((h) => h.rank).filter((x) => x > 0); return r.length ? Math.min(...r) : null; };
  const fin = (s: TeamStats): number => s.finals.cup + s.finals.shield + s.finals.trophy + s.finals.supercup;
  const bestLg = (s: TeamStats): number | null => (s.bestLeague ? s.bestLeague.tier * 100 + s.bestLeague.pos : null);
  type Row = { l: string; x: number | null; y: number | null; fx?: string; fy?: string; better?: "high" | "low" };
  const R = (l: string, f: (s: TeamStats) => number | null, better?: "high" | "low", fmt?: (v: number) => string): Row => {
    const x = f(sa), y = f(sb);
    return { l, x, y, ...(fmt ? { fx: x === null ? "–" : fmt(x), fy: y === null ? "–" : fmt(y) } : {}), ...(better ? { better } : {}) };
  };
  const nth = (v: number): string => `${v}.º`;
  const lg = (v: number): string => `${v % 100}.º N${Math.floor(v / 100)}`;
  const groups: Array<[string, Row[]]> = [
    ["Posición", [
      R("Ranking histórico", rankNow, "low", nth), R("Mejor ranking", rankBest, "low", nth),
      { l: "Nivel de liga hoy", x: tierOf(a), y: tierOf(b), fx: tierOf(a) === null ? "–" : `N${tierOf(a)}`, fy: tierOf(b) === null ? "–" : `N${tierOf(b)}`, better: "low" },
      R("Mejor puesto en liga", bestLg, "low", lg),
    ]],
    ["Títulos", [
      R("Títulos", (s) => totalTitles(s), "high"), R("Liga (nivel 1)", (s) => s.titles.league, "high"), R("Universal Cup", (s) => s.titles.cup, "high"),
      R("Shield", (s) => s.titles.shield, "high"), R("4 Seasons Trophy", (s) => s.titles.trophy, "high"), R("Stellar Supercup", (s) => s.titles.supercup, "high"),
      R("Finales perdidas", fin),
    ]],
    ["Temporadas por nivel", [
      R("En nivel 1", (s) => s.tierSeasons[0], "high"), R("En nivel 2", (s) => s.tierSeasons[1]), R("En nivel 3", (s) => s.tierSeasons[2]), R("En nivel 4", (s) => s.tierSeasons[3]),
      R("Ascensos", (s) => s.promotions), R("Descensos", (s) => s.relegations),
    ]],
  ];
  const cell = (r: Row, side: "x" | "y"): ReactNode => {
    const v = r[side], o = side === "x" ? r.y : r.x;
    const win = !!r.better && v !== null && o !== null && v !== o && (r.better === "high" ? v > o : v < o);
    return <b className={`num ${win ? "win" : ""}`}>{(side === "x" ? r.fx : r.fy) ?? (v === null ? "–" : String(v))}</b>;
  };
  return (<>
    <h2>Comparación</h2>
    <div className="cmp head"><span><Badge id={a} />{a}</span><span /><span><Badge id={b} />{b}</span></div>
    {groups.map(([title, rows]) => (<div key={title}>
      <div className="cmpTitle">{title}</div>
      {rows.map((r) => <div className="cmp" key={r.l}>{cell(r, "x")}<span className="mute">{r.l}</span>{cell(r, "y")}</div>)}
    </div>))}
    <p className="help">En negrita, el mejor valor de cada fila. Cuenta todas las temporadas y competiciones jugadas.</p>
  </>);
}

function HeadToHead({ game, duel, setDuel, onOpen, fixed, noShield, setNoShield }: { game: Game; duel: [string, string]; setDuel: (d: [string, string]) => void; onOpen: Open; fixed?: string; noShield?: boolean; setNoShield?: (v: boolean) => void }): ReactNode {
  const [localNo, setLocalNo] = useState(false);
  const no = noShield ?? localNo; const setNo = setNoShield ?? setLocalNo;
  const all = new Map<string, ReturnType<typeof meetings> extends Map<string, infer V> ? V : never>();
  for (const [k, v] of meetings(game)) { const f = no ? v.filter((m) => !m.item.competition.startsWith("shield")) : v; if (f.length) all.set(k, f); }
  const names = TEAMS.map((t) => t.name).sort();
  const [a, b] = duel;
  const sel = (i: 0 | 1): ReactNode => (
    <select value={duel[i]} onChange={(e) => setDuel(i === 0 ? [e.target.value, b] : [a, e.target.value])}>
      <option value="">{fixed ? "Elige un rival" : i === 0 ? "Equipo 1" : "Equipo 2"}</option>
      {names.filter((n) => n !== duel[1 - i]).map((n) => <option key={n} value={n}>{n}</option>)}
    </select>
  );
  const list = a && b ? all.get(pairKey(a, b)) ?? [] : [];
  const gamesOf = (m: { games: Array<[number, number]> }): Array<[number, number]> => (a < b ? m.games : m.games.map(([x, y]) => [y, x] as [number, number]));
  const tot = { w: 0, e: 0, l: 0, ga: 0, gb: 0, n: 0, tieA: 0, tieB: 0 };
  for (const m of list) {
    for (const [x, y] of gamesOf(m)) { tot.n++; tot.ga += x; tot.gb += y; if (x > y) tot.w++; else if (x < y) tot.l++; else tot.e++; }
    if ("winner" in m.item) { if (m.item.winner === a) tot.tieA++; else tot.tieB++; }
  }
  const top = [...all.entries()].filter(([k]) => !fixed || k.split("|").includes(fixed)).map(([k, v]) => ({ k, n: v.reduce((acc, m) => acc + m.games.length, 0), v })).sort((x, y) => y.n - x.n).slice(0, fixed ? 6 : 10);
  return (<>
    <div className="chips" style={{ margin: "4px 0 2px" }}><button className={`chip x ${no ? "on" : ""}`} style={{ marginLeft: 0 }} onClick={() => setNo(!no)}>{no ? "✓ " : ""}Sin Shields</button></div>
    {fixed ? <div style={{ margin: "8px 0" }}>{sel(1)}</div>
      : <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 8, alignItems: "center", margin: "8px 0" }}>{sel(0)}<span className="mute">vs</span>{sel(1)}</div>}
    {a && b ? (<>{list.length === 0 ? (<><p className="help">Todavía no se enfrentaron.</p><Compare game={game} a={a} b={b} /></>) : (<>
      <div className="match" style={{ cursor: "default", marginTop: 6 }}>
        <div className="t"><Badge id={a} /><span>{a}</span></div>
        <div className="score num" style={{ fontSize: 18 }}>{tot.w} – {tot.e} – {tot.l}</div>
        <div className="t r"><span>{b}</span><Badge id={b} /></div>
      </div>
      <div className="mute" style={{ textAlign: "center", fontSize: 12, marginTop: -2 }}>Victorias de {a} · empates · victorias de {b}</div>
      <div className="kv"><span>Partidos jugados</span><b className="num">{tot.n}</b></div>
      <div className="kv"><span>Goles de {a} · de {b}</span><b className="num">{tot.ga} · {tot.gb}</b></div>
      <div className="kv"><span>Goles por partido</span><b className="num">{(tot.n ? (tot.ga + tot.gb) / tot.n : 0).toFixed(2)}</b></div>
      {tot.tieA + tot.tieB > 0 && <div className="kv"><span>Cruces eliminatorios ganados</span><b className="num">{tot.tieA} – {tot.tieB}</b></div>}
      <Compare game={game} a={a} b={b} />
      <h2>Todos los partidos</h2>
      {[...list].flatMap((m) => ("legs" in m.item && m.item.legs.length > 1 ? m.item.legs.map((_, li) => ({ m, leg: li as number | undefined })) : [{ m, leg: undefined as number | undefined }])).reverse().map(({ m, leg }, i) => (<div key={i}><div className="mute" style={{ fontSize: 12, marginTop: 6 }}>Temporada {m.season} · {itemLabel(m.item)}</div><MatchRow item={m.item} onOpen={onOpen} {...(leg === undefined ? {} : { leg })} /></div>))}
    </>)}</>) : (<>
      <h2>{fixed ? "Rivales más frecuentes" : "Duelos más repetidos"}</h2>
      {top.map(({ k, n }) => { const [x, y] = k.split("|") as [string, string]; return fixed ? (
        <div className="row click" key={k} onClick={() => setDuel([fixed, x === fixed ? y : x])}><TeamName id={x === fixed ? y : x} /><span className="grow" /><b className="num">{n} partidos</b></div>) : (
        <div className="row click" key={k} onClick={() => setDuel([x, y])}><TeamName id={x} /><span className="mute">vs</span><TeamName id={y} /><span className="grow" /><b className="num">{n}</b></div>); })}
      <p className="help">{fixed ? "Elige un rival para ver todos sus partidos, o toca uno de la lista." : "Elige dos equipos para ver todos sus partidos, o toca un duelo."} Cuenta cada partido de 90 minutos, también los de ida y vuelta.</p>
    </>)}
  </>);
}

function TeamDuel({ game, team, onOpen }: { game: Game; team: string; onOpen: Open }): ReactNode {
  const [d, setD] = useState<[string, string]>([team, ""]);
  return (<><h2>Enfrentamientos directos</h2><HeadToHead game={game} duel={d} setDuel={(x) => setD([team, x[1]])} onOpen={onOpen} fixed={team} /></>);
}

/** Paso de la Stellar Supercup: el partido, antes de la tarjeta del campeón. */
function SupercupMatch({ sc, cupChampion, onOpen }: { sc: NonNullable<SeasonView["snap"]["result"]["supercup"]>; cupChampion: string | undefined; onOpen: Open }): ReactNode {
  const viaCup = sc.opponent === cupChampion;
  return (<>
    <h2>Stellar Supercup · Final</h2>
    <MatchRow item={sc.tie} onOpen={onOpen} />
    <p className="help">
      {viaCup
        ? `Campeón de la liga (${sc.leagueChampion}) contra campeón de la Universal Cup (${sc.opponent}).`
        : `${sc.leagueChampion} ganó la liga y la copa, así que juega contra el subcampeón de la liga (${sc.opponent}).`}
      {" "}Partido único en campo neutral.
    </p>
  </>);
}

/* ---------------- Noticias ---------------- */
const NEWS_GROUPS: Array<[string, string, NewsItem["kind"][]]> = [
  ["all", "Todas", []],
  ["titles", "Títulos", ["triple", "double", "title", "streakTitle", "drought", "underdog"]],
  ["tiers", "Niveles", ["tier"]],
  ["records", "Marcas", ["record", "streak", "ranking", "best"]],
  ["drama", "Finales", ["drama"]],
];

/** Titular que lleva a la ficha del primer equipo que menciona. */
/** Resumen del calendario de reglas: "temporadas 1 a 7: v1 · desde la 8: v2". */
function rulesSummary(rules: Game["rules"]): string {
  return rules.map((e, i) => {
    const next = rules[i + 1];
    const span = next ? (next.from - 1 === e.from ? `Temporada ${e.from}` : `Temporadas ${e.from} a ${next.from - 1}`) : `Desde la temporada ${e.from}`;
    return `${span}: v${e.version}`;
  }).join(" · ");
}

function NewsRow({ n, onTeam }: { n: NewsItem; onTeam: OpenTeam }): ReactNode {
  const first = n.teams[0];
  return (
    <div className={`news ${first ? "click" : ""}`} onClick={() => first && onTeam(first)}>
      {n.teams.slice(0, 2).map((id) => <Badge key={id} id={id} />)}<span>{n.text}</span>
    </div>);
}

/** Paso final de la temporada: los titulares más importantes, en una sola pantalla. */
function NewsCard({ game, onTeam, go }: { game: Game; onTeam: OpenTeam; go: (tab: string) => void }): ReactNode {
  const items = newsOf(game.seasons, game.seasons.length - 1);
  const top = items.slice(0, 12);
  return (<>
    <h2>Noticias</h2>
    <div className="card">
      {top.length === 0 ? <p className="help">Una temporada tranquila: sin titulares.</p> : top.map((n, i) => <NewsRow key={i} n={n} onTeam={onTeam} />)}
      {items.length > top.length && <button className="back" style={{ marginTop: 8 }} onClick={() => { try { sessionStorage.setItem("universal-ui-datos", "news"); } catch { /* sin almacenamiento */ } go("datos"); }}>{items.length - top.length} {items.length - top.length === 1 ? "titular más" : "titulares más"} en Estadísticas › Noticias →</button>}
    </div>
  </>);
}

function NewsView({ game, onTeam }: { game: Game; onTeam: OpenTeam }): ReactNode {
  const [g, setG] = useState("all");
  const kinds = NEWS_GROUPS.find(([k]) => k === g)?.[2] ?? [];
  const seasons = game.seasons.map((v, i) => ({ v, i })).filter(({ v }) => {
    if (v !== game.current) return true;
    const nw = v.steps.findIndex((s) => s.card === "news");
    return game.finished || (nw >= 0 && game.done > nw);
  });
  if (seasons.length === 0) return <p className="help">Los titulares de cada temporada aparecen en su penúltimo paso, "Noticias de la temporada".</p>;
  return (<>
    <div className="chips">{NEWS_GROUPS.map(([k, l]) => <button key={k} className={`chip ${g === k ? "on" : ""}`} onClick={() => setG(k)}>{l}</button>)}</div>
    {[...seasons].reverse().map(({ v, i }) => {
      const list = newsOf(game.seasons, i).filter((n) => kinds.length === 0 || kinds.includes(n.kind));
      return list.length ? <div key={v.snap.result.season}><h2>Temporada {v.snap.result.season}</h2>{list.map((n, k) => <NewsRow key={k} n={n} onTeam={onTeam} />)}</div> : null;
    })}
  </>);
}

/* ---------------- Campeones: la lista de campeones de cada torneo, del más reciente al más antiguo ---------------- */
const CHAMP_COMPS: Array<[string, string]> = [["league", "Liga"], ["cup", "Copa"], ["trophy", "Trophy"], ["supercup", "Stellar"], ["shield:Spring", "Shield Pri"], ["shield:Summer", "Shield Ver"], ["shield:Autumn", "Shield Oto"], ["shield:Winter", "Shield Inv"]];

function ChampionsList({ closed, onOpen, onTeam }: { closed: SeasonView[]; onOpen: Open; onTeam: OpenTeam }): ReactNode {
  const [comp, setComp] = useState("league");
  const rows: Array<{ season: number; team: string; detail: string; final: TieRecord | null }> = [];
  for (const v of closed) {
    const r = v.snap.result;
    const tieText = (x: TieRecord): string => {
      const rival = x.winner === x.a ? x.b : x.a;
      const w = x.winner === x.a ? 0 : 1;
      const score = `${x.aggregate[w]}–${x.aggregate[1 - w]}`;
      const pen = x.decidedBy === "penalties" && x.shootout ? ` (${x.shootout[w]}-${x.shootout[1 - w]} pen.)` : "";
      return `${score}${pen} ante ${rival}`;
    };
    if (comp === "league") {
      const top = r.league?.tables[0]?.[0] as TableRow | undefined;
      if (top) rows.push({ season: r.season, team: top.team, detail: `${top.pts} pts · ${top.g}G ${top.e}E ${top.p}P`, final: null });
    } else if (comp === "cup") {
      const f = r.cup?.ties.find((x) => x.stage === "Final");
      if (r.cup && f) rows.push({ season: r.season, team: r.cup.champion, detail: tieText(f), final: f });
    } else if (comp === "trophy") {
      const f = r.trophy.ties.find((x) => x.stage === "Final");
      if (f) rows.push({ season: r.season, team: r.trophy.champion, detail: tieText(f), final: f });
    } else if (comp === "supercup") {
      if (r.supercup) rows.push({ season: r.season, team: r.supercup.champion, detail: tieText(r.supercup.tie), final: r.supercup.tie });
    } else {
      const s = r.shields.find((x) => x.house === comp.slice(7));
      if (s) rows.push({ season: r.season, team: s.champion, detail: tieText(s.final), final: s.final });
    }
  }
  rows.reverse();
  const count = new Map<string, number>();
  for (const x of rows) count.set(x.team, (count.get(x.team) ?? 0) + 1);
  const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
  return (<>
    <div className="chips" style={{ flexWrap: "wrap" }}>{CHAMP_COMPS.map(([k, l]) => <button key={k} className={`chip ${comp === k ? "on" : ""}`} onClick={() => setComp(k)}>{l}</button>)}</div>
    <h2>{competitionName(comp)}{comp === "league" ? " · nivel 1" : ""}</h2>
    {rows.length === 0 ? <p className="help">{comp === "league" || comp === "cup" ? "Empieza en la temporada 2." : comp === "supercup" ? "La Stellar Supercup existe desde las reglas v2, a partir de la temporada 2." : "Aparece al terminar la primera temporada."}</p> : (<>
      <p className="help">{rows.length} campeón{rows.length === 1 ? "" : "es"} · {count.size} distinto{count.size === 1 ? "" : "s"}{best && best[1] > 1 ? ` · más títulos: ${best[0]} (${best[1]})` : ""}</p>
      {rows.map((x) => (
        <div className="champ" key={x.season} onClick={() => (x.final ? onOpen(x.final) : onTeam(x.team))}>
          <span className="mute num">T{x.season}</span>
          <TeamName id={x.team} />
          <span className="mute detail">{x.detail}</span>
        </div>))}
    </>)}
  </>);
}

function FinalsView({ closed, onOpen }: { closed: SeasonView[]; onOpen: Open }): ReactNode {
  const [f, setF] = useState<"all" | "trophy" | "cup" | "shield" | "supercup">("all");
  if (closed.length === 0) return <p className="help">Aparece al terminar la primera temporada.</p>;
  const FILTERS: Array<["all" | "trophy" | "cup" | "shield" | "supercup", string]> = [["all", "Todas"], ["shield", "Shields"], ["trophy", "Trophy"], ["cup", "Copa"], ["supercup", "Stellar"]];
  const detail = (x: TieRecord): string => {
    const parts: string[] = [];
    if (x.legs.length > 1) parts.push(`Ida ${x.legs[0]![0]}–${x.legs[0]![1]} · Vuelta ${x.legs[1]![0]}–${x.legs[1]![1]}`);
    if (x.decidedBy === "penalties" && x.shootout) parts.push(`penales ${x.shootout[0]}–${x.shootout[1]}`);
    return parts.join(" · ");
  };
  const row = (label: string, x: TieRecord): ReactNode => (
    <div key={label + x.a}>
      <div className="mute" style={{ fontSize: 12, marginTop: 6 }}>{label}</div>
      <div className="match" onClick={() => onOpen(x)}>
        <div className="t" style={{ fontWeight: x.winner === x.a ? 700 : 400, opacity: x.winner === x.a ? 1 : 0.65 }}><Badge id={x.a} /><span>{x.a}</span><HouseMark id={x.a} /><Crown id={x.a} comp={x.competition} /></div>
        <div className="score num">{x.aggregate[0]} – {x.aggregate[1]}</div>
        <div className="t r" style={{ fontWeight: x.winner === x.b ? 700 : 400, opacity: x.winner === x.b ? 1 : 0.65 }}><Crown id={x.b} comp={x.competition} /><HouseMark id={x.b} /><span>{x.b}</span><Badge id={x.b} /></div>
      </div>
      {detail(x) && <div className="mute" style={{ fontSize: 11.5, textAlign: "center" }}>{detail(x)}</div>}
    </div>);
  return (<>
    <div className="chips">{FILTERS.map(([k, l]) => <button key={k} className={`chip ${f === k ? "on" : ""}`} onClick={() => setF(k)}>{l}</button>)}</div>
    {[...closed].reverse().map((v) => {
      const r = v.snap.result;
      const finals = (v: SeasonView["snap"]["result"]): ReactNode[] => {
        const out: ReactNode[] = [];
        if ((f === "all" || f === "shield")) for (const s of v.shields) out.push(row(`Shield de ${houseName(s.house)}`, s.final));
        if ((f === "all" || f === "trophy")) { const x = v.trophy.ties.find((t) => t.stage === "Final"); if (x) out.push(row("4 Seasons Trophy", x)); }
        if ((f === "all" || f === "cup") && v.cup) { const x = v.cup.ties.find((t) => t.stage === "Final"); if (x) out.push(row("Universal Cup", x)); }
        if ((f === "all" || f === "supercup") && v.supercup) out.push(row("Stellar Supercup", v.supercup.tie));
        return out;
      };
      const list = finals(r);
      return list.length ? <div key={r.season}><h2>Temporada {r.season}</h2>{list}</div> : null;
    })}
  </>);
}

function MarksView({ game, onOpen, onTeam, noShield, setNoShield }: { game: Game; onOpen: Open; onTeam: OpenTeam; noShield: boolean; setNoShield: (v: boolean) => void }): ReactNode {
  const m = marks(game, noShield);
  if (game.seasons.length === 1 && !game.finished) return <p className="help">Aparecen cuando se juegan partidos y se terminan temporadas.</p>;
  const streak = (x: { team: string; length: number; from: number; to: number }, unit: string): ReactNode => (
    <div className="row click" key={`${x.team}${x.from}`} onClick={() => onTeam(x.team)}>
      <TeamName id={x.team} /><span className="grow" /><span className="mute" style={{ fontSize: 12 }}>{x.from === x.to ? `Temp. ${x.from}` : `Temp. ${x.from}–${x.to}`}</span><b className="num">{x.length} {unit}</b>
    </div>);
  const games = (list: typeof m.biggestWins): ReactNode => list.map((g, i) => (
    <div key={i}><div className="mute" style={{ fontSize: 12, marginTop: 6 }}>Temporada {g.season} · {itemLabel(g.item)}</div>
      <div className="match" onClick={() => onOpen(g.item)}>
        <div className="t"><Badge id={g.home} /><span>{g.home}</span><HouseMark id={g.home} /><Crown id={g.home} comp={g.item.competition} /></div>
        <div className="score num">{g.gh} – {g.ga}</div>
        <div className="t r"><Crown id={g.away} comp={g.item.competition} /><HouseMark id={g.away} /><span>{g.away}</span><Badge id={g.away} /></div>
      </div></div>));
  return (<>
    <div className="chips"><button className={`chip x ${noShield ? "on" : ""}`} style={{ marginLeft: 0 }} onClick={() => setNoShield(!noShield)}>{noShield ? "✓ " : ""}Sin Shields</button></div>
    <h2>Mayores goleadas</h2>{games(m.biggestWins)}
    <h2>Partidos con más goles</h2>{games(m.mostGoals)}
    <h2>Más partidos sin perder</h2>{m.unbeaten.map((x) => streak(x, "partidos"))}
    <h2>Más victorias seguidas</h2>{m.wins.map((x) => streak(x, "victorias"))}
    <h2>Más derrotas seguidas</h2>{m.losses.map((x) => streak(x, "derrotas"))}
    <h2>Más títulos seguidos</h2>
    {m.titleStreaks.map((t) => t.best && <div className="row click" key={t.label} onClick={() => onTeam((t.best as { team: string }).team)}>
      <span className="grow mute">{t.label}</span><TeamName id={t.best.team} /><b className="num" style={{ minWidth: 28, textAlign: "right" }}>{t.best.length}</b></div>)}
    <h2>Mejores campañas de liga (nivel 1)</h2>
    {m.bestLeague.map((x, i) => <div className="row click" key={i} onClick={() => onTeam(x.team)}><TeamName id={x.team} /><span className="grow" /><span className="mute" style={{ fontSize: 12 }}>Temp. {x.season}</span><b className="num">{x.pts} pts</b></div>)}
    <h2>Temporadas con más puntos</h2>
    {m.bestSeasons.map((x, i) => <div className="row click" key={i} onClick={() => onTeam(x.team)}><TeamName id={x.team} /><span className="grow" /><span className="mute" style={{ fontSize: 12 }}>Temp. {x.season}</span><b className="num">{x.pts} pts</b></div>)}
    <p className="help">Cuenta cada partido de 90 minutos, también los de ida y vuelta. Las rachas siguen el orden del calendario entre todas las competiciones. Las temporadas con más puntos suman todas las competiciones.</p>
  </>);
}

function HouseFilter({ value, onChange, noShield, setNoShield }: { value: string; onChange: (h: string) => void; noShield?: boolean; setNoShield?: (v: boolean) => void }): ReactNode {
  return (
    <div className="chips">
      {["", ...HOUSES].map((h) => (
        <button key={h || "all"} className={`chip ${value === h ? "on" : ""}`} title={h ? houseName(h) : "Todas las casas"} onClick={() => onChange(h)}>
          {h && <i style={{ background: HOUSE_COLOR[h] }} />}{h ? houseName(h).slice(0, 3) : "Todas"}
        </button>
      ))}
      {setNoShield && <button className={`chip x ${noShield ? "on" : ""}`} onClick={() => setNoShield(!noShield)}>{noShield ? "✓ " : ""}Sin Shields</button>}
    </div>
  );
}

const winPct = (s: { g: number; pj: number }): string => (s.pj ? `${Math.round((s.g / s.pj) * 100)}%` : "–");
const dash = (n: number): string => (n ? String(n) : "·");

export function Data({ game, onOpen, onTeam }: P): ReactNode {
  const [tab, setTab] = useStored("datos", "ranking");
  const [house, setHouse] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [noShield, setNoShield] = useState(false);
  const [duel, setDuel] = useState<[string, string]>(["", ""]);
  const on: Record<CompKey, boolean> = { league: true, cup: true, shield: !noShield, trophy: true, supercup: true };
  const [sorts, setSorts] = useState<Record<string, { k: string; asc: boolean }>>({});
  const sortOf = (tb: string, def: string): { k: string; asc: boolean } => sorts[tb] ?? { k: def, asc: false };
  const SH = ({ tb, def, k, l }: { tb: string; def: string; k: string; l: string }): ReactNode => {
    const cur = sortOf(tb, def); const act = cur.k === k;
    return <th onClick={() => setSorts({ ...sorts, [tb]: { k, asc: act ? !cur.asc : false } })} style={{ cursor: "pointer", color: act ? "var(--ink)" : undefined, fontWeight: act ? 700 : undefined }}>{l}{act ? (cur.asc ? "▴" : "▾") : ""}</th>;
  };
  const by = <T,>(rows: T[], tb: string, def: string, get: (r: T, k: string) => number): T[] => {
    const { k, asc } = sortOf(tb, def);
    return [...rows].sort((a, b) => (asc ? 1 : -1) * (get(a, k) - get(b, k)));
  };
  const [tsort, setTsort] = useState<"total" | "league" | "cup" | "shield" | "trophy" | "supercup" | "fin">("total");
  const stats = allStats(game);
  const st = standings(game).filter((s) => !house || houseOf(s.id) === house);
  const closed = game.seasons.filter((v) => game.closedIn(v));
  const pts = game.current.snap.result.points;
  const tierNow = (id: string): number => game.current.snap.result.tiers.findIndex((t) => t.includes(id)) + 1;
  const list = [...stats.values()].filter((s) => !house || houseOf(s.id) === house);
  // Orden elegido por el usuario.
  const TABS: Array<[string, string]> = [["ranking", "Ranking"], ["titles", "Títulos"], ["champions", "Campeones"], ["houses", "Casas"], ["levels", "Niveles"], ["finals", "Finales"], ["record", "Récord"], ["season", "Temporada"], ["news", "Noticias"], ["history", "Historia"], ["marks", "Marcas"], ["h2h", "Cara a cara"]];
  const title = TABS.find(([k]) => k === tab)?.[1] ?? "";
  const needsHouse = tab !== "houses" && tab !== "history" && tab !== "finals" && tab !== "news" && tab !== "h2h" && tab !== "marks" && tab !== "champions";
  return (
    <section>
      <Title kicker="Estadísticas" title={tab === "ranking" ? "Ranking histórico" : tab === "levels" ? "Temporadas por nivel" : tab === "season" ? "Puntos de la temporada" : tab === "h2h" ? "Enfrentamientos directos" : tab === "marks" ? "Marcas del universo" : tab === "finals" ? "Historia de finales" : tab === "champions" ? "Campeones de cada torneo" : tab === "news" ? "Noticias del universo" : title} sub={`${closed.length} temporada${closed.length === 1 ? "" : "s"} terminada${closed.length === 1 ? "" : "s"}`} />
      <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={`tab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      {needsHouse && <HouseFilter value={house} onChange={setHouse} {...(tab === "titles" || tab === "record" ? { noShield, setNoShield } : {})} />}

      {tab === "ranking" && (closed.length === 0 ? <p className="help">Aparece al terminar la primera temporada.</p> : (<>
        <table><thead><tr><th /><th>EQUIPO</th><SH tb="ranking" def="ranking" k="tier" l="NIVEL" /><SH tb="ranking" def="ranking" k="last" l="ÚLT." /><SH tb="ranking" def="ranking" k="ranking" l="RANKING" /></tr></thead><tbody>
          {by(st, "ranking", "ranking", (r, k) => k === "tier" ? -tierNow(r.id) : k === "last" ? r.last : r.ranking).map((s, i) => (<tr key={s.id} className="click" onClick={() => onTeam(s.id)}><td className="num">{i + 1}</td><td><TeamName id={s.id} /></td><td className="num">{game.current.hasLeague || game.seasonNumber > 1 ? tierNow(s.id) : "–"}</td><td className="num">{s.last}</td><td className="num pts">{s.ranking.toFixed(1)}</td></tr>))}
        </tbody></table>
        <p className="help">Suma de las últimas 12 temporadas; cada una pesa 0,8 veces la siguiente más reciente.</p></>))}

      {tab === "titles" && (<>
        {(() => {
          const fin = (s: TeamStats): number => (on.cup ? s.finals.cup : 0) + (on.shield ? s.finals.shield : 0) + (on.trophy ? s.finals.trophy : 0) + (on.supercup ? s.finals.supercup : 0);
          const tot = (s: TeamStats): number => (["league", "cup", "shield", "trophy", "supercup"] as CompKey[]).reduce((n, k) => n + (on[k] ? s.titles[k] : 0), 0);
          const key = tsort !== "total" && tsort !== "fin" && !on[tsort] ? "total" : tsort;
          const val = (s: TeamStats): number => key === "total" ? tot(s) : key === "fin" ? fin(s) : s.titles[key];
          const rows = [...list].sort((a, b) => val(b) - val(a) || tot(b) - tot(a) || fin(b) - fin(a) || b.pts - a.pts);
          const H = ({ k, l }: { k: typeof tsort; l: string }): ReactNode => (
            <th onClick={() => setTsort(k)} style={{ cursor: "pointer", color: key === k ? "var(--ink)" : undefined, fontWeight: key === k ? 700 : undefined }}>{l}{key === k ? "▾" : ""}</th>);
          const C = (k: CompKey, l: string, s: TeamStats): ReactNode => (on[k] ? <td className="num">{dash(s.titles[k])}</td> : null);
          return (<table className="tight"><thead><tr><th /><th>EQUIPO</th>{on.league && <H k="league" l="LIGA" />}{on.cup && <H k="cup" l="COPA" />}{on.shield && <H k="shield" l="SHLD" />}{on.trophy && <H k="trophy" l="TRPH" />}{on.supercup && <H k="supercup" l="STL" />}<H k="total" l="TOTAL" /><H k="fin" l="FIN." /></tr></thead><tbody>
            {rows.map((s, i) => (
              <tr key={s.id} className="click" onClick={() => onTeam(s.id)}><td className="num">{i + 1}</td><td><TeamName id={s.id} /></td>
                {C("league", "", s)}{C("cup", "", s)}{C("shield", "", s)}{C("trophy", "", s)}{C("supercup", "", s)}
                <td className="num pts">{dash(tot(s))}</td><td className="num mute">{dash(fin(s))}</td></tr>))}
          </tbody></table>);
        })()}
        <p className="help">Toca el encabezado de una columna para ordenar por ella. LIGA: títulos del nivel 1. SHLD: Shields de casa. FIN.: finales perdidas en copa, Shield y Trophy.</p></>)}

      {tab === "levels" && (list.every((s) => s.tierSeasons.every((n) => n === 0)) ? <p className="help">Aparece al terminar la primera temporada de liga (la temporada 2).</p> : (<>
        {[0, 1, 2, 3].map((i) => {
          const top = Math.max(...list.map((s) => s.tierSeasons[i] as number));
          const who = list.filter((s) => s.tierSeasons[i] === top);
          return top > 0 && (<div className="row" key={i} style={{ display: "block", padding: "9px 0" }}>
            <div className="mute" style={{ fontSize: 13 }}>Más temporadas en el nivel {i + 1} · <b style={{ color: "var(--ink)" }}>{top}</b></div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 14px", marginTop: 3 }}>{who.slice(0, 4).map((s) => <TeamName key={s.id} id={s.id} onTeam={onTeam} />)}{who.length > 4 && <span className="mute">y {who.length - 4} más</span>}</div>
          </div>);
        })}
        <table><thead><tr><th /><th>EQUIPO</th><SH tb="levels" def="n1" k="n1" l="N1" /><SH tb="levels" def="n1" k="n2" l="N2" /><SH tb="levels" def="n1" k="n3" l="N3" /><SH tb="levels" def="n1" k="n4" l="N4" /><SH tb="levels" def="n1" k="now" l="HOY" /></tr></thead><tbody>
          {by(list, "levels", "n1", (s, k) => k === "now" ? -tierNow(s.id) : s.tierSeasons[Number(k.slice(1)) - 1] as number).map((s, i) => (
            <tr key={s.id} className="click" onClick={() => onTeam(s.id)}><td className="num">{i + 1}</td><td><TeamName id={s.id} /></td>{s.tierSeasons.map((n, j) => <td key={j} className="num">{n}</td>)}<td className="num">{tierNow(s.id) || "–"}</td></tr>
          ))}
        </tbody></table>
        <p className="help">Temporadas de liga jugadas en cada nivel. HOY es el nivel de la temporada actual. Toca una columna para ordenar.</p>
      </>))}

      {tab === "record" && (<>
        {(() => {
          const rec = (s: TeamStats): Record5 => { const r = { pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0 }; for (const k of ["league", "cup", "shield", "trophy", "supercup"] as CompKey[]) if (on[k]) for (const f of Object.keys(r) as Array<keyof Record5>) r[f] += s.recBy[k][f]; return r; };
          const rows = list.map((s) => ({ s, r: rec(s) }));
          return (<table><thead><tr><th /><th>EQUIPO</th>{([["pj", "PJ"], ["g", "G"], ["e", "E"], ["p", "P"], ["gf", "GF"], ["gc", "GC"], ["pv", "%V"]] as const).map(([k, l]) => <SH key={k} tb="record" def="pv" k={k} l={l} />)}</tr></thead><tbody>
            {by(rows, "record", "pv", (x, k) => k === "pv" ? x.r.g / Math.max(1, x.r.pj) : x.r[k as keyof Record5]).map(({ s, r }, i) => (
              <tr key={s.id} className="click" onClick={() => onTeam(s.id)}><td className="num">{i + 1}</td><td><TeamName id={s.id} /></td>
                <td className="num">{r.pj}</td><td className="num">{r.g}</td><td className="num">{r.e}</td><td className="num">{r.p}</td><td className="num">{r.gf}</td><td className="num">{r.gc}</td><td className="num pts">{winPct(r)}</td></tr>))}
          </tbody></table>);
        })()}
        <p className="help">Partidos de 90 minutos de las competiciones activadas. Los penales no cuentan como victoria.</p></>)}

      {tab === "houses" && (() => {
        const T = HOUSES.map((h) => ({ h, t: houseTotals(stats, h) }));
        const seasons = Math.max(1, closed.length);
        const rows: Array<[string, (t: TeamStats) => string]> = [
          ["Títulos de liga", (t) => String(t.titles.league)], ["Universal Cup", (t) => String(t.titles.cup)], ["Shields", (t) => String(t.titles.shield)], ["Trophy", (t) => String(t.titles.trophy)], ["Stellar Supercup", (t) => String(t.titles.supercup)],
          ["Total de títulos", (t) => String(t.titles.league + t.titles.cup + t.titles.shield + t.titles.trophy + t.titles.supercup)],
          ["Puntos por equipo y temporada", (t) => (t.pts / (8 * seasons)).toFixed(1)],
          ["Victorias", (t) => winPct(t.rec)], ["Goles a favor por partido", (t) => (t.rec.pj ? (t.rec.gf / t.rec.pj).toFixed(2) : "–")],
          ["Goles en contra por partido", (t) => (t.rec.pj ? (t.rec.gc / t.rec.pj).toFixed(2) : "–")],
          ["Temporadas en nivel 1", (t) => String(t.tierSeasons[0])], ["Temporadas en nivel 4", (t) => String(t.tierSeasons[3])],
          ["Ascensos", (t) => String(t.promotions)], ["Descensos", (t) => String(t.relegations)],
        ];
        const rank = standings(game);
        const avgRank = (h: string): string => { const xs = rank.filter((r) => houseOf(r.id) === h); return xs.length && closed.length ? (xs.reduce((a, r) => a + r.ranking, 0) / xs.length).toFixed(1) : "–"; };
        return (<>
          <HouseLegend />
          <table><thead><tr><th /><th /> {T.map(({ h }) => <th key={h} style={{ color: HOUSE_COLOR[h], fontWeight: 700 }}>{houseName(h).slice(0, 3).toUpperCase()}</th>)}</tr></thead><tbody>
            <tr><td /><td className="mute">Ranking histórico medio</td>{T.map(({ h }) => <td key={h} className="num">{avgRank(h)}</td>)}</tr>
            {rows.map(([l, f]) => (<tr key={l}><td /><td>{l}</td>{T.map(({ h, t }) => <td key={h} className="num">{closed.length || l === "Títulos de liga" ? f(t) : "–"}</td>)}</tr>))}
          </tbody></table>
          <h2>Cada casa</h2>
          {HOUSES.map((h) => (<div key={h}>
            <div className="row click" onClick={() => setOpen(open === h ? null : h)}><span className="dot" style={{ background: HOUSE_COLOR[h] }} /><b className="grow">{houseName(h)}</b><span className="mute">{open === h ? "ocultar" : "ver equipos"}</span></div>
            {open === h && (<div style={{ paddingBottom: 8 }}>
              {rank.filter((r) => houseOf(r.id) === h).map((r) => { const s = stats.get(r.id) as TeamStats; return (
                <div className="row click" key={r.id} onClick={() => onTeam(r.id)}><TeamName id={r.id} /><span className="grow" /><span className="mute num">{totalTitles(s)} títulos</span><b className="num" style={{ minWidth: 44, textAlign: "right" }}>{r.ranking.toFixed(1)}</b></div>); })}
              {closed.length > 0 && <><h2>Campeones del Shield de {houseName(h)}</h2>{[...closed].reverse().map((v) => { const sh = v.snap.result.shields.find((x) => x.house === h); return sh ? (<div className="row" key={v.snap.result.season}><span className="mute" style={{ width: 54 }}>Temp. {v.snap.result.season}</span><TeamName id={sh.champion} onTeam={onTeam} /></div>) : null; })}</>}
            </div>)}
          </div>))}
        </>);
      })()}

      {tab === "history" && (closed.length === 0 ? <p className="help">Aparece al terminar la primera temporada.</p> : [...closed].reverse().map((v) => (
        <div key={v.snap.result.season}><h2>Temporada {v.snap.result.season}</h2>
          {v.snap.result.shields.map((s) => (<div className="row" key={s.house}><span className="grow mute">Shield de {houseName(s.house)}</span><TeamName id={s.champion} onTeam={onTeam} /></div>))}
          <div className="row"><span className="grow mute">4 Seasons Trophy</span><TeamName id={v.snap.result.trophy.champion} onTeam={onTeam} /></div>
          {v.snap.result.league && v.snap.result.league.tables.map((t, i) => (<div className="row" key={i}><span className="grow mute">Liga · Nivel {i + 1}</span><TeamName id={(t[0] as TableRow).team} onTeam={onTeam} /></div>))}
          {v.snap.result.cup && <div className="row"><span className="grow mute">Universal Cup</span><TeamName id={v.snap.result.cup.champion} onTeam={onTeam} /></div>}
          {v.snap.result.supercup && <div className="row"><span className="grow mute">Stellar Supercup</span><TeamName id={v.snap.result.supercup.champion} onTeam={onTeam} /></div>}
        </div>)))}

      {tab === "news" && <NewsView game={game} onTeam={onTeam} />}
      {tab === "champions" && <ChampionsList closed={closed} onOpen={onOpen} onTeam={onTeam} />}
      {tab === "finals" && <FinalsView closed={closed} onOpen={onOpen} />}
      {tab === "marks" && <MarksView game={game} onOpen={onOpen} onTeam={onTeam} noShield={noShield} setNoShield={setNoShield} />}
      {tab === "h2h" && <HeadToHead game={game} duel={duel} setDuel={setDuel} onOpen={onOpen} noShield={noShield} setNoShield={setNoShield} />}

      {tab === "season" && (<table><thead><tr><th /><th>EQUIPO</th><SH tb="season" def="total" k="league" l="LIGA" /><SH tb="season" def="total" k="cup" l="COPA" /><SH tb="season" def="total" k="shield" l="SHLD" /><SH tb="season" def="total" k="trophy" l="TRPH" /><SH tb="season" def="total" k="total" l="TOTAL" /></tr></thead><tbody>
        {by(Object.entries(pts).filter(([id]) => !house || houseOf(id) === house), "season", "total", (e, k) => e[1][k as "total"]).map(([id, p], i) => (<tr key={id} className="click" onClick={() => onTeam(id)}><td className="num">{i + 1}</td><td><TeamName id={id} /></td><td className="num">{p.league}</td><td className="num">{p.cup}</td><td className="num">{p.shield}</td><td className="num">{p.trophy}</td><td className="num pts">{p.total}</td></tr>))}
      </tbody></table>)}
    </section>
  );
}

/* ---------------- Ajustes ---------------- */
/** Pregunta al servidor cuál es la última versión publicada y la compara con la instalada. */
async function checkUpdate(): Promise<string> {
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return "No se pudo consultar la versión publicada.";
    const latest = (await r.json() as { version: number }).version;
    if (latest > APP_VERSION) return `Hay una versión nueva (v${latest}). Toca «Actualizar la app» para instalarla.`;
    return `Ya tienes la última versión (v${APP_VERSION}).`;
  } catch { return "No se pudo consultar: ¿hay conexión?"; }
}

export function Settings({ game }: { game: Game }): ReactNode {
  const [news, setNews] = useState(false);
  const [upd, setUpd] = useState("");
  const [seed, setSeed] = useState("");
  const [eng, setEng] = useState<number>(CURRENT_ENGINE);
  const [askNew, setAskNew] = useState(false);
  const [xfer, setXfer] = useState<null | "export" | "import">(null);
  const [paste, setPaste] = useState("");
  const [sure, setSure] = useState(false);
  // Escape cierra los cuadros.
  useEffect(() => {
    if (!askNew && !xfer && !news) return;
    const f = (e: KeyboardEvent): void => { if (e.key === "Escape") { setAskNew(false); setXfer(null); setNews(false); } };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [askNew, xfer, news]);
  const [nextRules, setNextRules] = useState<number>(CURRENT_ENGINE);
  const [theme, setThemeState] = useState<Theme>(getTheme());
  const [msg, setMsg] = useState("");
  const [n, setN] = useState(10);
  return (
    <section data-seed={game.seed}>
      <Title kicker="Ajustes" title="Partida" sub={`Temporada ${game.seasonNumber} · reglas v${game.engine}`} />
      <p className="help">La partida se guarda sola en este navegador. Exporta una copia de vez en cuando por seguridad.</p>
      <h2>Simular de una vez</h2>
      <div className="btns"><button className="btn ghost" disabled={!!game.busy} onClick={() => game.playSeasons(1)}>1 temporada</button><button className="btn ghost" disabled={!!game.busy} onClick={() => game.playSeasons(5)}>5 temporadas</button><button className="btn ghost" disabled={!!game.busy} onClick={() => game.playSeasons(Math.max(1, n))}>{n} temporadas</button></div>
      <input type="number" min={1} max={200} value={n} onChange={(e) => setN(Number(e.target.value))} />
      <h2>Nueva partida</h2>
      <p className="help">Borra la partida actual y empieza otra. Puedes elegir la semilla y las reglas.</p>
      <div className="btns"><button className="btn" disabled={!!game.busy} onClick={() => { setSure(false); setAskNew(true); }}>Nueva partida…</button></div>
      {askNew && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Nueva partida" onClick={() => setAskNew(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Nueva partida</h2>
            <details><summary className="mute" style={{ cursor: "pointer", fontSize: 13, margin: "4px 0" }}>Avanzado</summary>
              <input placeholder="Semilla (opcional)" aria-label="Semilla" value={seed} onChange={(e) => setSeed(e.target.value)} />
              <p className="help">Con la misma semilla y las mismas reglas el universo sale idéntico. Si la dejas vacía se elige una sola.</p>
            </details>
            <select value={eng} onChange={(e) => setEng(Number(e.target.value))} aria-label="Reglas de la partida nueva">
              {Object.entries(ENGINE_LABELS).reverse().map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {sure
              ? <p className="help"><b>¿Seguro que quieres empezar una partida nueva?</b> Se perderá la partida actual ({game.seasons.length} {game.seasons.length === 1 ? "temporada" : "temporadas"}, semilla {game.seed}). Si la quieres conservar, guarda un archivo antes.</p>
              : <p className="help">Se reemplazará la partida actual.</p>}
            <div className="btns">
              <button className="btn ghost" onClick={() => (sure ? setSure(false) : setAskNew(false))}>{sure ? "Volver" : "Cancelar"}</button>
              {sure
                ? <button className="btn" onClick={() => { game.restart(seed.trim() || undefined, eng); setAskNew(false); setSure(false); setMsg("Partida nueva."); }}>Sí, empezar de cero</button>
                : <button className="btn" onClick={() => setSure(true)}>Continuar</button>}
            </div>
          </div>
        </div>
      )}
      <h2>Reglas de la competición</h2>
      <p className="help">{rulesSummary(game.rules)}</p>
      <select value={nextRules} onChange={(e) => setNextRules(Number(e.target.value))} aria-label="Reglas desde la próxima temporada" disabled={!!game.busy}>
        {Object.entries(ENGINE_LABELS).reverse().map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <div className="btns"><button className="btn ghost" disabled={!!game.busy || nextRules === game.nextEngine} onClick={() => { game.changeRules(nextRules); setMsg(`Desde la temporada ${game.seasonNumber + 1} regirán las reglas v${nextRules}. Lo ya jugado no cambia.`); }}>Aplicar desde la temporada {game.seasonNumber + 1}</button></div>
      <h2>Apariencia</h2>
      <div className="btns" role="group" aria-label="Apariencia">
        {([["auto", "Automático"], ["light", "Claro"], ["dark", "Oscuro"]] as Array<[Theme, string]>).map(([k, l]) => (
          <button key={k} className={`btn ${theme === k ? "" : "ghost"}`} aria-pressed={theme === k} onClick={() => { setTheme(k); setThemeState(k); }}>{l}</button>
        ))}
      </div>
      <p className="help">Automático sigue el modo claro u oscuro del teléfono.</p>
      <h2>Aplicación</h2>
      <p className="help"><b>Versión {APP_VERSION}</b>{CHANGES[0] ? ` · ${CHANGES[0].date}` : ""}</p>
      <div className="btns">
        <button className="btn ghost" onClick={() => setNews(true)}>Novedades</button>
        {location.protocol.startsWith("http") && <button className="btn ghost" onClick={() => { setUpd("Buscando…"); void checkUpdate().then(setUpd); }}>Buscar actualización</button>}
      </div>
      {upd && <p className="help" role="status">{upd}</p>}
      {news && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Novedades" onClick={() => setNews(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Novedades</h2>
            <div style={{ maxHeight: "60vh", overflowY: "auto" }}>
              {CHANGES.slice(0, 20).map((c) => (<div key={c.n} style={{ marginBottom: 10 }}>
                <div><b>v{c.n}</b> <span className="mute" style={{ fontSize: 12 }}>{c.date}</span></div>
                <div style={{ fontSize: 14 }}>{c.title}</div>
                {c.items.map((it, i) => <div key={i} className="mute" style={{ fontSize: 12.5 }}>· {it}</div>)}
              </div>))}
            </div>
            <div className="btns"><button className="btn" onClick={() => setNews(false)}>Cerrar</button></div>
          </div>
        </div>
      )}
      <p className="help">Si ves una versión vieja de la app, esto borra la copia guardada y descarga la última. Tu partida no se toca.</p>
      <div className="btns"><button className="btn ghost" onClick={() => {
        void (async () => {
          try {
            for (const r of await (navigator.serviceWorker?.getRegistrations() ?? [])) await r.unregister();
            for (const k of await (globalThis.caches?.keys() ?? [])) await caches.delete(k);
          } catch { /* sin service worker */ }
          location.reload();
        })();
      }}>Actualizar la app</button></div>
      <h2>Exportar e importar</h2>
      <p className="help">Guarda tu partida para no perderla, o recupérala desde un archivo o un texto. El archivo incluye todo: no necesitas apuntar nada más.</p>
      <p className="help"><b>{game.backup ? `Última copia: ${game.backup.date}${game.seasonsSinceBackup ? ` · hace ${game.seasonsSinceBackup} ${game.seasonsSinceBackup === 1 ? "temporada" : "temporadas"}` : " · al día"}` : "Esta partida todavía no se ha exportado."}</b></p>
      <div className="btns">
        <button className="btn ghost" onClick={() => setXfer("export")}>Exportar</button>
        <button className="btn ghost" disabled={!!game.busy} onClick={() => { setPaste(""); setXfer("import"); }}>Importar</button>
      </div>
      {xfer && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={xfer === "export" ? "Exportar partida" : "Importar partida"} onClick={() => setXfer(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            {xfer === "export" ? (<>
              <h2>Exportar partida</h2>
              <p className="help">Elige cómo quieres sacar tu partida.</p>
              <div className="btns">
                <button className="btn ghost" onClick={() => { game.saveFile(); setMsg("Archivo guardado (revisa Descargas)."); setXfer(null); }}>Guardar archivo</button>
                <button className="btn ghost" onClick={() => { game.copyText().then(() => setMsg("Partida copiada al portapapeles."), () => setMsg("No se pudo copiar; usa Guardar archivo.")); setXfer(null); }}>Copiar texto</button>
              </div>
              <div className="btns"><button className="btn ghost" onClick={() => setXfer(null)}>Cerrar</button></div>
            </>) : (<>
              <h2>Importar partida</h2>
              <p className="help"><b>Reemplaza la partida actual.</b> Si la quieres conservar, expórtala antes.</p>
              <label className="btn ghost" style={{ cursor: "pointer", textAlign: "center", display: "block" }}>Elegir archivo
                <input type="file" accept=".json,application/json" style={{ display: "none" }} onChange={(e) => {
                  const f = e.target.files?.[0]; e.target.value = "";
                  if (!f) return;
                  void f.text().then((tx) => { try { game.import(tx); setMsg("Partida cargada desde el archivo."); setXfer(null); } catch { setMsg("Archivo no válido."); setXfer(null); } });
                }} />
              </label>
              <p className="help">o pega el texto de una partida exportada:</p>
              <textarea rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Texto de la partida" aria-label="Texto de la partida" />
              <div className="btns">
                <button className="btn ghost" onClick={() => setXfer(null)}>Cancelar</button>
                <button className="btn" disabled={!paste.trim()} onClick={() => { try { game.import(paste.trim()); setMsg("Partida importada."); } catch { setMsg("Texto no válido."); } setXfer(null); }}>Importar texto</button>
              </div>
            </>)}
          </div>
        </div>
      )}
      {msg && <p className="help">{msg}</p>}
    </section>
  );
}

/* ---------------- Partido ---------------- */
export function MatchScreen({ game, item, onTeam, onClose }: { game: Game; item: MatchRecord | TieRecord; onTeam: OpenTeam; onClose: () => void }): ReactNode {
  const v: SeasonView = game.seasons.find((s) => s.stepOf.has(item)) ?? game.current;
  const team = (id: string) => ({ id, skills: v.snap.skills[id]!, morale: v.snap.morale[id] ?? 0 });
  const tie = isTie(item);
  // El partido se reproduce con las reglas de la temporada en que se jugó, no con las de ahora.
  const legs = withEngine(versionAt(game.rules, v.snap.result.season), () => tie
    ? (() => { const r = replayTie(item, team); return "legs" in r ? [{ home: item.a, away: item.b, m: r.legs[0], flip: false }, { home: item.b, away: item.a, m: r.legs[1], flip: true }] : [{ home: item.a, away: item.b, m: r.match, flip: false }]; })()
    : [{ home: item.home, away: item.away, m: replayMatch(item, team), flip: false }]);
  return (
    <section>
      <button className="back" onClick={onClose}>← Volver</button>
      <h1>{itemLabel(item)}</h1>
      {legs.map((leg, li) => {
        const g = leg.flip ? [leg.m.goals[1], leg.m.goals[0]] : [leg.m.goals[0], leg.m.goals[1]];
        const s = <T extends [number, number]>(x: T): number[] => (leg.flip ? [x[1], x[0]] : [x[0], x[1]]);
        const poss = s(leg.m.possession); const tot = poss[0]! + poss[1]!;
        const ev = leg.m.events.filter((e) => e.type !== "chance");
        const side = (e: { team: 0 | 1 }): string => ((leg.flip ? 1 - e.team : e.team) === 0 ? leg.home : leg.away);
        return (
          <div key={li}>
            {legs.length > 1 && <h2>{li === 0 ? "Partido de ida" : "Partido de vuelta"}</h2>}
            <div className="match" style={{ cursor: "default" }}>
              <div className="t" onClick={() => onTeam(leg.home)}><Badge id={leg.home} /><span>{leg.home}</span><Crown id={leg.home} comp={item.competition} /></div>
              <div className="score num" style={{ fontSize: 24 }}>{g[0]} – {g[1]}</div>
              <div className="t r" onClick={() => onTeam(leg.away)}><Crown id={leg.away} comp={item.competition} /><span>{leg.away}</span><Badge id={leg.away} /></div>
            </div>
            <div className="stat"><span>{pct((poss[0]! / tot) * 100)}</span><span className="mute">Posesión</span><span>{pct((poss[1]! / tot) * 100)}</span></div>
            <div className="stat"><span>{s(leg.m.chances)[0]}</span><span className="mute">Ocasiones</span><span>{s(leg.m.chances)[1]}</span></div>
            <div className="stat"><span>{s(leg.m.penalties)[0]}</span><span className="mute">Penales</span><span>{s(leg.m.penalties)[1]}</span></div>
            <div className="stat"><span>{s(leg.m.yellows)[0]}</span><span className="mute">Amarillas</span><span>{s(leg.m.yellows)[1]}</span></div>
            <div className="stat"><span>{s(leg.m.reds)[0]}</span><span className="mute">Rojas</span><span>{s(leg.m.reds)[1]}</span></div>
            <h2>Relato</h2>
            {ev.length ? ev.map((e, i) => (<div className="ev" key={i}><b className="num">{e.minute}'</b><span>{{ goal: "Gol", penalty_goal: "Penal convertido", penalty_miss: "Penal fallado", yellow: "Amarilla", red: "Roja", chance: "" }[e.type]} · {side(e)}</span></div>)) : <p className="help">Sin sucesos.</p>}
          </div>);
      })}
      {tie && (<>
        <h2>Global</h2>
        <div className="kv"><span>{item.a}</span><b className="num">{item.aggregate[0]}</b></div>
        <div className="kv"><span>{item.b}</span><b className="num">{item.aggregate[1]}</b></div>
        <div className="kv"><span>Pasa</span><b><TeamName id={item.winner} onTeam={onTeam} /></b></div>
        {item.decidedBy === "penalties" && item.shootout && <div className="kv"><span>Penales</span><b className="num">{item.shootout[0]} – {item.shootout[1]}</b></div>}
      </>)}
    </section>
  );
}

function TeamStatsBlock({ s, rankPos }: { s: TeamStats; rankPos: number }): ReactNode {
  const fin = s.finals.cup + s.finals.shield + s.finals.trophy + s.finals.supercup;
  const rows: Array<[string, string]> = [
    ["Ranking histórico", `${rankPos}.º`],
    ...(defending(s.id).length ? [["Campeón anterior de", defending(s.id).join(", ")] as [string, string]] : []),
    ["Títulos de liga (nivel 1)", String(s.titles.league)],
    ["Títulos en niveles 2, 3 y 4", `${s.titles.tier2} · ${s.titles.tier3} · ${s.titles.tier4}`],
    ["Universal Cup", String(s.titles.cup)],
    ["Shield de su casa", String(s.titles.shield)],
    ["4 Seasons Trophy", String(s.titles.trophy)],
    ["Stellar Supercup", String(s.titles.supercup)],
    ["Finales perdidas", String(fin)],
    ["Mejor puesto en liga", s.bestLeague ? `${s.bestLeague.pos}.º del nivel ${s.bestLeague.tier}` : "–"],
    ["Temporadas por nivel (1 · 2 · 3 · 4)", s.tierSeasons.join(" · ")],
    ["Ascensos · descensos", `${s.promotions} · ${s.relegations}`],
    ["Partidos G · E · P", `${s.rec.g} · ${s.rec.e} · ${s.rec.p}  (${winPct(s.rec)})`],
    ["Goles a favor · en contra", `${s.rec.gf} · ${s.rec.gc}`],
    ["Tandas de penales ganadas · perdidas", `${s.pens.w} · ${s.pens.l}`],
    ["Puntos por temporada (media · mejor)", s.seasons ? `${(s.pts / s.seasons).toFixed(1)} · ${s.bestPts}` : "–"],
  ];
  return <>{rows.map(([k, v]) => <div className="kv" key={k}><span>{k}</span><b className="num">{v}</b></div>)}</>;
}

function TeamSeasons({ s }: { s: TeamStats }): ReactNode {
  if (!s.history.length) return null;
  return (<>
    <h2>Temporada por temporada</h2>
    <table><thead><tr><th>TEMP.</th><th>NIVEL</th><th>PUESTO</th><th>PUNTOS</th></tr></thead><tbody>
      {[...s.history].reverse().slice(0, 20).map((h) => (<tr key={h.season}><td className="num" style={{ color: "inherit", textAlign: "left" }}>{h.season}</td><td className="num">{h.tier ?? "–"}</td><td className="num">{h.pos ? `${h.pos}.º` : "–"}</td><td className="num pts">{h.points}</td></tr>))}
    </tbody></table>
  </>);
}

/* ---------------- Detalle de cada competición (se usa en Copas e Inicio) ---------------- */
type D = { game: Game; onOpen: Open; view?: SeasonView };
const revealedTies = (game: Game, v: SeasonView, list: TieRecord[]) => list.filter((t) => game.revealed(v, t));

export function CupDetail({ game, onOpen, view }: D): ReactNode {
  const v = view ?? game.current; const r = v.snap.result;
  if (!v.hasLeague || !r.cup) return <p className="help">La copa empieza en la temporada 2.</p>;
  const rounds = ["R32", "R16", "QF", "SF", "Final"].map((round) => {
    const list = revealedTies(game, v, r.cup!.ties.filter((t) => t.stage === round));
    return list.length ? (<div key={round}><h2>{{ R32: "Primera ronda", R16: "Octavos", QF: "Cuartos", SF: "Semifinales", Final: "Final" }[round]}</h2>{list.map((t, i) => <MatchRow key={i} item={t} onOpen={onOpen} />)}</div>) : null;
  });
  const fin = r.cup.ties.find((t) => t.stage === "Final");
  const champ = fin && game.revealed(v, fin) ? <div className="row" style={{ marginTop: 10 }}><b className="grow">Campeón de la Universal Cup</b><TeamName id={fin.winner} /></div> : null;
  return rounds.some(Boolean) ? <>{champ}{[...rounds].reverse()}</> : <p className="help">La copa se juega después de las 14 jornadas de liga.</p>;
}

export function ShieldDetail({ game, onOpen, onTeam, house, setHouse, view }: D & { onTeam: OpenTeam; house: string; setHouse: (h: string) => void }): ReactNode {
  const v = view ?? game.current; const shields = v.snap.result.shields;
  const started = v.steps.findIndex((x) => x.group === "Shields") < game.doneIn(v);
  const finals = shields.filter((s) => game.revealed(v, s.final));
  return (<>
    {finals.length > 0 && (<>
      <h2>Finales de casa</h2>
      {finals.map((s) => (<div key={s.house}>
        <div className="mute" style={{ fontSize: 12, marginTop: 6 }}>Shield de {houseName(s.house)}</div>
        <MatchRow item={s.final} onOpen={onOpen} />
        <div className="row"><span className="grow">Campeón</span><TeamName id={s.champion} onTeam={onTeam} /></div>
      </div>))}
    </>)}
    <h2>Fase de grupos</h2>
    <div className="tabs">{HOUSES.map((h) => <button key={h} className={`tab ${h === house ? "on" : ""}`} onClick={() => setHouse(h)}>{houseName(h)}</button>)}</div>
    {started ? [0, 1].map((gi) => (<div key={gi}><div className="mute" style={{ fontSize: 12, marginTop: 8 }}>Grupo {gi + 1}</div><GroupTable rows={groupTable(game, v, house, gi)} onTeam={onTeam} comp={`shield:${house}`} /></div>)) : <p className="help">Los Shields se juegan después de la copa.</p>}
  </>);
}

export function TrophyDetail({ game, onOpen, view }: D): ReactNode {
  const v = view ?? game.current;
  const tr = v.snap.result.trophy;
  const semis = revealedTies(game, v, tr.ties.filter((t) => t.stage !== "Final"));
  const fin = revealedTies(game, v, tr.ties.filter((t) => t.stage === "Final"));
  if (!semis.length) return <p className="help">El Trophy se juega cuando terminan los 4 Shields.</p>;
  return (<>
    {fin.length > 0 && (<>
      <h2>Final</h2>{fin.map((t, i) => <MatchRow key={i} item={t} onOpen={onOpen} />)}
      <div className="row"><b className="grow">Campeón del 4 Seasons Trophy</b><TeamName id={fin[0]!.winner} /></div>
    </>)}
    <h2>Semifinales</h2>{semis.map((t, i) => <MatchRow key={i} item={t} onOpen={onOpen} />)}
    <p className="help">Partido único en campo neutral. Si empata, se define por penales.</p>
  </>);
}

/* ---------------- Evolución del equipo temporada a temporada ---------------- */
interface Tick { v: number; label: string }
function Trajectory({ title, seasons, values, min, max, better, ticks, note, colors, legend }: {
  colors?: Array<string | null>; legend?: Array<[string, string]>;
  title: string; seasons: number[]; values: Array<number | null>; min: number; max: number; better: "low" | "high"; ticks: Tick[]; note?: string;
}): ReactNode {
  const L = 62, W = 340, H = 118, R = 8;
  const n = seasons.length;
  const x = (i: number) => L + (n <= 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
  const y = (v: number) => 8 + (better === "low" ? (v - min) / (max - min) : (max - v) / (max - min)) * (H - 16);
  const segs: Array<Array<[number, number, number]>> = [[]];
  values.forEach((v, i) => { if (v === null) { if (segs[segs.length - 1]!.length) segs.push([]); } else segs[segs.length - 1]!.push([x(i), y(v), v]); });
  const step = Math.max(1, Math.ceil(n / 8));
  return (<>
    <h2>{title}</h2>
    <svg viewBox={`0 0 ${W} ${H + 18}`} width="100%" style={{ display: "block" }}>
      {ticks.map((t) => (<g key={t.v}><line x1={L} x2={W - R} y1={y(t.v)} y2={y(t.v)} stroke="var(--line)" /><text x={L - 6} y={y(t.v) + 3.5} textAnchor="end" fontSize="9.5" fill="var(--mute)">{t.label}</text></g>))}
      {seasons.map((s, i) => (i % step === 0 || i === n - 1) && <text key={s} x={x(i)} y={H + 12} textAnchor="middle" fontSize="9.5" fill="var(--mute)">{s}</text>)}
      {segs.map((sg, k) => sg.length > 1 && <polyline key={k} points={sg.map((p) => `${p[0]},${p[1]}`).join(" ")} fill="none" stroke="var(--ink)" strokeWidth="1.4" />)}
      {values.map((v, i) => v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={colors?.[i] ? 4.5 : 3} fill={colors?.[i] ?? "var(--ink)"} stroke={colors?.[i] ? "var(--bg)" : "none"} strokeWidth="1" />)}
    </svg>
    {legend && <div className="help" style={{ display: "flex", gap: 14, flexWrap: "wrap", margin: "2px 0" }}>{legend.map(([c, l]) => <span key={l}><b style={{ color: c }}>●</b> {l}</span>)}</div>}
    {note && <div className="help">{note}</div>}
  </>);
}

function TeamCharts({ s }: { s: TeamStats }): ReactNode {
  const live = s.live;
  if (!s.history.length && !live) return <><h2>Evolución</h2><p className="help">Aparece al terminar la primera temporada.</p></>;
  const GOLD = "#D9A400", UP = "#2E9E5B", DOWN = "#D64545";
  const lvl = (pts: number | null, map: number[]) => (pts === null ? null : Math.max(0, map.indexOf(pts)));
  type Row = { season: number; tier: number | null; pos: number | null; next: number | null; cup: number | null; shield: number | null; trophy: number | null; rank: number };
  const done: Row[] = s.history;
  /** Temporadas cerradas, más la que está en curso si el torneo de esa gráfica ya terminó (si no, no se muestra). */
  const rowsFor = (liveReady: (l: NonNullable<TeamStats["live"]>) => boolean): Row[] => (live && liveReady(live) ? [...done, { ...live, rank: 0 }] : done);
  const seasonsOf = (rows: Row[]): number[] => rows.map((h) => h.season);
  const closedOnly = done;
  const lg = rowsFor((l) => l.pos !== null), cp = rowsFor((l) => l.cup !== null), sh = rowsFor((l) => l.shield !== null), tr = rowsFor((l) => l.trophy !== null);
  return (<>
    {closedOnly.length > 0 && <Trajectory title="Ranking histórico · puesto entre los 32" seasons={seasonsOf(closedOnly)} min={1} max={32} better="low"
      values={closedOnly.map((h) => h.rank)}
      ticks={[{ v: 1, label: "1.º" }, { v: 8, label: "8.º" }, { v: 16, label: "16.º" }, { v: 24, label: "24.º" }, { v: 32, label: "32.º" }]}
      note="Posición al cierre de cada temporada, según los puntos de las últimas 12 temporadas (cada una pesa 0,8 veces la siguiente más reciente)." />}
    <Trajectory title="Liga · puesto entre los 32" seasons={seasonsOf(lg)} min={1} max={32} better="low"
      values={lg.map((h) => (h.tier && h.pos ? (h.tier - 1) * 8 + h.pos : null))}
      colors={lg.map((h) => (!h.tier || !h.pos ? null : h.pos === 1 ? GOLD : h.next && h.next < h.tier ? UP : h.next && h.next > h.tier ? DOWN : null))}
      legend={[[GOLD, "Campeón de su nivel"], [UP, "Ascenso"], [DOWN, "Descenso"]]}
      ticks={[{ v: 1, label: "1.º" }, { v: 8, label: "8.º · N1" }, { v: 16, label: "16.º · N2" }, { v: 24, label: "24.º · N3" }, { v: 32, label: "32.º · N4" }]}
      note="Puesto general: los 8 del nivel 1 ocupan del 1.º al 8.º, los del nivel 2 del 9.º al 16.º, y así. La temporada 1 no tiene liga." />
    <Trajectory title="Universal Cup · ronda alcanzada" seasons={seasonsOf(cp)} min={0} max={5} better="high"
      values={cp.map((h) => lvl(h.cup !== null && h.cup >= 27 ? 30 : h.cup, [0, 4, 10, 16, 22, 30]))}
      colors={cp.map((h) => (h.cup !== null && h.cup >= 27 ? GOLD : null))}
      ticks={[{ v: 5, label: "Campeón" }, { v: 4, label: "Final" }, { v: 3, label: "Semis" }, { v: 2, label: "Cuartos" }, { v: 1, label: "Octavos" }, { v: 0, label: "1.ª ronda" }]} />
    <Trajectory title="Shield de su casa · resultado" seasons={seasonsOf(sh)} min={0} max={4} better="high"
      values={sh.map((h) => lvl(h.shield, [0, 2, 4, 7, 10]))}
      colors={sh.map((h) => (h.shield === 10 ? GOLD : null))}
      ticks={[{ v: 4, label: "Campeón" }, { v: 3, label: "Finalista" }, { v: 2, label: "2.º grupo" }, { v: 1, label: "3.º grupo" }, { v: 0, label: "4.º grupo" }]} />
    <Trajectory title="4 Seasons Trophy · ronda alcanzada" seasons={seasonsOf(tr)} min={0} max={3} better="high"
      values={tr.map((h) => lvl(h.trophy, [0, 2, 3, 5]))}
      colors={tr.map((h) => (h.trophy === 5 ? GOLD : null))}
      ticks={[{ v: 3, label: "Campeón" }, { v: 2, label: "Final" }, { v: 1, label: "Semis" }, { v: 0, label: "No jugó" }]} />
  </>);
}
