import { useState, type ReactNode } from "react";
import type { MatchRecord, TieRecord } from "../competitions/types";
import { Cups, Home, League, MatchScreen, Ranking, Settings, Teams } from "./screens";
import { game as g, useGame } from "./game";

const TABS: Array<[string, string]> = [["inicio", "Inicio"], ["liga", "Liga"], ["copas", "Copas"], ["equipos", "Equipos"], ["ranking", "Ranking"], ["ajustes", "Ajustes"]];

export function App(): ReactNode {
  const game = useGame();
  const [tab, setTab] = useState("inicio");
  const [match, setMatch] = useState<MatchRecord | TieRecord | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  const openTeam = (id: string) => { setMatch(null); setTeam(id || null); setTab("equipos"); window.scrollTo(0, 0); };
  const openMatch = (m: MatchRecord | TieRecord) => { setMatch(m); window.scrollTo(0, 0); };
  const p = { game, onOpen: openMatch, onTeam: openTeam, go: (t: string) => { setMatch(null); setTab(t); } };
  return (
    <div className="app">
      {match ? <MatchScreen game={game} item={match} onTeam={openTeam} onClose={() => setMatch(null)} /> : (
        <>
          {tab === "inicio" && <Home {...p} />}
          {tab === "liga" && <League {...p} />}
          {tab === "copas" && <Cups {...p} />}
          {tab === "equipos" && <Teams {...p} selected={team} />}
          {tab === "ranking" && <Ranking {...p} />}
          {tab === "ajustes" && <Settings game={g} />}
        </>
      )}
      <nav>{TABS.map(([k, l]) => <button key={k} className={k === tab && !match ? "on" : ""} onClick={() => { setMatch(null); if (k === "equipos") setTeam(null); setTab(k); window.scrollTo(0, 0); }}>{l}</button>)}</nav>
    </div>
  );
}
