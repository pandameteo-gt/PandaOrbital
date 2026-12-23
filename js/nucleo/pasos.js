// Búsqueda de pasos y motor geométrico de visibilidad.
import { estado, aFijo, gmst, mirar, sol, sombra, nombreLuz, geodesicas, regimen } from './orbita.js';

export const CLASES = {
  favorable: 'Candidato favorable para observación', limitado: 'Candidato con condiciones limitadas',
  oscuro: 'No iluminado', diurno: 'Paso diurno', bajo: 'Paso por debajo de la elevación mínima',
};
// Criterios de clasificación propios de la aplicación (documentados; no son límites universales).
export const CRITERIOS = { elFavorable: 30, durFavorable: 60e3, distSimpleVista: 3000 };
const PREC = 50; // ms

/** Todo lo observable de un satélite en un instante, o null si no hay solución. */
export function muestra(sat, obs, t) {
  const e = estado(sat, t); if (!e) return null;
  const g = gmst(t), f = aFijo(e, g), s = sol(t), v = mirar(obs, f), fr = sombra(e, s);
  return { t, az: v.az, el: v.el, dist: v.dist, luz: nombreLuz(fr), fr, sol: mirar(obs, aFijo(s, g), true).el, e, f };
}

const biseccion = (f, a, b) => { const fa = f(a); while (b - a > PREC) { const m = (a + b) / 2; if (f(m) === fa) a = m; else b = m; } return b; };
function maximo(f, a, b) {
  const k = 0.6180339887; let c = b - k * (b - a), d = a + k * (b - a), fc = f(c), fd = f(d);
  while (b - a > PREC) { if (fc > fd) { b = d; d = c; fd = fc; c = b - k * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + k * (b - a); fd = f(d); } }
  return (a + b) / 2;
}

/**
 * Pasos sobre el horizonte geométrico (0°) entre t0 y t1.
 * op: { elMin (°), solMax (°) }. Devuelve { pasos, error }.
 */
export function buscarPasos(sat, obs, t0, t1, op) {
  const el = (t) => { const e = estado(sat, t); return e ? mirar(obs, aFijo(e, gmst(t))).el : -90; };
  if (!estado(sat, t0)) return { pasos: [], error: 'SGP4 no ofrece una solución válida en esta fecha (elementos no válidos u órbita decaída)' };
  const P = sat.periodo * 60e3, h = Math.min(P / 90 * (1 - sat.omm.ECCENTRICITY) ** 1.5, 600e3);
  const margen = P < 225 * 60e3 ? 45 * 60e3 : 0, ini = t0 - margen, fin = t1 + margen;
  // Muestreo grueso más los máximos locales afinados, para no perder pasos breves y rasantes.
  const n = []; let a = null, b = null;
  for (let t = ini; ; t += h) {
    const u = Math.min(t, fin), c = [u, el(u)];
    if (a && b && b[1] >= a[1] && b[1] > c[1] && b[1] > -25) { const m = maximo(el, a[0], c[0]), em = el(m); n.pop(); if (m < b[0]) n.push([m, em, 1], b); else n.push(b, [m, em, 1]); }
    n.push(c); a = b; b = c; if (u >= fin) break;
  }
  const arriba = (t) => el(t) > 0, pasos = []; let sube = n[0][1] > 0 ? null : undefined, max = n[0];
  for (let i = 1; i < n.length; i++) {
    const p = n[i - 1], q = n[i];
    if (p[1] <= 0 && q[1] > 0) { sube = biseccion(arriba, p[0], q[0]); max = q; }
    if (sube !== undefined && q[1] > max[1]) max = q;
    if (p[1] > 0 && q[1] <= 0) { agrega(sube, biseccion(arriba, p[0], q[0]), max[0]); sube = undefined; }
  }
  if (sube !== undefined) agrega(sube, null, max[0]);
  function agrega(s, b, m) {
    if ((b ?? fin) <= t0 || (s ?? ini) >= t1) return;
    pasos.push(analizar(sat, obs, { sale: s, pone: b, desde: s ?? ini, hasta: b ?? fin, max: m }, op));
  }
  return { pasos };
}

/** Puntos de la trayectoria aparente, con los cambios de iluminación afinados. */
export function trayectoria(sat, obs, a, b) {
  const paso = Math.max(5e3, Math.min(120e3, (b - a) / 90)), r = []; let ant = null;
  for (let t = a; ; t += paso) {
    const m = muestra(sat, obs, Math.min(t, b)); if (!m) break;
    if (ant && ant.luz !== m.luz) {
      // Hasta dos cambios por intervalo: luz -> penumbra -> umbra (o al revés).
      let x = ant.t, l = ant.luz;
      for (let k = 0; k < 3 && l !== m.luz; k++) { const y = biseccion((q) => muestra(sat, obs, q).luz === l, x, m.t), z = muestra(sat, obs, y); r.push({ ...z, cambio: `${l}>${z.luz}` }); x = y; l = z.luz; }
    }
    r.push(m); ant = m; if (t >= b) break;
  }
  return r;
}

export function analizar(sat, obs, p, { elMin = 10, solMax = -6 } = {}) {
  const tr = trayectoria(sat, obs, p.desde, p.hasta), M = muestra(sat, obs, p.max);
  const cumple = (m) => m.el >= elMin && m.sol <= solMax && m.luz !== 'umbra', util = (m) => m.el >= elMin;
  const con = [...tr, M].sort((x, y) => x.t - y.t), ventanas = [];
  let ini = null, ant = null, pico = null, alto = false, noche = false;
  const cierra = (t) => { ventanas.push({ ini, fin: t, dur: t - ini, elMax: pico.el, azMax: pico.az, distMax: pico.dist, tMax: pico.t }); ini = null; };
  for (const m of con) {
    if (util(m)) { alto = true; if (m.sol <= solMax) noche = true; }
    const ok = cumple(m);
    if (ok && ini === null) { ini = ant ? biseccion((t) => cumple(muestra(sat, obs, t)), ant.t, m.t) : m.t; pico = m; }
    if (ok && m.el > pico.el) pico = m;
    if (!ok && ini !== null) cierra(biseccion((t) => cumple(muestra(sat, obs, t)), ant.t, m.t));
    ant = m;
  }
  if (ini !== null) cierra(ant.t);
  let clase, motivo = [];
  if (!alto) clase = 'bajo';
  else if (ventanas.length) {
    const v = ventanas.reduce((x, y) => (y.elMax > x.elMax ? y : x));
    if (v.distMax > CRITERIOS.distSimpleVista) motivo.push(`está a ${Math.round(v.distMax).toLocaleString('es-GT')} km: a esa distancia lo habitual es necesitar instrumentos`);
    if (v.elMax < CRITERIOS.elFavorable) motivo.push(`no pasa de ${v.elMax.toFixed(0)}° en el tramo visible`);
    if (v.dur < CRITERIOS.durFavorable) motivo.push('el tramo visible dura menos de un minuto');
    clase = motivo.length ? 'limitado' : 'favorable';
  } else clase = noche ? 'oscuro' : 'diurno';
  const lado = (t) => { if (t === null) return null; const m = muestra(sat, obs, t); return { t, az: m.az, el: m.el, dist: m.dist }; };
  const g = geodesicas(M.f);
  return {
    id: sat.id, nombre: sat.nombre, regimen: regimen(sat), epoca: sat.epoca, sale: lado(p.sale), pone: lado(p.pone), desde: p.desde, hasta: p.hasta,
    max: { t: M.t, az: M.az, el: M.el, dist: M.dist, luz: M.luz, sol: M.sol, alt: g.alt, vel: Math.hypot(M.e[3], M.e[4], M.e[5]) },
    ventanas, clase, motivo, cambios: tr.filter((m) => m.cambio).map((m) => ({ t: m.t, cambio: m.cambio, el: m.el, az: m.az })), elMin, solMax,
  };
}
