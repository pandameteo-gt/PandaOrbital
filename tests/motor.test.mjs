import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { leerCSV, leerElementos, normalizar } from '../js/nucleo/formatos.js';
import * as O from '../js/nucleo/orbita.js';
import { buscarPasos, analizar, muestra, trayectoria, CLASES } from '../js/nucleo/pasos.js';
import { faseLunar } from '../js/nucleo/luna.js';

const casi = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m ?? ''} ${a} ≠ ${b} ±${d}`);
const ISS = leerCSV(readFileSync('tests/referencias/iss-2026-12-23.csv', 'utf8')).satelites[0];
const GT = O.crearObservador(14.64072, -90.51327, 1508), sat = O.crearSatelite(ISS), T0 = Date.parse('2026-12-23T17:00:00Z'), DIA = 864e5;

test('azimut, elevación y distancia en direcciones conocidas', () => {
  const o = O.crearObservador(0, 0, 0);
  let v = O.mirar(o, [O.A + 400, 0, 0]); casi(v.el, 90, 1e-9); casi(v.dist, 400, 1e-9);
  v = O.mirar(o, [O.A, 0, 100]); casi(v.az, 0, 1e-9); casi(v.el, 0, 1e-9);
  v = O.mirar(o, [O.A, 100, 0]); casi(v.az, 90, 1e-9); v = O.mirar(o, [O.A, -100, 0]); casi(v.az, 270, 1e-9); v = O.mirar(o, [O.A, 0, -100]); casi(v.az, 180, 1e-9);
});
test('conversión geodésica de ida y vuelta (WGS-84)', () => {
  for (const [la, lo, h] of [[14.64, -90.51, 1508], [0, 0, 0], [-54.8, -68.3, 400e3], [89.9, 10, 20e6], [45, 179.9, 36e6]]) {
    const g = O.geodesicas(O.crearObservador(la, lo, h).r); casi(g.lat, la, 1e-8); casi(g.lon, lo, 1e-8); casi(g.alt, h / 1000, 1e-5);
  }
});
test('altitud solar en solsticio y equinoccio', () => {
  // Solsticio de junio de 2026: 21-jun 08:24 UTC, declinación ≈ +23.44°
  const s = O.sol(Date.parse('2026-06-21T08:24:00Z')); casi(Math.asin(s[2] / Math.hypot(...s)) * O.GRA, 23.44, 0.02);
  const e = O.sol(Date.parse('2026-03-20T14:46:00Z')); casi(Math.asin(e[2] / Math.hypot(...e)) * O.GRA, 0, 0.02);
});
test('sombra: luz, umbra y penumbra', () => {
  const s = [O.UA, 0, 0];
  assert.equal(O.nombreLuz(O.sombra([7000, 0, 0], s)), 'luz'); assert.equal(O.nombreLuz(O.sombra([-7000, 0, 0], s)), 'umbra');
  assert.equal(O.nombreLuz(O.sombra([0, 7000, 0], s)), 'luz'); assert.equal(O.nombreLuz(O.sombra([-7000, O.A + 1, 0], s)), 'penumbra');
  const f = O.sombra([-7000, O.A, 0], s); assert.ok(f > 0.4 && f < 0.6);
  // Más allá del vértice del cono de umbra (~1.38 millones de km) nunca hay eclipse total.
  assert.notEqual(O.nombreLuz(O.sombra([-1.6e6, 0, 0], s)), 'umbra');
  // El achatamiento adelanta la salida de la sombra sobre los polos.
  assert.equal(O.nombreLuz(O.sombra([-7000, 0, O.B + 34], s)), 'luz'); assert.notEqual(O.nombreLuz(O.sombra([-7000, O.B + 34, 0], s)), 'luz');
});
test('pasos de la ISS: orden, horizonte y máximo', () => {
  const { pasos } = buscarPasos(sat, GT, T0, T0 + 7 * DIA, {}); assert.ok(pasos.length > 25 && pasos.length < 45);
  for (const p of pasos) {
    assert.ok(p.sale.t < p.max.t && p.max.t < p.pone.t); casi(p.sale.el, 0, 0.01); casi(p.pone.el, 0, 0.01);
    for (const m of trayectoria(sat, GT, p.desde, p.hasta)) assert.ok(m.el <= p.max.el + 1e-3);
    for (const v of p.ventanas) for (const t of [v.ini + 100, (v.ini + v.fin) / 2, v.fin - 100]) { const m = muestra(sat, GT, t); assert.ok(m.el >= 9.99 && m.sol <= -5.99 && m.luz !== 'umbra'); }
    assert.ok(CLASES[p.clase]); assert.ok(p.max.alt > 380 && p.max.alt < 450); assert.ok(p.max.vel > 7.5 && p.max.vel < 7.8);
  }
});
test('clasificación: diurno, no iluminado, bajo y visible aparecen con sentido', () => {
  const cat = leerCSV(readFileSync('data/orbital/visual.csv', 'utf8')).satelites.slice(0, 60).map((x) => O.crearSatelite(x)), v = {};
  const t0 = Math.max(T0, ...cat.map((s) => s.epoca));
  for (const s of cat) for (const p of buscarPasos(s, GT, t0, t0 + DIA, {}).pasos) {
    v[p.clase] = (v[p.clase] ?? 0) + 1;
    if (p.clase === 'bajo') assert.ok(p.max.el < 10);
    if (p.clase === 'diurno') { assert.equal(p.ventanas.length, 0); assert.ok(p.max.sol > -6.5); }
    if (p.clase === 'oscuro') assert.equal(p.ventanas.length, 0);
    if (p.clase === 'favorable') { assert.ok(p.ventanas.some((w) => w.elMax >= 30)); assert.equal(p.motivo.length, 0); }
    if (p.clase === 'limitado') assert.ok(p.motivo.length);
  }
  for (const k of Object.keys(CLASES)) assert.ok(v[k] > 0, k);
});
test('un umbral solar más estricto nunca amplía el intervalo visible', () => {
  const cat = leerCSV(readFileSync('data/orbital/visual.csv', 'utf8')).satelites.slice(0, 40).map((x) => O.crearSatelite(x)), t0 = Math.max(T0, ...cat.map((s) => s.epoca));
  const suma = (solMax) => cat.reduce((a, s) => a + buscarPasos(s, GT, t0, t0 + DIA, { solMax }).pasos.reduce((b, p) => b + p.ventanas.reduce((c, v) => c + v.dur, 0), 0), 0);
  const [c, n, a] = [-6, -12, -18].map(suma); assert.ok(c > n && n > a && a > 0);
});
test('satélites geoestacionarios: siempre sobre o bajo el horizonte', () => {
  const g = O.crearSatelite({ ...ISS, MEAN_MOTION: 1.00273, ECCENTRICITY: 0.0001, INCLINATION: 0.02, BSTAR: 0, MEAN_MOTION_DOT: 0 }); assert.equal(O.regimen(g), 'GEO');
  const lon = O.describir(g, T0).lon, r = (l) => buscarPasos(g, O.crearObservador(10, l, 0), T0, T0 + DIA, {}).pasos;
  const cerca = r(lon + 5); assert.equal(cerca.length, 1); assert.equal(cerca[0].sale, null); assert.equal(cerca[0].pone, null); assert.equal(r(lon + 180).length, 0);
});
test('órbita decaída o elementos inválidos', () => {
  const viejo = O.crearSatelite({ ...ISS, BSTAR: 0.02, MEAN_MOTION: 16.2 }); assert.equal(O.vigencia(viejo, T0 + 40 * DIA).nivel, 'antiguo');
  const r = buscarPasos(viejo, GT, T0 + 60 * DIA, T0 + 61 * DIA, {}); assert.equal(r.pasos.length, 0); assert.match(r.error, /válida/);
  for (const c of [{ EPOCH: 'ayer' }, { MEAN_MOTION: 0 }, { ECCENTRICITY: 1.2 }, { NORAD_CAT_ID: '12345678901' }, { BSTAR: '' }]) assert.throws(() => normalizar({ ...ISS, ...c }));
});
test('identificadores NORAD de más de cinco dígitos', () => {
  for (const id of [101382, 799500123]) assert.equal(O.crearSatelite({ ...ISS, NORAD_CAT_ID: String(id) }).id, id);
  assert.ok(leerCSV(readFileSync('data/orbital/starlink.csv', 'utf8')).satelites.some((s) => s.NORAD_CAT_ID > 99999));
});
test('CSV, JSON y TLE dan la misma órbita', () => {
  const l1 = '1 25544U 98067A   08264.51782528 -.00002182  00000-0 -11606-4 0  2927', l2 = '2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391563537';
  const t = leerElementos(`ISS (ZARYA)\n${l1}\n${l2}`); assert.equal(t.formato, 'TLE'); assert.equal(t.satelites[0].EPOCH.slice(0, 19), '2008-09-20T12:25:40');
  const j = leerElementos(JSON.stringify(t.satelites)), k = Object.keys(t.satelites[0]), c = leerElementos(k.join() + '\n' + k.map((x) => t.satelites[0][x]).join());
  assert.equal(j.formato, 'OMM JSON'); assert.equal(c.formato, 'OMM CSV');
  const p = [t, j, c].map((x) => { const s = O.crearSatelite(x.satelites[0]); return O.estado(s, s.epoca + 864e5); });
  for (const q of p) for (let i = 0; i < 3; i++) casi(q[i], p[0][i], 1e-6);
  assert.equal(leerElementos(`${l1.slice(0, 68)}0\n${l2}`).errores.length, 1); assert.throws(() => leerElementos('hola'));
});
test('Luna: fases conocidas de 2026', () => {
  assert.ok(faseLunar(Date.parse('2026-08-12T17:37:00Z')).iluminacion < 0.002); // eclipse solar total
  assert.ok(faseLunar(Date.parse('2026-03-03T11:38:00Z')).iluminacion > 0.998); // eclipse lunar total
});
