import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = await build({
  entryPoints: ["src/app/main.tsx"],
  bundle: true, minify: true, write: false, format: "iife", target: "es2020",
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = out.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const css = readFileSync("src/app/style.css", "utf8");
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Universal</title><style>${css}</style></head>
<body><div id="root"></div><script>${js}</script></body></html>`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/universal.html", html);
console.log(`dist/universal.html · ${(html.length / 1024).toFixed(0)} KB`);
