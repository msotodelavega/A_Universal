// Genera los íconos de la PWA (public/*.png). Uso: node scripts/make-icons.cjs
const { chromium } = require("playwright");
const fs = require("node:fs");

const COLORS = ["#6BAA4F", "#E2A91F", "#C4622D", "#4A7FB5"]; // Primavera, Verano, Otoño, Invierno
function svg(size, { rounded, r }) {
  const c = size / 2, R = size * r;
  const arc = (a0, a1) => {
    const p = (a) => [c + R * Math.cos(a), c + R * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${c},${c} L${x0},${y0} A${R},${R} 0 0 1 ${x1},${y1} Z`;
  };
  const sectors = COLORS.map((col, i) => `<path d="${arc((i * Math.PI) / 2 - Math.PI / 4, ((i + 1) * Math.PI) / 2 - Math.PI / 4)}" fill="${col}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" rx="${rounded ? size * 0.22 : 0}" fill="#1A1A1A"/>${sectors}
<circle cx="${c}" cy="${c}" r="${R}" fill="none" stroke="#FAFAF8" stroke-width="${size * 0.025}"/></svg>`;
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const jobs = [["icon-192.png", 192, { rounded: true, r: 0.34 }], ["icon-512.png", 512, { rounded: true, r: 0.34 }],
    ["icon-maskable-512.png", 512, { rounded: false, r: 0.27 }], ["apple-touch-icon.png", 180, { rounded: false, r: 0.31 }]];
  for (const [name, size, opt] of jobs) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<body style="margin:0;background:transparent">${svg(size, opt)}</body>`);
    await p.screenshot({ path: `public/${name}`, omitBackground: true });
  }
  await b.close();
  console.log("íconos listos");
})();
