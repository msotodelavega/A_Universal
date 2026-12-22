import { useState, type ReactNode } from "react";
import { useStored } from "./stored";
import type { MatchRecord, TieRecord } from "../competitions/types";
import { Cups, Data, Home, League, MatchScreen, Settings, Teams } from "./screens";
import { game as g, useGame } from "./game";

const TABS: Array<[string, string]> = [["inicio", "Inicio"], ["liga", "Liga"], ["copas", "Copas"], ["equipos", "Equipos"], ["datos", "Estadísticas"], ["ajustes", "Ajustes"]];

export function App(): ReactNode {
  const game = useGame();
  const [tab, setTab] = useStored("tab", "inicio");
  const [match, setMatch] = useState<MatchRecord | TieRecord | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  const openTeam = (id: string) => { setMatch(null); setTeam(id || null); setTab("equipos"); window.scrollTo(0, 0); };
  const openMatch = (m: MatchRecord | TieRecord) => { setMatch(m); window.scrollTo(0, 0); };
  if (!game.ready) {
    return (<div className="app"><h1>Universal</h1><div className="big">Cargando…</div>{game.busy && game.busy.total > 1 && <div className="sub">Temporada {game.busy.done} de {game.busy.total}</div>}</div>);
  }
  const p = { game, onOpen: openMatch, onTeam: openTeam, go: (t: string) => { setMatch(null); setTab(t); } };
  return (
    <div className="app">
      {game.busy && <div className="busy">Simulando temporada {game.busy.done} de {game.busy.total}…</div>}
      {match ? <MatchScreen game={game} item={match} onTeam={openTeam} onClose={() => setMatch(null)} /> : (
        <>
          {tab === "inicio" && <Home {...p} />}
          {tab === "liga" && <League {...p} />}
          {tab === "copas" && <Cups {...p} />}
          {tab === "equipos" && <Teams {...p} selected={team} />}
          {tab === "datos" && <Data {...p} />}
          {tab === "ajustes" && <Settings game={g} />}
        </>
      )}
      <nav>{TABS.map(([k, l]) => <button key={k} className={k === tab && !match ? "on" : ""} onClick={() => { setMatch(null); if (k === "equipos") setTeam(null); setTab(k); window.scrollTo(0, 0); }}>{l}</button>)}</nav>
    </div>
  );
}
