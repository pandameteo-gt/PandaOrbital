// Exporta resultados de PandaOrbital para compararlos con herramientas independientes. Uso: node tools/validacion/exportar.mjs salida.json
import { readFileSync, writeFileSync } from 'node:fs';
import { leerCSV } from '../../js/nucleo/formatos.js';
import * as O from '../../js/nucleo/orbita.js';
import { faseLunar } from '../../js/nucleo/luna.js';
import { buscarPasos, trayectoria } from '../../js/nucleo/pasos.js';

const cat = {};
for (const g of ['stations', 'visual', 'weather', 'gnss', 'resource', 'science', 'starlink'])
  for (const s of leerCSV(readFileSync(`data/orbital/${g}.csv`, 'utf8')).satelites) cat[s.NORAD_CAT_ID] ??= s;
const ids = [25544, 48274, 20580], l = Object.values(cat);
const toma = (f, n) => ids.push(...l.filter((x) => !ids.includes(x.NORAD_CAT_ID) && f(x)).slice(0, n).map((x) => x.NORAD_CAT_ID));
toma((x) => x.MEAN_MOTION > 13 && x.INCLINATION > 80, 5); toma((x) => x.MEAN_MOTION > 13 && x.INCLINATION < 75, 5);
toma((x) => x.NORAD_CAT_ID > 100000, 2); toma((x) => Math.abs(x.MEAN_MOTION - 2) < 0.2, 3); toma((x) => x.ECCENTRICITY > 0.3, 2);
const lugares = [['Guatemala', 14.64072, -90.51327, 1508], ['Quito', -0.2, -78.5, 2850], ['Madrid', 40.4, -3.7, 650], ['Ushuaia', -54.8, -68.3, 20], ['Longyearbyen', 78.22, 15.65, 10]];
const t0 = Date.parse(JSON.parse(readFileSync('data/orbital/manifiesto.json', 'utf8')).grupos.stations.descargado), t1 = t0 + 2 * 864e5, casos = [];
for (const id of ids) for (const [lugar, lat, lon, alt] of lugares) {
  const s = O.crearSatelite(cat[id]), o = O.crearObservador(lat, lon, alt), { pasos } = buscarPasos(s, o, t0, t1, {});
  casos.push({ omm: cat[id], lugar, lat, lon, alt, pasos: pasos.map((p) => ({ sale: p.sale, pone: p.pone, max: p.max, cambios: p.cambios })) });
}
const sombras = ids.map((id) => { const s = O.crearSatelite(cat[id]), o = O.crearObservador(0, 0, 0); return { id, cambios: trayectoria(s, o, t0, t0 + 6 * 36e5).filter((m) => m.cambio).map((m) => ({ t: m.t, cambio: m.cambio, p: m.e.slice(0, 3) })) }; });
const astros = []; const o = O.crearObservador(...lugares[0].slice(1));
for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2036, 0, 1); t += 37.31 * 864e5) astros.push({ t, sol: O.mirar(o, O.solFijo(t), true), luna: faseLunar(t, o) });
const iss = O.crearSatelite(cat[25544]), g = lugares[0];
const issPasos = buscarPasos(iss, O.crearObservador(...g.slice(1)), t0, t0 + 7 * 864e5, {}).pasos.map((p) => ({ sale: p.sale, pone: p.pone, max: p.max, clase: p.clase, cambios: p.cambios }));
const issPos = []; for (let t = iss.epoca; t < iss.epoca + 8 * 864e5; t += 6e5) { const e = O.estado(iss, t); issPos.push({ t, f: O.aFijo(e, O.gmst(t)) }); }
writeFileSync(process.argv[2], JSON.stringify({ t0, t1, casos, sombras, astros, iss: { epoca: iss.epoca, pasos: issPasos, pos: issPos } }));
