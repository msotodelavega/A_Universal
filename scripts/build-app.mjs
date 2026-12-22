import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const common = { bundle: true, minify: true, write: false, format: "iife", target: "es2020",
  define: { "process.env.NODE_ENV": '"production"' } };

// 1) El worker de simulación se empaqueta aparte y se incrusta como texto (Blob Worker).
const worker = await build({ ...common, entryPoints: ["src/app/sim.worker.ts"] });
const workerJs = worker.outputFiles[0].text;

// Registro de versiones: se lee de CHANGELOG.md (la entrada más nueva va primero).
const changes = [];
for (const line of readFileSync("CHANGELOG.md", "utf8").split("\n")) {
  const h = /^## v(\d+) · (\d{4}-\d{2}-\d{2}) · (.+)$/.exec(line);
  if (h) changes.push({ n: Number(h[1]), date: h[2], title: h[3], items: [] });
  else if (line.startsWith("- ") && changes.length) changes[changes.length - 1].items.push(line.slice(2));
}
if (!changes.length) throw new Error("CHANGELOG.md sin entradas de versión");

// 2) La app principal.
const out = await build({ ...common, entryPoints: ["src/app/main.tsx"],
  define: { ...common.define, __WORKER_SRC__: JSON.stringify(workerJs), __CHANGELOG__: JSON.stringify(changes) } });
const js = out.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const css = readFileSync("src/app/style.css", "utf8");

const page = (head) => `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Universal</title>${head}<style>${css}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>`;

mkdirSync("dist/app", { recursive: true });

// Archivo único (se abre con doble clic, sin servidor; sin instalación PWA).
const single = page("");
writeFileSync("dist/universal.html", single);

// Versión PWA (requiere http/https): manifest, service worker e íconos.
const pwaHead = `<meta name="theme-color" content="#1A1A1A"><link rel="manifest" href="manifest.webmanifest">` +
  `<link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png">`;
writeFileSync("dist/app/index.html", page(pwaHead));
writeFileSync("dist/app/manifest.webmanifest", JSON.stringify({
  name: "Universal", short_name: "Universal", lang: "es", start_url: "./", scope: "./",
  display: "standalone", background_color: "#1A1A1A", theme_color: "#1A1A1A",
  icons: [
    { src: "icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2));
writeFileSync("dist/app/version.json", JSON.stringify({ version: changes[0].n, date: changes[0].date }));
const version = Date.now().toString(36);
writeFileSync("dist/app/sw.js", `// Service worker: caché primero, para uso sin conexión.
const CACHE = "universal-${version}";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => fetch(f, { cache: "reload" }).then((r) => { if (!r.ok) throw new Error(f); return c.put(f, r); })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match("index.html"))));
});
`);
for (const f of ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"])
  if (existsSync("public/" + f)) cpSync("public/" + f, "dist/app/" + f);

console.log(`dist/universal.html · ${(single.length / 1024).toFixed(0)} KB · dist/app/ (PWA)`);
