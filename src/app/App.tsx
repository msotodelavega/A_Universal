import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStored } from "./stored";
import type { MatchRecord, TieRecord } from "../competitions/types";
import { Cups, Data, Home, League, MatchScreen, Settings, Teams } from "./screens";
import { game as g, useGame } from "./game";
import { CrownScope, setReigning } from "./components";

const TABS: Array<[string, string]> = [["inicio", "Inicio"], ["liga", "Liga"], ["copas", "Copas"], ["equipos", "Equipos"], ["datos", "Estadísticas"], ["ajustes", "Ajustes"]];

const lastOn = new WeakMap<Element, Element>();

/** Cuando cambia la pestaña elegida de una fila de pestañas, la fila se desplaza sola para que se vea completa y deje a la vista la pestaña vecina. */
function revealActiveTabs(): void {
  document.querySelectorAll(".tabs").forEach((row) => {
    const on = row.querySelector(".tab.on");
    if (!on || lastOn.get(row) === on) return;
    lastOn.set(row, on);
    const box = row.getBoundingClientRect();
    const next = (on.nextElementSibling ?? on).getBoundingClientRect();
    const prev = (on.previousElementSibling ?? on).getBoundingClientRect();
    const pad = 12;
    let dx = 0;
    if (next.right > box.right - pad) dx = next.right - box.right + pad;
    else if (prev.left < box.left + pad) dx = prev.left - box.left - pad;
    if (dx) (row as HTMLElement).scrollBy({ left: dx, behavior: "smooth" });
  });
}

export function App(): ReactNode {
  const game = useGame();
  const [tab, setTab] = useStored("tab", "inicio");
  const [match, setMatch] = useState<MatchRecord | TieRecord | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  /** Pantallas por las que se llegó a la ficha de un equipo, para que la flecha vuelva a donde se estaba. */
  const trail = useRef<Array<{ tab: string; team: string | null; match: MatchRecord | TieRecord | null; y: number }>>([]);
  const [canBack, setCanBack] = useState(false);
  const openTeam = (id: string) => {
    if (!id) {  // flecha de la ficha: atrás, o a la lista de equipos si no hay a dónde volver
      const prev = trail.current.pop();
      setCanBack(trail.current.length > 0);
      if (prev) { setMatch(prev.match); setTeam(prev.team); setTab(prev.tab); setTimeout(() => window.scrollTo(0, prev.y), 30); return; }
      setMatch(null); setTeam(null); setTab("equipos"); window.scrollTo(0, 0); return;
    }
    const fromList = tab === "equipos" && !team && !match;  // desde la lista de equipos, la flecha vuelve a la lista
    if (!fromList) trail.current.push({ tab, team, match, y: window.scrollY });
    setCanBack(trail.current.length > 0);
    setMatch(null); setTeam(id); setTab("equipos"); window.scrollTo(0, 0);
  };
  const openMatch = (m: MatchRecord | TieRecord) => { setMatch(m); window.scrollTo(0, 0); };
  useEffect(() => {
    revealActiveTabs();
    const watch = new MutationObserver(() => revealActiveTabs());
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    return () => watch.disconnect();
  }, []);
  if (!game.ready) {
    return (<div className="app"><h1>Universal</h1><div className="big">Cargando…</div>{game.busy && game.busy.total > 1 && <div className="sub">Temporada {game.busy.done} de {game.busy.total}</div>}</div>);
  }
  setReigning(game);
  const p = { game, canBack, onOpen: openMatch, onTeam: openTeam, go: (t: string) => { setMatch(null); setTab(t); } };
  return (
    <div className="app"><CrownScope.Provider value={tab === "inicio" || tab === "liga" || tab === "copas"}>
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
      </CrownScope.Provider>
      <nav>{TABS.map(([k, l]) => <button key={k} className={k === tab && !match ? "on" : ""} onClick={() => { trail.current = []; setCanBack(false); setMatch(null); if (k === "equipos") setTeam(null); setTab(k); window.scrollTo(0, 0); }}>{l}</button>)}</nav>
    </div>
  );
}
