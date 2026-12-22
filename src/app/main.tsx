import { createRoot } from "react-dom/client";
import { App } from "./App";
import { game } from "./game";
import { applyTheme, watchSystemTheme } from "./theme";

applyTheme();
watchSystemTheme();

void game.init();
createRoot(document.getElementById("root") as HTMLElement).render(<App />);

// PWA: solo cuando la página se sirve por http(s); desde un archivo local no hay service worker.
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  // Si ya había una versión instalada y llega otra, recarga una vez para estrenarla sin abrir la app dos veces.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  window.addEventListener("load", () => { void navigator.serviceWorker.register("sw.js").catch(() => {}); });
}
