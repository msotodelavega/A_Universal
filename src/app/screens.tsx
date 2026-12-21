import { useState, type ReactNode } from "react";
import { SKILL_KEYS } from "../engine/index";
import { replayMatch, replayTie } from "../competitions/replay";
import type { MatchRecord, TableRow, TieRecord } from "../competitions/types";
import { TEAMS } from "../data/teams";
import { UNIVERSE_TEAMS } from "../evolution/universe";
import { powerAt } from "../evolution/inversion";
import { Badge, MatchRow, TeamName, Title, itemLabel, type Open, type OpenTeam } from "./components";
import { HOUSES, TEAM_BY_ID, groupTable, isTie, leagueTable, standings, teamMatches } from "./derive";
import type { Game, SeasonView } from "./game";

const SKILL_NAME = { por: "Portería", mar: "Marcación", pre: "Presión", cre: "Creación", def: "Definición" } as const;
const pct = (x: number) => `${Math.round(x)}%`;

interface P { game: Game; onOpen: Open; onTeam: OpenTeam; go: (tab: string) => void }

/* ---------------- Inicio ---------------- */
export function Home({ game, onOpen, onTeam, go }: P): ReactNode {
  const v = game.current;
  const r = v.snap.result;
  const step = v.steps[Math.min(game.done, v.steps.length - 1)] as { label: string; group: string };
  const last = game.done > 0 ? v.steps[game.done - 1] : undefined;
  const lastItems = [...v.stepOf.entries()].filter(([, s]) => s === game.done - 1).map(([m]) => m).slice(0, 8);
  const table = (t: number) => (v.hasLeague ? leagueTable(game, v, t) : []);
  return (
    <section>
      <Title kicker={`Temporada ${game.seasonNumber}`} title={game.finished ? "Temporada terminada" : step.label}
        sub={game.finished ? "Se jugaron todas las competiciones" : `${step.group} · paso ${game.done + 1} de ${v.steps.length}`} />
      <div className="bar"><i style={{ width: `${game.progress * 100}%` }} /></div>
      <div className="btns">
        {game.finished ? (
          <button className="btn" onClick={() => game.nextSeason()}>Empezar la temporada {game.seasonNumber + 1}</button>
        ) : (<>
          <button className="btn" onClick={() => game.advance()}>Simular siguiente paso</button>
          <button className="btn ghost" onClick={() => game.finishSeason()}>Terminar temporada</button>
        </>)}
      </div>
      {!v.hasLeague && <p className="help">La temporada 1 es la fundacional: solo se juegan los Shields y el 4 Seasons Trophy. Con sus resultados se arma la pirámide de la Universal League, que empieza en la temporada 2.</p>}

      {game.finished && (<>
        <h2>Campeones</h2>
        {r.league && r.league.tables.map((t, i) => (
          <div className="row" key={i}><span className="grow">Universal League · Nivel {i + 1}</span><TeamName id={(t[0] as TableRow).team} onTeam={onTeam} /></div>
        ))}
        {r.cup && <div className="row"><span className="grow">Universal Cup</span><TeamName id={r.cup.champion} onTeam={onTeam} /></div>}
        {r.shields.map((s) => (<div className="row" key={s.house}><span className="grow">{s.house} Shield</span><TeamName id={s.champion} onTeam={onTeam} /></div>))}
        <div className="row"><span className="grow">4 Seasons Trophy</span><TeamName id={r.trophy.champion} onTeam={onTeam} /></div>
      </>)}

      {v.hasLeague && !game.finished && (<>
        <h2>Líderes de la liga</h2>
        {[0, 1, 2, 3].map((t) => { const row = table(t)[0]; return row && row.pj > 0 ? (
          <div className="row" key={t}><TeamName id={row.team} onTeam={onTeam} /><span className="grow" /><span className="mute">Nivel {t + 1}</span><b className="num">{row.pts}</b></div>) : null; })}
      </>)}

      {last && lastItems.length > 0 && (<>
        <h2>{last.group} · {last.label}</h2>
        {lastItems.map((m, i) => <MatchRow key={i} item={m} onOpen={onOpen} />)}
        {[...v.stepOf.values()].filter((s) => s === game.done - 1).length > 8 && <button className="back" onClick={() => go(v.hasLeague && game.done <= 14 ? "liga" : "copas")}>Ver todos →</button>}
      </>)}
    </section>
  );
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
              <td className="num">{i + 1}</td><td><span className="team"><Badge id={r.team} />{r.team}</span></td>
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
  const v = game.current;
  if (!v.hasLeague) {
    return (<section><Title kicker="Universal League" title="Empieza en la temporada 2" sub="Los Shields de la temporada 1 arman la pirámide." />
      {game.finished && v.snap.result.tiers.map((t, i) => (<div key={i}><h2>Nivel {i + 1} inicial</h2>{t.map((id) => <div className="row" key={id}><TeamName id={id} onTeam={onTeam} /></div>)}</div>))}
      {!game.finished && <p className="help">Termina la temporada para ver los 4 niveles iniciales.</p>}</section>);
  }
  const rows = leagueTable(game, v, tier);
  const played = Math.min(14, Math.max(0, game.done));
  const jornada = jr ?? Math.max(1, Math.min(14, played));
  const matches = (v.snap.result.league?.matches ?? []).filter((m) => m.stage === `N${tier + 1}-J${jornada}` && game.revealed(v, m));
  return (
    <section>
      <Title kicker="Universal League" title={`Temporada ${game.seasonNumber}`} sub={`${played} de 14 jornadas`} />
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
  const [tab, setTab] = useState(game.current.hasLeague ? "cup" : "shield");
  const [house, setHouse] = useState<string>("Spring");
  const v = game.current;
  const r = v.snap.result;
  const ties = (list: TieRecord[]) => list.filter((t) => game.revealed(v, t));
  const shield = r.shields.find((s) => s.house === house);
  return (
    <section>
      <Title kicker="Copas" title={tab === "cup" ? "Universal Cup" : tab === "shield" ? `${house} Shield` : "4 Seasons Trophy"} sub={`Temporada ${game.seasonNumber}`} />
      <div className="tabs">
        {v.hasLeague && <button className={`tab ${tab === "cup" ? "on" : ""}`} onClick={() => setTab("cup")}>Universal Cup</button>}
        <button className={`tab ${tab === "shield" ? "on" : ""}`} onClick={() => setTab("shield")}>Shields</button>
        <button className={`tab ${tab === "trophy" ? "on" : ""}`} onClick={() => setTab("trophy")}>Trophy</button>
      </div>
      {tab === "cup" && (v.hasLeague && r.cup
        ? ["R32", "R16", "QF", "SF", "Final"].map((round) => {
          const list = ties(r.cup!.ties.filter((t) => t.stage === round));
          return list.length ? (<div key={round}><h2>{{ R32: "Primera ronda", R16: "Octavos", QF: "Cuartos", SF: "Semifinales", Final: "Final" }[round]}</h2>{list.map((t, i) => <MatchRow key={i} item={t} onOpen={onOpen} />)}</div>) : null;
        })
        : <p className="help">La copa empieza en la temporada 2.</p>)}
      {tab === "shield" && shield && (<>
        <div className="tabs">{HOUSES.map((h) => <button key={h} className={`tab ${h === house ? "on" : ""}`} onClick={() => setHouse(h)}>{h}</button>)}</div>
        {[0, 1].map((gi) => (<div key={gi}><h2>Grupo {gi + 1}</h2><GroupTable rows={groupTable(game, v, house, gi)} onTeam={onTeam} /></div>))}
        {game.revealed(v, shield.final) && (<><h2>Final</h2><MatchRow item={shield.final} onOpen={onOpen} /></>)}
      </>)}
      {tab === "trophy" && (ties(r.trophy.ties).length ? (<>
        {ties(r.trophy.ties.filter((t) => t.stage !== "Final")).length > 0 && <h2>Semifinales</h2>}
        {ties(r.trophy.ties.filter((t) => t.stage !== "Final")).map((t, i) => <MatchRow key={i} item={t} onOpen={onOpen} />)}
        {ties(r.trophy.ties.filter((t) => t.stage === "Final")).length > 0 && <h2>Final</h2>}
        {ties(r.trophy.ties.filter((t) => t.stage === "Final")).map((t, i) => <MatchRow key={i} item={t} onOpen={onOpen} />)}
        <p className="help">Partido único en campo neutral. Si empata, se define por penales.</p>
      </>) : <p className="help">El Trophy se juega cuando terminan los 4 Shields.</p>)}
    </section>
  );
}
function GroupTable({ rows, onTeam }: { rows: TableRow[]; onTeam: OpenTeam }): ReactNode {
  return (<table><thead><tr><th /><th>EQUIPO</th><th>PJ</th><th>DG</th><th>PTS</th></tr></thead><tbody>
    {rows.map((r, i) => (<tr key={r.team} className="click" onClick={() => onTeam(r.team)}><td className="num">{i + 1}</td><td><span className="team"><Badge id={r.team} />{r.team}</span></td><td className="num">{r.pj}</td><td className="num">{r.dg > 0 ? "+" : ""}{r.dg}</td><td className="num pts">{r.pts}</td></tr>))}
  </tbody></table>);
}

/* ---------------- Equipos ---------------- */
export function Teams({ game, onOpen, onTeam, selected }: P & { selected: string | null }): ReactNode {
  if (!selected) {
    return (<section><Title kicker="Equipos" title="Los 32 equipos" />
      {HOUSES.map((h) => (<div key={h}><h2>{h}</h2>{TEAMS.filter((t) => t.house === h).map((t) => (
        <div className="row click" key={t.name} onClick={() => onTeam(t.name)}><TeamName id={t.name} /></div>))}</div>))}</section>);
  }
  const v = game.current;
  const seed = TEAM_BY_ID.get(selected)!;
  const ut = UNIVERSE_TEAMS.find((t) => t.id === selected)!;
  const tier = v.snap.result.tiers.findIndex((t) => t.includes(selected)) + 1;
  const rival = TEAMS.find((t) => t.pair === seed.pair && t.name !== selected)!;
  const skills = v.snap.skills[selected]!;
  const power = v.snap.power[selected]!;
  const moral = v.snap.morale[selected] ?? 0;
  const st = standings(game);
  const pos = st.findIndex((s) => s.id === selected) + 1;
  const from = Math.max(1, game.seasonNumber - 5);
  const cycle = Array.from({ length: 12 }, (_, i) => from + i);
  const W = 300, H = 60;
  const pts = cycle.map((s, i) => `${(i / 11) * W},${H - ((powerAt(s, ut.phase) - 92) / 16) * H}`).join(" ");
  const cur = cycle.indexOf(game.seasonNumber);
  const mine = teamMatches(game, v, selected);
  return (
    <section>
      <button className="back" onClick={() => onTeam("")}>← Equipos</button>
      <h1>{seed.house} · Nivel {tier || "—"}</h1>
      <div className="big" style={{ display: "flex", alignItems: "center", gap: 10 }}><Badge id={selected} />{selected}</div>
      <div className="sub">Rival: <span style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => onTeam(rival.name)}>{rival.name}</span></div>
      <h2>Habilidades esta temporada</h2>
      {SKILL_KEYS.map((k) => (<div className="skill" key={k}><span>{SKILL_NAME[k]}</span><span className="tr"><i style={{ width: `${(skills[k] / 60) * 100}%` }} /></span><span className="num">{skills[k].toFixed(1)}</span></div>))}
      <div className="kv"><span>Potencia</span><b className="num">{power.toFixed(1)}</b></div>
      <div className="kv"><span>Moral</span><b className="num">{moral > 0 ? "+" : ""}{moral.toFixed(2)}</b></div>
      <div className="kv"><span>Ranking histórico</span><b className="num">{pos}.º</b></div>
      <h2>Inversión (Potencia, 92 a 108)</h2>
      <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} width="100%" style={{ display: "block" }}>
        <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#E6E4DF" />
        <polyline points={pts} fill="none" stroke="#1A1A1A" strokeWidth="1.5" />
        {cur >= 0 && <circle cx={(cur / 11) * W} cy={H - ((powerAt(game.seasonNumber, ut.phase) - 92) / 16) * H} r="4" fill="#1A1A1A" />}
      </svg>
      <div className="help">Temporadas {from} a {from + 11}. El punto es la actual.</div>
      <h2>Partidos de la temporada</h2>
      {mine.length ? mine.map((m, i) => (<div key={i}><div className="mute" style={{ fontSize: 12, marginTop: 6 }}>{itemLabel(m)}</div><MatchRow item={m} onOpen={onOpen} /></div>)) : <p className="help">Todavía no jugó.</p>}
    </section>
  );
}

/* ---------------- Ranking e historia ---------------- */
export function Ranking({ game, onTeam }: P): ReactNode {
  const [tab, setTab] = useState("ranking");
  const st = standings(game);
  const closed = game.seasons.filter((v) => v !== game.current || game.finished);
  const pts = game.seasons.length > 0 ? game.current.snap.result.points : {};
  return (
    <section>
      <Title kicker="Ranking" title={tab === "ranking" ? "Ranking histórico" : tab === "season" ? "Puntos de la temporada" : "Historia"} />
      <div className="tabs">
        <button className={`tab ${tab === "ranking" ? "on" : ""}`} onClick={() => setTab("ranking")}>Histórico</button>
        <button className={`tab ${tab === "season" ? "on" : ""}`} onClick={() => setTab("season")}>Temporada</button>
        <button className={`tab ${tab === "history" ? "on" : ""}`} onClick={() => setTab("history")}>Historia</button>
      </div>
      {tab === "ranking" && (closed.length === 0 ? <p className="help">Aparece al terminar la primera temporada.</p> : (<>
        <table><thead><tr><th /><th>EQUIPO</th><th>ÚLT.</th><th>RANKING</th></tr></thead><tbody>
          {st.map((s, i) => (<tr key={s.id} className="click" onClick={() => onTeam(s.id)}><td className="num">{i + 1}</td><td><TeamName id={s.id} /></td><td className="num">{s.last}</td><td className="num pts">{s.ranking.toFixed(1)}</td></tr>))}
        </tbody></table>
        <p className="help">Suma de las últimas 12 temporadas; cada una pesa 0,8 veces la siguiente más reciente.</p></>))}
      {tab === "season" && (<table><thead><tr><th /><th>EQUIPO</th><th>LIGA</th><th>COPA</th><th>SHIELD</th><th>TROPHY</th><th>TOTAL</th></tr></thead><tbody>
        {Object.entries(pts).sort((a, b) => b[1].total - a[1].total).map(([id, p], i) => (<tr key={id} className="click" onClick={() => onTeam(id)}><td className="num">{i + 1}</td><td><TeamName id={id} /></td><td className="num">{p.league}</td><td className="num">{p.cup}</td><td className="num">{p.shield}</td><td className="num">{p.trophy}</td><td className="num pts">{p.total}</td></tr>))}
      </tbody></table>)}
      {tab === "history" && (closed.length === 0 ? <p className="help">Aparece al terminar la primera temporada.</p> : [...closed].reverse().map((v) => (
        <div key={v.snap.result.season}><h2>Temporada {v.snap.result.season}</h2>
          {v.snap.result.league && <div className="row"><span className="grow mute">Liga · Nivel 1</span><TeamName id={v.snap.result.league.tables[0]![0]!.team} onTeam={onTeam} /></div>}
          {v.snap.result.cup && <div className="row"><span className="grow mute">Universal Cup</span><TeamName id={v.snap.result.cup.champion} onTeam={onTeam} /></div>}
          <div className="row"><span className="grow mute">Trophy</span><TeamName id={v.snap.result.trophy.champion} onTeam={onTeam} /></div>
        </div>)))}
    </section>
  );
}

/* ---------------- Ajustes ---------------- */
export function Settings({ game }: { game: Game }): ReactNode {
  const [seed, setSeed] = useState("");
  const [msg, setMsg] = useState("");
  const [n, setN] = useState(10);
  return (
    <section>
      <Title kicker="Ajustes" title="Partida" sub={`Semilla ${game.seed}`} />
      <p className="help">Con la misma semilla el universo se repite idéntico. La partida se guarda sola en este navegador.</p>
      <h2>Simular de una vez</h2>
      <div className="btns"><button className="btn ghost" onClick={() => game.playSeasons(1)}>1 temporada</button><button className="btn ghost" onClick={() => game.playSeasons(5)}>5 temporadas</button><button className="btn ghost" onClick={() => game.playSeasons(Math.max(1, n))}>{n} temporadas</button></div>
      <input type="number" min={1} max={200} value={n} onChange={(e) => setN(Number(e.target.value))} />
      <h2>Nueva partida</h2>
      <input placeholder="Semilla (opcional)" value={seed} onChange={(e) => setSeed(e.target.value)} />
      <div className="btns"><button className="btn" onClick={() => { game.restart(seed.trim() || undefined); setMsg("Partida nueva."); }}>Empezar de cero</button></div>
      <h2>Exportar e importar</h2>
      <div className="btns">
        <button className="btn ghost" onClick={() => { void navigator.clipboard?.writeText(game.export()); setMsg("Copiado al portapapeles."); }}>Copiar partida</button>
        <button className="btn ghost" onClick={() => { const t = prompt("Pega la partida exportada"); if (t) { try { game.import(t); setMsg("Partida importada."); } catch { setMsg("Archivo no válido."); } } }}>Importar</button>
      </div>
      {msg && <p className="help">{msg}</p>}
    </section>
  );
}

/* ---------------- Partido ---------------- */
export function MatchScreen({ game, item, onTeam, onClose }: { game: Game; item: MatchRecord | TieRecord; onTeam: OpenTeam; onClose: () => void }): ReactNode {
  const v: SeasonView = game.seasons.find((s) => s.stepOf.has(item)) ?? game.current;
  const team = (id: string) => ({ id, skills: v.snap.skills[id]!, morale: v.snap.morale[id] ?? 0 });
  const tie = isTie(item);
  const legs = tie
    ? (() => { const r = replayTie(item, team); return "legs" in r ? [{ home: item.a, away: item.b, m: r.legs[0], flip: false }, { home: item.b, away: item.a, m: r.legs[1], flip: true }] : [{ home: item.a, away: item.b, m: r.match, flip: false }]; })()
    : [{ home: item.home, away: item.away, m: replayMatch(item, team), flip: false }];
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
              <div className="t" onClick={() => onTeam(leg.home)}><Badge id={leg.home} /><span>{leg.home}</span></div>
              <div className="score num" style={{ fontSize: 24 }}>{g[0]} – {g[1]}</div>
              <div className="t r" onClick={() => onTeam(leg.away)}><span>{leg.away}</span><Badge id={leg.away} /></div>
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
