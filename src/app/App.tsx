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
  /**
   * Historial: cada pantalla (pestaña, ficha de equipo, partido) es un paso del historial del navegador,
   * para que el botón atrás del celular vuelva a la pantalla anterior en vez de cerrar la app.
   */
  type View = { tab: string; team: string | null; match: MatchRecord | TieRecord | null; y: number };
  const views = useRef(new Map<number, View>());
  const idx = useRef(0);
  const cur = useRef<View>({ tab, team, match, y: 0 });
  cur.current = { tab, team, match, y: 0 };
  const apply = (v: View) => { setMatch(v.match); setTeam(v.team); setTab(v.tab); };
  const navigate = (next: { tab?: string; team?: string | null; match?: MatchRecord | TieRecord | null }) => {
    views.current.set(idx.current, { ...cur.current, y: window.scrollY });
    const v: View = { tab: next.tab ?? cur.current.tab, team: next.team ?? null, match: next.match ?? null, y: 0 };
    idx.current++;
    views.current.set(idx.current, v);
    window.history.pushState({ n: idx.current }, "");
    apply(v); window.scrollTo(0, 0);
  };
  /** Atrás dentro de la app (flecha de las pantallas); si no hay a dónde volver, a la lista de equipos / inicio. */
  const goBack = (fallback: () => void) => { if (idx.current > 0) window.history.back(); else fallback(); };
  useEffect(() => {
    window.history.replaceState({ n: 0 }, "");
    views.current.set(0, { tab, team: null, match: null, y: 0 });
    const onPop = (e: PopStateEvent) => {
      const n = (e.state as { n?: number } | null)?.n;
      const v = n === undefined ? undefined : views.current.get(n);
      if (n === undefined || !v) return;
      idx.current = n; apply(v);
      setTimeout(() => window.scrollTo(0, v.y), 30);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const prevView = views.current.get(idx.current - 1);
  const canBack = !!prevView && !(prevView.tab === "equipos" && !prevView.team && !prevView.match);
  const openTeam = (id: string) => {
    if (!id) { goBack(() => { setMatch(null); setTeam(null); setTab("equipos"); window.scrollTo(0, 0); }); return; }
    navigate({ tab: "equipos", team: id });
  };
  const openMatch = (m: MatchRecord | TieRecord) => navigate({ match: m, tab: cur.current.tab, team: cur.current.team });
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
  const p = { game, canBack, onOpen: openMatch, onTeam: openTeam, go: (t: string) => navigate({ tab: t }) };
  return (
    <div className="app"><CrownScope.Provider value={tab === "inicio" || tab === "liga" || tab === "copas"}>
      {game.busy && <div className="busy">Simulando temporada {game.busy.done} de {game.busy.total}…</div>}
      {match ? <MatchScreen game={game} item={match} onTeam={openTeam} onClose={() => goBack(() => setMatch(null))} /> : (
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
      <nav>{TABS.map(([k, l]) => <button key={k} className={k === tab && !match ? "on" : ""} onClick={() => { if (k === tab && !match && !(k === "equipos" && team)) window.scrollTo(0, 0); else navigate({ tab: k }); }}>{l}</button>)}</nav>
    </div>
  );
}
