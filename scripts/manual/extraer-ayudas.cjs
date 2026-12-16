// Saca las ayudas («¿Cómo funciona?») que ya están escritas dentro de las páginas (<InfoModulo secciones=...>) y las de
// lib/ayudaEquipos.js, para incluirlas en el manual. Uso: node scripts/manual/extraer-ayudas.cjs salida.json
const fs = require('fs');
const files = require('child_process').execSync('grep -rl "<InfoModulo" app', { encoding: 'utf8' }).trim().split('\n');
function balanced(s, i) {
  const o = s[i], c = o === '{' ? '}' : ']';
  let d = 0, q = null;
  for (let j = i; j < s.length; j++) {
    const ch = s[j];
    if (q) { if (ch.charCodeAt(0) === 92) { j++; continue; } if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; continue; }
    if (ch === o) d++; else if (ch === c) { d--; if (!d) return s.slice(i, j + 1); }
  }
}
const out = {};
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  let i = 0;
  const r = f.replace('app/(app)', '').replace('/page.js', '') || '/';
  while ((i = s.indexOf('<InfoModulo', i)) >= 0) {
    const si = s.indexOf('secciones={', i);
    // <InfoModulo titulo="…" /> sin secciones (toma el texto del manual): no hay nada que extraer.
    const fin = s.indexOf('/>', i);
    if (si < 0 || (fin >= 0 && fin < si)) { i += 11; continue; }
    let expr = balanced(s, si + 10).slice(1, -1).trim();
    const t = s.slice(i, si).match(/titulo=\{?"([^"]+)"/);
    if (/^[A-Z_]+$/.test(expr)) { const k = s.indexOf('const ' + expr); expr = balanced(s, s.indexOf('[', k)); }
    let val;
    try { val = eval('(' + expr + ')'); } catch (e) { val = 'ERR ' + e.message + ' ' + expr.slice(0, 80); }
    (out[r] = out[r] || []).push({ titulo: t && t[1], secciones: val });
    i = si + 5;
  }
}
// Las de Equipos están en lib/ayudaEquipos.js (las páginas las importan por nombre).
const os = require('os'), path = require('path');
const tmp = path.join(os.tmpdir(), 'ayudaEquipos-' + process.pid + '.mjs');
fs.copyFileSync('lib/ayudaEquipos.js', tmp);
import(require('url').pathToFileURL(tmp).href).then((m) => {
  const eq = { '/inventarios/equipos': m.AYUDA_EQUIPOS, '/inventarios/ordenes-mantenimiento': m.AYUDA_ORDENES, '/inventarios/planes-mantenimiento': m.AYUDA_PLANES, '/inventarios/programaciones-mantenimiento': m.AYUDA_PROGRAMACIONES, '/inventarios/repuestos': m.AYUDA_REPUESTOS };
  for (const [r, sec] of Object.entries(eq)) out[r] = [{ titulo: (out[r] && out[r][0].titulo) || 'Piezas y repuestos', secciones: sec }];
  fs.unlinkSync(tmp);
  fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
  console.log('Ayudas existentes:', Object.keys(out).length);
});
