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
  window.addEventListener("load", () => { void navigator.serviceWorker.register("sw.js").catch(() => {}); });
}
