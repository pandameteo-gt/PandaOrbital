// Propagación y geometría. Unidades: km, km/s, radianes internamente y grados en las salidas. Tiempo: ms UTC (época Unix).
// Marcos: SGP4 entrega TEME; se gira a un marco fijo a la Tierra con GMST (IAU-82). Se desprecian el movimiento del
// polo y UT1-UTC (< 0.9 s), cuyo efecto es menor que el error propio de los elementos GP. Ver docs/METODOLOGIA.md.
import { sgp4, gstime, sunPos, shadowFraction } from '../vendor/satellite.js';
import { aSatrec, normalizar } from './formatos.js';

export const RAD = Math.PI / 180, GRA = 180 / Math.PI;
export const A = 6378.137, F = 1 / 298.257223563, E2 = F * (2 - F), B = A * (1 - F); // WGS-84
export const UA = 149597870.7;
const JD0 = 2440587.5, DIA = 86400e3;
export const aJD = (ms) => ms / DIA + JD0;
export const gmst = (ms) => gstime(aJD(ms));

// Nombres reconocibles para los tres objetos principales; el catálogo usa siglas o nombres de módulos.
const ALIAS = { 25544: 'ISS (ZARYA)', 48274: 'Tiangong (CSS TIANHE)', 20580: 'Hubble (HST)' };

export function crearSatelite(registro, origen = {}) {
  const omm = normalizar(registro), rec = aSatrec(omm);
  return { id: omm.NORAD_CAT_ID, nombre: ALIAS[omm.NORAD_CAT_ID] ?? omm.OBJECT_NAME, omm, rec, epoca: (rec.jdsatepoch - JD0) * DIA, periodo: 1440 / omm.MEAN_MOTION, ...origen };
}

/** Estado TEME [x,y,z,vx,vy,vz] o null si SGP4 no da una solución válida. */
export function estado(sat, ms) {
  const e = sgp4(sat.rec, (ms - sat.epoca) / 60e3);
  if (!e || !e.position || !Number.isFinite(e.position.x)) return null;
  const p = e.position, v = e.velocity;
  const r = Math.hypot(p.x, p.y, p.z);
  if (r < A - 25) return null; // bajo la superficie: órbita ya decaída
  return [p.x, p.y, p.z, v.x, v.y, v.z];
}

/** Gira un vector del marco inercial al fijo a la Tierra. */
export function aFijo(p, g) { const c = Math.cos(g), s = Math.sin(g); return [p[0] * c + p[1] * s, p[1] * c - p[0] * s, p[2]]; }

export function geodesicas(f) {
  const p = Math.hypot(f[0], f[1]), lon = Math.atan2(f[1], f[0]);
  let lat = Math.atan2(f[2], p * (1 - E2)), n = A;
  for (let i = 0; i < 6; i++) { const s = Math.sin(lat); n = A / Math.sqrt(1 - E2 * s * s); lat = Math.atan2(f[2] + E2 * n * s, p); }
  const s = Math.sin(lat), c = Math.cos(lat);
  const alt = Math.abs(c) > 0.1 ? p / c - n : f[2] / s - n * (1 - E2);
  return { lat: lat * GRA, lon: lon * GRA, alt };
}

export function crearObservador(lat, lon, altM = 0) {
  const f = lat * RAD, l = lon * RAD, h = altM / 1000, s = Math.sin(f), c = Math.cos(f), n = A / Math.sqrt(1 - E2 * s * s);
  return { lat, lon, altM, sf: s, cf: c, sl: Math.sin(l), cl: Math.cos(l), r: [(n + h) * c * Math.cos(l), (n + h) * c * Math.sin(l), (n * (1 - E2) + h) * s] };
}

/** Azimut (desde el norte hacia el este), elevación geométrica sin refracción y distancia. */
export function mirar(o, f, direccion = false) {
  const x = f[0] - (direccion ? 0 : o.r[0]), y = f[1] - (direccion ? 0 : o.r[1]), z = f[2] - (direccion ? 0 : o.r[2]);
  const e = -o.sl * x + o.cl * y, n = -o.sf * o.cl * x - o.sf * o.sl * y + o.cf * z, u = o.cf * o.cl * x + o.cf * o.sl * y + o.sf * z;
  const d = Math.hypot(x, y, z);
  return { az: (Math.atan2(e, n) * GRA + 360) % 360, el: Math.asin(u / d) * GRA, dist: d };
}

/** Posición geocéntrica del Sol en km, marco ecuatorial medio de la fecha (Vallado; error publicado ~0.01°). */
export function sol(ms) { const { rsun: s } = sunPos(aJD(ms)); return [s.x * UA, s.y * UA, s.z * UA]; }
export const solFijo = (ms) => aFijo(sol(ms), gmst(ms));
export const altitudSol = (o, ms) => mirar(o, solFijo(ms), true).el;

/**
 * Fracción del disco solar tapada por la Tierra vista desde el satélite: 0 = iluminado, 1 = umbra, intermedio = penumbra.
 * El eje polar se escala por a/b para tratar el elipsoide como esfera. No incluye refracción atmosférica.
 */
export function sombra(p, s) {
  const k = A / B;
  return shadowFraction({ x: s[0] / UA, y: s[1] / UA, z: s[2] * k / UA }, { x: p[0], y: p[1], z: p[2] * k });
}
export const nombreLuz = (f) => (f <= 0 ? 'luz' : f >= 1 ? 'umbra' : 'penumbra');

/** Todo lo que se muestra de un satélite en un instante. */
export function describir(sat, ms, obs) {
  const e = estado(sat, ms);
  if (!e) return null;
  const f = aFijo(e, gmst(ms)), g = geodesicas(f), s = sombra(e, sol(ms));
  return { ...g, teme: e, fijo: f, vel: Math.hypot(e[3], e[4], e[5]), sombra: s, luz: nombreLuz(s), ...(obs ? mirar(obs, f) : {}) };
}

/** Semiángulo central (rad) de la huella donde el satélite supera la elevación dada. Tierra esférica local. */
export function radioHuella(altKm, elMin = 0) { const e = elMin * RAD, R = 6371.0088; return Math.acos((R / (R + altKm)) * Math.cos(e)) - e; }

/** Círculo sobre la esfera: lista de [lon, lat]. */
export function circulo(lat, lon, radio, n = 120) {
  const f = lat * RAD, l = lon * RAD, r = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI, s = Math.sin(f) * Math.cos(radio) + Math.cos(f) * Math.sin(radio) * Math.cos(a);
    r.push([(((l + Math.atan2(Math.sin(a) * Math.sin(radio) * Math.cos(f), Math.cos(radio) - Math.sin(f) * s)) * GRA + 540) % 360) - 180, Math.asin(s) * GRA]);
  }
  return r;
}

export function regimen(sat) {
  const e = sat.omm.ECCENTRICITY, n = sat.omm.MEAN_MOTION;
  if (e >= 0.25) return 'HEO';
  if (n > 11.25) return 'LEO';
  if (Math.abs(n - 1.0027) < 0.05) return 'GEO';
  return 'MEO';
}

/** Vigencia de los elementos. Umbrales propios de la aplicación, no límites físicos. */
export function vigencia(sat, ms) {
  const dias = (ms - sat.epoca) / DIA, a = Math.abs(dias), [x, y] = regimen(sat) === 'LEO' ? [3, 7] : [7, 21];
  return { dias, nivel: a <= x ? 'vigente' : a <= y ? 'envejecido' : 'antiguo' };
}
