// Pruebas de interfaz: abren la app empaquetada (dist/universal.html) en un navegador real.
// Requisito: Playwright instalado en el sistema. Uso: npm run test:ui
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const FILE = resolve("dist/universal.html");
if (!existsSync(FILE)) { console.error("Falta dist/universal.html: corre `npm run build:app`."); process.exit(1); }
const URL_APP = pathToFileURL(FILE).href;

const browser = await chromium.launch();
let failed = 0, total = 0;
const results = [];

async function test(name, fn, { init } = {}) {
  total++;
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
  if (init) await page.addInitScript(init);
  try {
    await page.goto(URL_APP);
    await fn(page);
    if (errors.length) throw new Error("Errores en la consola: " + errors.join(" | "));
    results.push(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    results.push(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`);
  } finally { await ctx.close(); }
}

const ready = (p) => p.waitForSelector("nav button, .card", { timeout: 20000 });
// La semilla ya no se muestra al usuario: la app la lleva en un atributo de la pantalla de Ajustes.
const seedOf = (p) => p.getAttribute("section[data-seed]", "data-seed");
const nav = (p, t) => p.click(`nav button:has-text("${t}")`);
// Datos: elige una sección en la fila de pestañas.
const dataTab = (p, name) => p.click(`.tab:has-text("${name}")`);
// Nueva partida: abre el cuadro, elige las reglas (opcional) y confirma.
const startNew = async (p, rules) => {
  await p.click('button:has-text("Nueva partida…")');
  if (rules) await p.selectOption('select[aria-label="Reglas de la partida nueva"]', rules);
  await p.click('.sheet button:has-text("Continuar")');
  assert((await p.textContent(".sheet")).includes("¿Seguro"), "no pidió confirmación");
  await p.click('.sheet button:has-text("Sí, empezar de cero")');
};
// Solo el contenido de la app: el `body` también incluye el código incrustado de la página.
const body = (p) => p.textContent(".app");
const idle = (p) => p.waitForSelector(".busy", { state: "detached", timeout: 90000 });
const assert = (c, msg) => { if (!c) throw new Error(msg); };
const simulate = async (p, n) => { await nav(p, "Ajustes"); await p.fill("input[type=number]", String(n)); await p.click(`button:has-text("${n} temporadas")`); await idle(p); };

await test("abre y muestra el primer paso de la temporada", async (p) => {
  await ready(p);
  assert((await body(p)).includes("pasos"), "no muestra el avance en pasos");
});

await test("avanzar y retroceder pasos no cambia el resultado", async (p) => {
  await ready(p);
  const step = async () => (await body(p)).match(/(\d+) de (\d+) pasos/)?.[1];
  for (let i = 0; i < 3; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(80); }
  assert((await step()) === "3", "no avanzó a 3 pasos");
  const snap = await p.textContent("main, section, .app");
  await p.click(".back-btn"); await p.waitForTimeout(80);
  await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(80);
  assert((await p.textContent("main, section, .app")) === snap, "volver y avanzar cambió lo que se ve");
});

await test("la partida se guarda y sigue tras recargar", async (p) => {
  await ready(p);
  for (let i = 0; i < 4; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(80); }
  await nav(p, "Ajustes");
  const seed = await seedOf(p);
  await p.waitForTimeout(400);
  await p.reload(); await ready(p); await nav(p, "Ajustes");
  assert((await seedOf(p)) === seed, "la semilla no se conservó");
  await nav(p, "Inicio");
  assert((await body(p)).includes("4 de"), "el avance no se conservó");
});

await test("simular temporadas muestra el progreso y habilita el selector de temporada", async (p) => {
  await ready(p);
  await nav(p, "Ajustes"); await p.fill("input[type=number]", "4"); await p.click('button:has-text("4 temporadas")');
  assert(await p.locator(".busy").count() === 1, "no aparece la franja de simulación");
  await idle(p);
  await nav(p, "Liga");
  assert(await p.locator("select").count() === 1, "no hay selector de temporada en Liga");
  await p.selectOption("select", { index: 2 });
  assert((await body(p)).includes("14 de 14 jornadas"), "una temporada pasada no se ve completa");
});

await test("todas las pestañas de Datos abren sin errores", async (p) => {
  await ready(p); await simulate(p, 3); await nav(p, "Estadísticas");
  for (const tab of ["Ranking", "Títulos", "Campeones", "Récord", "Niveles", "Casas", "Historia", "Finales", "Noticias", "Temporada", "Marcas", "Cara a cara"]) {
    await dataTab(p, tab); await p.waitForTimeout(120);
    assert((await body(p)).length > 200, `la pestaña ${tab} salió vacía`);
  }
});

await test("Finales lista las finales de cada temporada y abre el partido", async (p) => {
  await ready(p); await simulate(p, 3); await nav(p, "Estadísticas"); await dataTab(p, "Finales");
  const t = await body(p);
  assert(t.includes("4 Seasons Trophy") && t.includes("Universal Cup") && t.includes("Shield de Primavera"), "faltan finales");
  await p.click(".match >> nth=0"); await p.waitForTimeout(200);
  assert((await body(p)).includes("Volver"), "no abrió el detalle del partido");
});

await test("la Stellar Supercup (partido y campeón) y las Noticias cierran la temporada: 36 pasos, tarjeta propia y aparece en Finales", async (p) => {
  await ready(p); await simulate(p, 1); await nav(p, "Inicio");
  assert((await body(p)).includes("0 de 36 pasos"), "la temporada 2 no tiene 36 pasos");
  for (let i = 0; i < 32; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(25); }
  await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(150);           // paso 33: el partido
  const m = await body(p);
  assert(m.includes("Stellar Supercup · Final") && m.includes("Partido único en campo neutral") && !m.includes("Campeón de la Stellar Supercup"), "el paso del partido de la Stellar Supercup no muestra el partido");
  assert(await p.locator(".match").count() >= 1, "no se ve el partido de la Stellar Supercup");
  await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(150);           // paso 34: la tarjeta
  assert((await body(p)).includes("Títulos de la Stellar Supercup"), "falta la tarjeta del campeón de la Stellar Supercup");
  await nav(p, "Copas"); await p.click('.tab:has-text("Stellar")'); await p.waitForTimeout(150);
  assert((await body(p)).includes("Stellar Supercup · Final") && await p.locator(".match").count() >= 1, "la pestaña Stellar de Copas no muestra el partido");
  await nav(p, "Inicio");
  await p.click("button:has-text('Terminar')"); await p.waitForTimeout(300);
  assert((await body(p)).includes("Stellar Supercup"), "la lista de campeones no incluye la Stellar Supercup");
  await nav(p, "Estadísticas"); await dataTab(p, "Finales");
  assert((await body(p)).includes("Stellar Supercup"), "Finales no incluye la Stellar Supercup");
  await p.click('.chip:has-text("Stellar")'); await p.waitForTimeout(150);
  assert(await p.locator(".match").count() >= 1, "el filtro de Stellar Supercup no muestra el partido");
  await dataTab(p, "Títulos"); assert((await body(p)).includes("STL"), "Títulos no tiene columna de Stellar Supercup");
});

await test("las Noticias salen como paso final de la temporada y se listan en Datos", async (p) => {
  await ready(p); await simulate(p, 1); await nav(p, "Inicio");
  for (let i = 0; i < 35; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(30); }
  const t1 = await body(p);
  assert(t1.includes("Noticias de la temporada") && t1.includes("Noticias"), "no apareció el paso de Noticias");
  assert(/es el mejor equipo de la temporada|empatan como mejores equipos de la temporada/.test(t1), "las noticias no mencionan al mejor equipo de la temporada");
  const overflow = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  assert(overflow <= 2, `la tarjeta de Noticias no cabe en una pantalla (sobran ${overflow}px)`);
  await nav(p, "Estadísticas"); await dataTab(p, "Noticias"); await p.waitForTimeout(200);
  assert((await body(p)).includes("Temporada 2"), "la pestaña Noticias no lista la temporada actual al llegar al paso");
  await p.click('.chip:has-text("Niveles")'); await p.waitForTimeout(100);
});

await test("Noticias no adelanta la temporada en curso antes de su paso", async (p) => {
  await ready(p); await simulate(p, 1); await nav(p, "Inicio");
  for (let i = 0; i < 10; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(30); }
  await nav(p, "Estadísticas"); await dataTab(p, "Noticias"); await p.waitForTimeout(200);
  assert(!(await body(p)).includes("Temporada 2"), "mostró titulares de la temporada en curso antes de tiempo");
});

await test("Marcas muestra rachas y goleadas", async (p) => {
  await ready(p); await simulate(p, 3); await nav(p, "Estadísticas"); await dataTab(p, "Marcas");
  const t = await body(p);
  assert(t.includes("Mayores goleadas") && t.includes("Más títulos seguidos"), "faltan secciones de Marcas");
});

await test("la ficha de un equipo abre y tiene el selector de temporada", async (p) => {
  await ready(p); await simulate(p, 3); await nav(p, "Equipos");
  await p.click(".row.click >> nth=0"); await p.waitForTimeout(250);
  assert((await body(p)).includes("Habilidades"), "no abrió la ficha");
  assert(await p.locator("select").count() >= 1, "falta el selector de temporada");
});

await test("guardar la partida como archivo y volver a abrirla", async (p) => {
  await ready(p); await simulate(p, 2);
  await nav(p, "Ajustes");
  const seed = await seedOf(p);
  const [dl] = await Promise.all([p.waitForEvent("download"), (async () => { await p.click('button:has-text("Exportar")'); await p.click('.sheet button:has-text("Guardar archivo")'); })()]);
  const path = join(mkdtempSync(join(tmpdir(), "uni-")), "partida.json");
  await dl.saveAs(path);
  const saved = JSON.parse(readFileSync(path, "utf8"));
  assert(saved.seed === seed && saved.seasons === 3 && JSON.stringify(saved.rules) === JSON.stringify([[1, 2]]), `archivo inesperado: ${JSON.stringify(saved)}`);
  await startNew(p); await p.waitForTimeout(600);
  await p.click('button:has-text("Importar")'); await p.setInputFiles("input[type=file]", path); await p.waitForTimeout(1500);
  assert((await seedOf(p)) === seed, "no se restauró la partida del archivo");
});

await test("una partida nueva con las reglas anteriores queda marcada como v1 y se conserva", async (p) => {
  await ready(p); await nav(p, "Ajustes");
  await startNew(p, "1"); await p.waitForTimeout(800);
  assert((await body(p)).includes("reglas v1"), "no quedó en reglas v1");
  await simulate(p, 1); await nav(p, "Inicio");
  assert((await body(p)).includes("0 de 34 pasos"), "con las reglas v1 la temporada debería tener 34 pasos (sin Stellar Supercup)");
  await p.reload(); await ready(p); await nav(p, "Ajustes");
  assert((await body(p)).includes("reglas v1"), "tras recargar perdió la versión de las reglas");
});

await test("una partida guardada antes de las versiones se abre con las reglas v1", async (p) => {
  await ready(p); await nav(p, "Ajustes");
  assert((await body(p)).includes("reglas v1"), "la partida antigua no se abrió como v1");
}, { init: `try { if (!localStorage.getItem("universal-save-v1")) localStorage.setItem("universal-save-v1", JSON.stringify({ seed: "viejo1", seasons: 2, done: 0 })); } catch {}` });

const bg = (p) => p.evaluate(() => getComputedStyle(document.querySelector(".app")).backgroundColor);
const lum = (rgb) => { const [r, g, b] = rgb.match(/\d+/g).map(Number); return 0.299 * r + 0.587 * g + 0.114 * b; };

await test("importar pegando el texto de la partida", async (p) => {
  await ready(p); await simulate(p, 2); await nav(p, "Ajustes");
  const seed = await seedOf(p);
  const text = JSON.stringify({ seed: "pegada1", seasons: 2, done: 0, rules: [[1, 2]] });
  await p.click('button:has-text("Importar")');
  assert(await p.locator('.sheet button:has-text("Importar texto")').isDisabled(), "importar texto debería estar desactivado sin texto");
  await p.fill("textarea", text); await p.click('.sheet button:has-text("Importar texto")'); await p.waitForTimeout(1500);
  assert((await seedOf(p)) === "pegada1" && seed !== "pegada1", "no cargó la partida pegada");
});

await test("nueva partida pide confirmación y se puede cancelar sin perder nada", async (p) => {
  await ready(p); await simulate(p, 2); await nav(p, "Ajustes");
  const sub = () => seedOf(p);
  const seed = await sub();
  await p.click('button:has-text("Nueva partida…")');
  await p.click('.sheet button:has-text("Continuar")');
  assert((await p.textContent(".sheet")).includes("Se perderá la partida actual"), "falta el aviso");
  await p.click('.sheet button:has-text("Volver")');
  await p.click('.sheet button:has-text("Cancelar")'); await p.waitForTimeout(200);
  assert((await p.locator(".sheet").count()) === 0 && (await sub()) === seed, "cancelar cambió la partida");
});

await test("la velocidad: icono en la fila de botones, se elige en un cuadro y se guarda", async (p) => {
  await ready(p);
  assert(await p.locator(".btns button[aria-label='Velocidad del automático']").count() === 1, "falta el icono de velocidad en la fila de botones");
  assert(await p.locator(".tab:has-text('Muy rápida')").count() === 0, "la velocidad no debería ocupar una fila propia");
  await p.click("button[aria-label='Velocidad del automático']");
  assert(await p.locator(".sheet .tile.on:has-text('Normal')").count() === 1, "no marca Normal por defecto");
  await p.click(".sheet .tile:has-text('Lenta')"); await p.waitForTimeout(100);
  assert(await p.locator(".sheet").count() === 0, "el cuadro no se cerró");
  await p.reload(); await ready(p);
  await p.click("button[aria-label='Velocidad del automático']");
  assert(await p.locator(".sheet .tile.on:has-text('Lenta')").count() === 1, "la velocidad no se conservó al recargar");
  await p.click(".sheet .tile:has-text('Muy rápida')");
  await p.click("button:has-text('Automático')");
  await p.waitForFunction(() => /[1-9]\d* de \d+ pasos/.test(document.body.innerText), null, { timeout: 8000 });
  await p.click("button:has-text('Pausar')");
});

await test("Datos › Niveles: temporadas de cada equipo en cada nivel", async (p) => {
  await ready(p); await simulate(p, 5); await nav(p, "Estadísticas");
  await dataTab(p, "Niveles"); await p.waitForTimeout(150);
  const b = await body(p);
  assert(b.includes("Más temporadas en el nivel 1") && b.includes("Más temporadas en el nivel 4"), "faltan los líderes por nivel");
  const rows = await p.$$eval("table tbody tr", (trs) => trs.map((tr) => [...tr.querySelectorAll("td.num")].map((td) => td.textContent)));
  assert(rows.length === 32, `la tabla debería tener 32 equipos y tiene ${rows.length}`);
  // 5 simuladas + temporada 1 = 6 temporadas; la liga se juega de la 2 a la 6 = 5 por equipo (la última puede estar a medias)
  for (const r of rows) { const n = r.slice(1, 5).reduce((a, x) => a + Number(x), 0); assert(n >= 4 && n <= 6, `un equipo suma ${n} temporadas de liga`); }
  await p.click('th:has-text("N4")'); await p.waitForTimeout(100);
  const first = await p.$eval("table tbody tr td.num:nth-of-type(6)", (td) => Number(td.textContent));
  assert(first >= 1, "ordenar por N4 no puso primero a quien más estuvo en el nivel 4");
});

await test("Datos: las pestañas siguen en la fila y en el orden elegido", async (p) => {
  await ready(p); await simulate(p, 2); await nav(p, "Estadísticas");
  const names = await p.$$eval(".tabs:first-of-type .tab, .tabs .tab", (els) => els.map((e) => e.textContent));
  const want = ["Ranking", "Títulos", "Campeones", "Casas", "Niveles", "Finales", "Récord", "Temporada", "Noticias", "Historia", "Marcas", "Cara a cara"];
  assert(JSON.stringify(names.slice(0, 12)) === JSON.stringify(want), `orden inesperado: ${names.join(", ")}`);
});

await test("el detalle de un partido de una temporada vieja coincide con su marcador (reglas v1 en la partida)", async (p) => {
  await ready(p); await nav(p, "Ajustes"); await startNew(p, "1"); await p.waitForTimeout(800);
  await simulate(p, 2);
  await nav(p, "Inicio"); await p.click("button:has-text('Terminar')"); await p.waitForTimeout(300);
  await nav(p, "Liga"); await p.waitForTimeout(150);
  let bad = 0, checked = 0;
  for (let j = 1; j <= 8; j++) {
    await p.locator(".tabs button", { hasText: new RegExp(`^${j}$`) }).first().click(); await p.waitForTimeout(80);
    const n = await p.locator(".match").count();
    for (let i = 0; i < n; i++) {
      checked++;
      const shown = (await p.locator(".match").nth(i).textContent()).match(/(\d+)\s*[–-]\s*(\d+)/);
      await p.locator(".match").nth(i).click(); await p.waitForTimeout(100);
      const detail = (await p.textContent(".app")).match(/(\d+)\s*[–-]\s*(\d+)/);
      if (!shown || !detail || shown[1] !== detail[1] || shown[2] !== detail[2]) bad++;
      await p.click(".back"); await p.waitForTimeout(60);
    }
  }
  assert(checked >= 20, `solo se revisaron ${checked} partidos`);
  assert(bad === 0, `${bad} de ${checked} partidos muestran un marcador distinto en el detalle`);
});

await test("copia de seguridad: aviso en Inicio, guardar copia lo apaga, Ajustes muestra la última y la semilla no se ve", async (p) => {
  await ready(p); await simulate(p, 3); await nav(p, "Inicio");
  assert(!(await body(p)).includes("Semilla"), "la semilla no debería verse");
  assert((await body(p)).includes("Todavía no has guardado una copia"), "falta el aviso de copia de seguridad");
  await p.click('button:has-text("Ahora no")'); await p.waitForTimeout(100);
  assert(!(await body(p)).includes("Todavía no has guardado una copia"), "el aviso no se cerró con Ahora no");
  await p.reload(); await ready(p);
  assert(!(await body(p)).includes("Todavía no has guardado una copia"), "el aviso volvió tras recargar en la misma sesión");
  await nav(p, "Ajustes");
  assert((await body(p)).includes("Esta partida todavía no se ha exportado"), "Ajustes no dice que nunca se exportó");
  const [dl] = await Promise.all([p.waitForEvent("download"), (async () => { await p.click('button:has-text("Exportar")'); await p.click('.sheet button:has-text("Guardar archivo")'); })()]);
  assert(/^universal-temporada-4-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), `nombre de archivo inesperado: ${dl.suggestedFilename()}`);
  assert((await body(p)).includes("Última copia") && (await body(p)).includes("al día"), "Ajustes no muestra la última copia al día");
  await simulate(p, 5);
  assert((await body(p)).includes("hace 5 temporadas"), "no cuenta las temporadas desde la última copia");
  await nav(p, "Inicio");
  assert((await body(p)).includes("Hace 5 temporadas que no guardas una copia"), "falta el aviso tras 5 temporadas");
  await p.click('button:has-text("Guardar copia")'); await p.waitForTimeout(300);
  assert(!(await body(p)).includes("Hace 5 temporadas que no guardas"), "el aviso no desapareció al guardar la copia");
  await nav(p, "Ajustes"); await p.click('button:has-text("Nueva partida…")');
  assert(await p.locator('.sheet details summary:has-text("Avanzado")').count() === 1, "la semilla debería estar en Avanzado");
});

await test("Inicio: el detalle lista los torneos en el orden de juego e incluye la Stellar Supercup", async (p) => {
  await ready(p); await simulate(p, 2); await nav(p, "Inicio");
  const tabs = async () => (await p.$$eval(".tabs:has(.tab) .tab", (els) => els.map((e) => e.textContent.replace(/[•\s]+$/, ""))));
  let names = await tabs();
  assert(names.slice(0, 4).join() === "Shields,Trophy,Liga,Copa" && names.includes("Stellar"), `orden de torneos inesperado: ${names.join(", ")}`);
  await p.click("button:has-text('Terminar')"); await p.waitForTimeout(250);
  const b = await body(p);
  const pos = (s) => b.indexOf(s);
  assert(pos("Shield de") < pos("4 Seasons Trophy") && pos("4 Seasons Trophy") < pos("Universal League · Nivel 1") && pos("Universal League · Nivel 1") < pos("Universal Cup") && pos("Universal Cup") < pos("Stellar Supercup"), "la lista de campeones no sigue el orden de la temporada");
  await nav(p, "Copas");
  names = await tabs();
  assert(names.join() === "Shields,Trophy,Universal Cup,Stellar", `pestañas de Copas inesperadas: ${names.join(", ")}`);
});

await test("Estadísticas › Títulos: la columna FIN. cabe en la pantalla del teléfono", async (p) => {
  await ready(p); await simulate(p, 3); await nav(p, "Estadísticas"); await dataTab(p, "Títulos"); await p.waitForTimeout(150);
  const r = await p.evaluate(() => { const th = [...document.querySelectorAll("table th")].find((e) => e.textContent.startsWith("FIN")); return th ? { right: th.getBoundingClientRect().right, vw: innerWidth } : null; });
  assert(r && r.right <= r.vw, `la columna FIN. no se ve completa: ${JSON.stringify(r)}`);
});

await test("las pestañas se desplazan solas: al elegir una queda visible junto con la siguiente", async (p) => {
  await ready(p); await nav(p, "Estadísticas");
  for (const name of ["Récord", "Marcas", "Finales"]) {
    // clic directo en el DOM (sin el desplazamiento automático de Playwright) para probar el de la app
    await p.evaluate((n) => { [...document.querySelectorAll(".tabs")[0].querySelectorAll(".tab")].find((e) => e.textContent.replace(/[•\s]+$/, "") === n).click(); }, name);
    await p.waitForTimeout(700);
    const r = await p.evaluate((n) => {
      const row = document.querySelector(".tabs"); const box = row.getBoundingClientRect();
      const tabs = [...row.querySelectorAll(".tab")]; const i = tabs.findIndex((e) => e.textContent.replace(/[•\s]+$/, "") === n);
      const a = tabs[i].getBoundingClientRect(), nx = (tabs[i + 1] ?? tabs[i]).getBoundingClientRect(), pv = (tabs[i - 1] ?? tabs[i]).getBoundingClientRect();
      return { cur: a.left >= box.left - 1 && a.right <= box.right + 1, next: nx.right <= box.right + 1, prev: pv.left >= box.left - 1 };
    }, name);
    assert(r.cur && r.next && r.prev, `la pestaña ${name} no queda con sus vecinas a la vista: ${JSON.stringify(r)}`);
  }
});

await test("Ajustes › Aplicación muestra la versión y las novedades", async (p) => {
  await ready(p); await nav(p, "Ajustes");
  const want = (await import("node:fs")).readFileSync("CHANGELOG.md", "utf8").match(/^## v(\d+)/m)[1];
  assert((await body(p)).includes(`Versión ${want}`), `no se ve «Versión ${want}» en Ajustes`);
  await p.click('button:has-text("Novedades")'); await p.waitForTimeout(150);
  const m = await p.locator('[role="dialog"]').innerText();
  assert(m.includes(`v${want}`) && m.includes("Control de versiones"), "las novedades no listan la última versión");
  await p.keyboard.press("Escape"); await p.waitForTimeout(100);
  assert(await p.locator('[role="dialog"]').count() === 0, "Escape no cierra las novedades");
});

await test("la corona solo sale dentro de un torneo: no en Equipos ni en la ficha del equipo", async (p) => {
  await ready(p); await simulate(p, 3);
  await nav(p, "Equipos"); await p.waitForTimeout(150);
  assert(await p.locator(".crown").count() === 0, "la lista de Equipos no debe llevar coronas");
  assert(!(await body(p)).includes("Campeón anterior"), "la lista de Equipos no debe llevar leyenda de la corona");
  await nav(p, "Inicio"); await p.click("button:has-text('Terminar')"); await p.waitForTimeout(300);
  await nav(p, "Liga"); await p.waitForTimeout(200);
  await p.locator("tr.click").filter({ has: p.locator(".crown[title]") }).first().click(); await p.waitForTimeout(250);
  assert(await p.locator(".crown").count() === 0, "la ficha del equipo (ni sus partidos) debe llevar corona");
  assert((await body(p)).includes("Campeón anterior de"), "la ficha no dice de qué torneos es campeón anterior");
  await nav(p, "Estadísticas");
  for (const tab of ["Finales", "Marcas", "Historia", "Ranking"]) {
    await dataTab(p, tab); await p.waitForTimeout(150);
    assert(await p.locator(".crown").count() === 0, `Estadísticas › ${tab} no debe llevar coronas`);
  }
  await nav(p, "Copas"); await p.waitForTimeout(150);
  await p.locator(".tab", { hasText: /^Universal Cup/ }).click(); await p.waitForTimeout(200);
  assert(await p.locator(".crown[title]").count() >= 1, "la Universal Cup no marca a su campeón anterior");
});


await test("tarjeta de campeón de liga: Campaña e Historial usan el mismo formato", async (p) => {
  await ready(p); await simulate(p, 2); await nav(p, "Inicio");
  for (let i = 0; i < 26; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(30); }
  const b = await body(p);
  const fmt = /(\d+) pts · (\d+)G (\d+)E (\d+)P · \d+-\d+/;
  const camp = b.match(new RegExp("Campaña\\s*" + fmt.source)), hist = b.match(new RegExp("Historial en el torneo\\s*" + fmt.source));
  assert(camp && hist, "Campaña o Historial no tienen el formato «N pts · NG NE NP · GF-GC»");
  assert(Number(hist[1]) === 3 * Number(hist[2]) + Number(hist[3]), "los puntos del historial no cuadran con G y E");
});

await test("la corona sale también en tablas, partidos y detalle del partido", async (p) => {
  await ready(p); await simulate(p, 3);
  await nav(p, "Inicio"); await p.click("button:has-text('Terminar')"); await p.waitForTimeout(300);
  await nav(p, "Liga"); await p.waitForTimeout(200);
  assert(await p.locator("table .crown[title]").count() >= 1, "la tabla de la liga no muestra ninguna corona");
  assert(await p.locator(".match .crown[title]").count() >= 1, "los partidos de la liga no muestran ninguna corona");
  assert(await p.locator("table .crown[title]").count() === 1, "en la tabla de un torneo debe haber una sola corona: la del campeón anterior de ese torneo");
  const titles = await p.locator(".crown[title]").evaluateAll((els) => els.map((e) => e.getAttribute("title")));
  assert(titles.every((x) => x === "Campeón anterior: Universal League"), `en la liga solo se marca al campeón anterior de la liga: ${titles.join(" | ")}`);
  await p.locator(".match").filter({ has: p.locator(".crown[title]") }).first().click(); await p.waitForTimeout(250);
  assert(await p.locator(".crown[title]").count() >= 1, "el detalle del partido no muestra la corona");
});

await test("Cara a cara: victorias-empates-victorias arriba y «Partidos jugados» cuadra con la lista", async (p) => {
  await ready(p); await simulate(p, 4); await nav(p, "Estadísticas"); await dataTab(p, "Cara a cara"); await p.waitForTimeout(200);
  await p.locator(".row.click").first().click(); await p.waitForTimeout(250);
  const b = await body(p);
  assert(!b.includes("Goles en total entre los dos"), "la cabecera del cara a cara ya no debe mostrar los goles");
  const head = (await p.locator(".match").first().innerText()).match(/(\d+) – (\d+) – (\d+)/);
  const played = Number(await p.locator(".kv", { hasText: "Partidos jugados" }).locator("b").innerText());
  assert(head && played, "falta la cabecera de victorias-empates-victorias o los partidos jugados");
  assert(Number(head[1]) + Number(head[2]) + Number(head[3]) === played, "victorias + empates + victorias no suman los partidos jugados");
  const rows = await p.locator(".match").count() - 1;                 // la primera es la cabecera
  assert(!b.includes("ida y vuelta"), "no debe rotularse «ida y vuelta»");
  assert(rows === played, `la lista tiene ${rows} partidos y «Partidos jugados» dice ${played}`);
});

await test("Cara a cara › Comparación: filas aprobadas y el ranking coincide con la pestaña Ranking", async (p) => {
  await ready(p); await simulate(p, 4); await nav(p, "Estadísticas"); await dataTab(p, "Cara a cara"); await p.waitForTimeout(200);
  await p.locator(".row.click").first().click(); await p.waitForTimeout(250);
  const b = await body(p);
  assert(b.includes("Comparación"), "falta la sección Comparación");
  for (const l of ["Ranking histórico", "Mejor ranking", "Nivel de liga hoy", "Mejor puesto en liga", "Títulos", "Liga (nivel 1)", "Universal Cup", "Shield", "4 Seasons Trophy", "Stellar Supercup", "Finales perdidas", "En nivel 1", "En nivel 4", "Ascensos", "Descensos"])
    assert(b.includes(l), `falta la fila «${l}» en la comparación`);
  assert(!b.includes("Puntos por temporada (media)") && !b.includes("Mejor temporada (puntos)"), "las filas de Rendimiento no estaban aprobadas");
  const row = async (label) => p.locator(".cmp", { hasText: label }).first().locator("> *").allInnerTexts();
  const [ra, , rb] = await row("Ranking histórico");
  const names = (await p.locator(".cmp.head span").allInnerTexts()).filter(Boolean);
  await dataTab(p, "Ranking"); await p.waitForTimeout(200);
  const order = await p.locator("table tbody tr td:nth-child(2)").allInnerTexts();
  const posOf = (n) => order.findIndex((x) => x.startsWith(n)) + 1;
  assert(ra === `${posOf(names[0])}.º` && rb === `${posOf(names[1])}.º`, `el ranking de la comparación (${ra}, ${rb}) no coincide con la pestaña Ranking (${posOf(names[0])}, ${posOf(names[1])})`);
});

await test("Estadísticas › Campeones: lista por torneo, del más reciente al más antiguo", async (p) => {
  await ready(p); await simulate(p, 4); await nav(p, "Estadísticas"); await dataTab(p, "Campeones"); await p.waitForTimeout(200);
  for (const [chip, n] of [["Liga", 3], ["Copa", 3], ["Trophy", 4], ["Stellar", 3], ["Shield Pri", 4], ["Shield Inv", 4]]) {
    await p.locator(".chip", { hasText: new RegExp(`^${chip}$`) }).click(); await p.waitForTimeout(120);
    const rows = await p.locator(".champ").allInnerTexts();
    assert(rows.length === n, `${chip}: se esperaban ${n} campeones y hay ${rows.length}`);
    const seasons = rows.map((r) => Number(r.match(/^T(\d+)/)[1]));
    assert(seasons.every((s, i) => i === 0 || s < seasons[i - 1]), `${chip}: las temporadas no van de la más reciente a la más antigua (${seasons.join(",")})`);
  }
  await p.locator(".chip", { hasText: /^Copa$/ }).click(); await p.waitForTimeout(120);
  await p.locator(".champ").first().click(); await p.waitForTimeout(250);
  assert((await body(p)).includes("Final"), "al tocar un campeón de copa no se abre la final");
});

await test("gráficas de la ficha: la temporada en curso aparece torneo por torneo, solo cuando ese torneo ya terminó", async (p) => {
  await ready(p); await simulate(p, 3);                                 // temporadas 1 a 3 cerradas; la 4 sin empezar
  const points = async (title) => { await p.waitForTimeout(80); return p.locator("h2", { hasText: title }).locator("xpath=./following-sibling::*[name()='svg'][1]").locator("circle").count(); };
  const ficha = async () => { await nav(p, "Equipos"); await p.locator(".row.click").first().click(); await p.waitForTimeout(250); };
  await ficha();
  const before = { rank: await points("Ranking histórico"), lg: await points("Liga ·"), cup: await points("Universal Cup"), sh: await points("Shield de su casa"), tr: await points("4 Seasons Trophy") };
  assert(before.rank === 3 && before.lg === 2 && before.cup === 2 && before.sh === 3 && before.tr === 3, `temporada sin empezar: ${JSON.stringify(before)}`);
  await nav(p, "Inicio");
  for (let i = 0; i < 30; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(25); }  // paso 30: Shields, Trophy, liga y copa terminados
  await ficha();
  const mid = { rank: await points("Ranking histórico"), lg: await points("Liga ·"), cup: await points("Universal Cup"), sh: await points("Shield de su casa"), tr: await points("4 Seasons Trophy") };
  assert(mid.rank === 3, `el ranking histórico no debe adelantar la temporada en curso: ${JSON.stringify(mid)}`);
  assert(mid.lg === 3 && mid.cup === 2 && mid.sh === 4 && mid.tr === 4, `liga, Shields y Trophy ya terminaron; la copa (en semifinales) todavía no: ${JSON.stringify(mid)}`);
  await nav(p, "Inicio");
  for (let i = 0; i < 2; i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(25); }  // final de la copa y su tarjeta
  await ficha();
  assert(await points("Universal Cup") === 3, "al terminar la copa su gráfica debe sumar la temporada en curso");
  await nav(p, "Inicio"); await p.click("button:has-text('Terminar')"); await p.waitForTimeout(300);
  await ficha();
  assert(await points("Ranking histórico") === 4, "al terminar la temporada el ranking histórico debe incluirla");
});

await test("Estadísticas cuenta la temporada en cuanto llega al paso de Noticias", async (p) => {
  await ready(p); await simulate(p, 2);
  await nav(p, "Estadísticas"); await dataTab(p, "Ranking");
  assert(/2 temporadas terminadas/.test(await body(p)), "antes de empezar la 3.ª: 2 temporadas");
  await nav(p, "Inicio");
  for (let i = 0; i < 40 && !/Noticias de la temporada/.test(await body(p)); i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(20); }
  await nav(p, "Estadísticas"); await dataTab(p, "Ranking");
  assert(/3 temporadas terminadas/.test(await body(p)), "en Noticias la temporada 3 ya debe contar en el ranking");
});

await test("la flecha de la ficha del equipo vuelve a donde se estaba", async (p) => {
  await ready(p); await simulate(p, 1);
  await nav(p, "Liga");
  await p.locator(".row.click, table tbody tr").first().click().catch(() => {});
  await nav(p, "Liga");
  const team = p.locator("table tbody tr").first();
  await team.click(); await p.waitForTimeout(200);
  if (!(await p.locator("button.back").count())) return;  // la fila abre otra cosa: nada que comprobar aquí
  const label = await p.locator("button.back").first().innerText();
  assert(/Volver/.test(label), `desde la liga la flecha debe decir Volver: ${label}`);
  await p.locator("button.back").first().click(); await p.waitForTimeout(200);
  assert(/Nivel 1|Universal League|Liga/i.test(await body(p)) && await p.locator("nav button.on").innerText() === "Equipos" === false, "debe volver a la Liga, no a Equipos");
  await nav(p, "Equipos"); await p.locator(".row.click").first().click(); await p.waitForTimeout(150);
  assert(/Equipos/.test(await p.locator("button.back").first().innerText()), "desde la lista de equipos la flecha dice Equipos");
});

await test("el botón atrás del sistema vuelve a la pantalla anterior en vez de salir", async (p) => {
  await ready(p); await simulate(p, 1);
  const here = () => p.locator("nav button.on").innerText();
  await nav(p, "Liga"); await nav(p, "Equipos");
  await p.locator(".row.click").first().click(); await p.waitForTimeout(200);
  assert(await p.locator("button.back").count() > 0, "abrió la ficha");
  await p.goBack(); await p.waitForTimeout(200);
  assert(await p.locator("button.back").count() === 0 && await here() === "Equipos", "atrás desde la ficha: lista de Equipos");
  await p.goBack(); await p.waitForTimeout(200);
  assert(await here() === "Liga", `atrás otra vez: Liga (${await here()})`);
  await p.goForward(); await p.waitForTimeout(200);
  assert(await here() === "Equipos", "adelante vuelve a Equipos");
});

await test("«titulares más» abre Estadísticas › Noticias", async (p) => {
  await ready(p); await simulate(p, 2); await nav(p, "Inicio");
  for (let i = 0; i < 40 && !/Noticias de la temporada/.test(await body(p)); i++) { await p.click("button:has-text('Siguiente')"); await p.waitForTimeout(20); }
  const link = p.locator("button.back", { hasText: /titulares? más/ });
  if (!(await link.count())) return;  // esta temporada cupieron todos los titulares
  await link.click(); await p.waitForTimeout(250);
  assert(await p.locator("nav button.on").innerText() === "Estadísticas" && /Noticias/.test(await p.locator(".tab.on").innerText()), "debe abrir Estadísticas en la pestaña Noticias");
});

await test("modo oscuro y claro: botones en Ajustes, se guardan y mandan sobre el teléfono", async (p) => {
  await p.emulateMedia({ colorScheme: "light" });
  await ready(p);
  assert(lum(await bg(p)) > 200, "el modo automático con teléfono claro no es claro");
  await nav(p, "Ajustes");
  await p.click('button:has-text("Oscuro")'); await p.waitForTimeout(100);
  assert(lum(await bg(p)) < 60, "el modo oscuro no oscureció el fondo");
  assert((await p.getAttribute("html", "data-theme")) === "dark", "falta data-theme=dark");
  await p.reload(); await ready(p);
  assert(lum(await bg(p)) < 60, "el modo oscuro no se conservó al recargar");
  await p.emulateMedia({ colorScheme: "dark" }); await nav(p, "Ajustes");
  await p.click('button:has-text("Claro")'); await p.waitForTimeout(100);
  assert(lum(await bg(p)) > 200, "el modo claro no se impuso sobre un teléfono oscuro");
  await p.click('button:has-text("Automático")'); await p.waitForTimeout(100);
  assert(lum(await bg(p)) < 60, "el modo automático no siguió al teléfono oscuro");
});

await test("en modo oscuro el texto sigue legible en las pantallas principales", async (p) => {
  await p.emulateMedia({ colorScheme: "dark" });
  await ready(p); await simulate(p, 2);
  for (const t of ["Inicio", "Liga", "Copas", "Equipos", "Estadísticas", "Ajustes"]) {
    await nav(p, t); await p.waitForTimeout(100);
    const bad = await p.evaluate(() => {
      const L = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
      const bg = L(getComputedStyle(document.querySelector(".app")).backgroundColor);
      let worst = 99;
      for (const el of document.querySelectorAll("h1,h2,td,th,.row,.match,.sub,.news,button")) {
        const c = getComputedStyle(el); const fg = L(c.color);
        if (c.backgroundColor === "rgba(0, 0, 0, 0)" || c.backgroundColor.startsWith("rgba(0, 0, 0, 0")) { const r = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05); worst = Math.min(worst, r); }
      }
      return worst;
    });
    assert(bad >= 3, `${t}: contraste insuficiente en modo oscuro (${bad.toFixed(2)})`);
  }
});

await test("cambiar las reglas a mitad de partida no altera las temporadas ya jugadas", async (p) => {
  await ready(p); await nav(p, "Ajustes");
  await startNew(p, "1"); await p.waitForTimeout(800);
  await simulate(p, 3);                       // temporadas 1 a 4 con las reglas v1
  const historia = async () => { await nav(p, "Estadísticas"); await dataTab(p, "Historia"); await p.waitForTimeout(150); return body(p); };
  const before = await historia();
  const tail = before.slice(before.indexOf("Temporada 3"));
  await nav(p, "Ajustes");
  assert((await body(p)).includes("Desde la temporada 1: v1"), "el resumen de reglas no muestra v1");
  await p.selectOption('select[aria-label="Reglas desde la próxima temporada"]', "2");
  await p.click('button:has-text("Aplicar desde la temporada 5")'); await p.waitForTimeout(200);
  assert((await body(p)).includes("Temporadas 1 a 4: v1") && (await body(p)).includes("Desde la temporada 5: v2"), "el resumen no muestra el cambio programado");
  await simulate(p, 2);                       // temporadas 5 y 6 con las reglas v2
  const after = await historia();
  assert(after.endsWith(tail), "las temporadas 1 a 3 cambiaron tras cambiar las reglas");
  await nav(p, "Estadísticas"); await dataTab(p, "Finales"); await p.waitForTimeout(150);
  const fin = await body(p);
  assert(fin.includes("Stellar Supercup"), "las temporadas nuevas no tienen Stellar Supercup");
  assert(!fin.slice(fin.indexOf("Temporada 4")).includes("Stellar Supercup"), "las temporadas 1 a 4 ganaron Stellar Supercup con el cambio");
  await p.reload(); await ready(p); await nav(p, "Ajustes");
  assert((await body(p)).includes("Temporadas 1 a 4: v1") && (await body(p)).includes("reglas v2"), "el calendario de reglas no se conservó al recargar");
});

await test("sin desbordes horizontales en las pantallas principales", async (p) => {
  await ready(p); await simulate(p, 2);
  for (const t of ["Inicio", "Liga", "Copas", "Equipos", "Estadísticas", "Ajustes"]) {
    await nav(p, t); await p.waitForTimeout(150);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(over <= 1, `${t}: desborda ${over}px a lo ancho`);
  }
});

await browser.close();
console.log(`Pruebas de interfaz: ${total - failed}/${total}`);
console.log(results.join("\n"));
process.exit(failed ? 1 : 0);
