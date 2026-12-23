// Lectura de elementos GP: CSV y JSON con palabras clave OMM (CCSDS 502.0-B) y, como complemento, TLE/3LE.
// Los identificadores NORAD se tratan como enteros de 1 a 9 dígitos.
import { json2satrec, twoline2satrec, alpha5ToNumber } from '../vendor/satellite.js';

const NUMERICOS = ['MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR', 'MEAN_MOTION_DOT', 'MEAN_MOTION_DDOT'];
const OBLIGATORIOS = ['EPOCH', 'NORAD_CAT_ID', 'MEAN_MOTION', 'ECCENTRICITY', 'INCLINATION', 'RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR'];

/** Normaliza y comprueba un registro OMM. Lanza un error si no sirve para propagar. */
export function normalizar(o) {
  for (const k of OBLIGATORIOS) if (o[k] === undefined || o[k] === null || String(o[k]).trim() === '') throw new Error(`falta ${k}`);
  const id = String(o.NORAD_CAT_ID).trim();
  if (!/^\d{1,9}$/.test(id)) throw new Error(`identificador NORAD no válido: ${id}`);
  if (o.MEAN_ELEMENT_THEORY && !/^SGP/i.test(o.MEAN_ELEMENT_THEORY)) throw new Error(`teoría ${o.MEAN_ELEMENT_THEORY} no compatible con SGP4`);
  const r = { OBJECT_NAME: String(o.OBJECT_NAME ?? '').trim() || `NORAD ${Number(id)}`, OBJECT_ID: String(o.OBJECT_ID ?? '').trim(), NORAD_CAT_ID: Number(id) };
  r.EPOCH = String(o.EPOCH).trim().replace(' ', 'T').replace(/Z$/, '');
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?$/.test(r.EPOCH) || Number.isNaN(Date.parse(r.EPOCH + 'Z'))) throw new Error('época no válida');
  for (const k of NUMERICOS) { r[k] = Number(o[k] ?? 0); if (!Number.isFinite(r[k])) throw new Error(`${k} no es numérico`); }
  if (r.MEAN_MOTION <= 0 || r.MEAN_MOTION > 18) throw new Error('movimiento medio fuera de rango');
  if (r.ECCENTRICITY < 0 || r.ECCENTRICITY >= 1) throw new Error('excentricidad fuera de rango');
  if (r.INCLINATION < 0 || r.INCLINATION > 180) throw new Error('inclinación fuera de rango');
  return r;
}

function campos(linea) {
  if (!linea.includes('"')) return linea.split(',');
  const s = []; let c = '', q = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (q) { if (ch === '"') { if (linea[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { s.push(c); c = ''; } else c += ch;
  }
  s.push(c); return s;
}

function reunir(lista) {
  const satelites = [], errores = [];
  lista.forEach((f, i) => { try { satelites.push(normalizar(f())); } catch (e) { errores.push({ registro: i + 1, motivo: e.message }); } });
  return { satelites, errores };
}

export function leerCSV(texto) {
  const l = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((x) => x.trim());
  const cab = campos(l.shift() ?? '').map((x) => x.trim());
  if (!cab.includes('NORAD_CAT_ID') || !cab.includes('EPOCH')) throw new Error('el CSV no tiene encabezados OMM');
  return reunir(l.map((x) => () => { const v = campos(x); if (v.length !== cab.length) throw new Error('número de columnas incorrecto'); return Object.fromEntries(cab.map((k, i) => [k, v[i]])); }));
}

export function leerJSON(texto) {
  const d = JSON.parse(texto);
  return reunir((Array.isArray(d) ? d : [d]).map((o) => () => o));
}

const suma = (l) => { let s = 0; for (const c of l.slice(0, 68)) s += c === '-' ? 1 : c >= '0' && c <= '9' ? +c : 0; return s % 10; };
const expo = (s) => { const t = s.trim(); if (!t) return 0; const m = /^([+-]?)\.?(\d+)([+-]\d)$/.exec(t.replace(/\s/g, '')); return m ? Number(`${m[1]}0.${m[2]}e${m[3]}`) : Number.NaN; };

/** Convierte un par de líneas TLE a campos OMM, con comprobación de suma. */
export function tleAOmm(l1, l2, nombre) {
  if (l1.length < 68 || l2.length < 68) throw new Error('línea TLE incompleta');
  for (const l of [l1, l2]) if (l.length >= 69 && Number(l[68]) !== suma(l)) throw new Error('suma de comprobación incorrecta');
  if (l1.slice(2, 7) !== l2.slice(2, 7)) throw new Error('las líneas TLE no corresponden al mismo objeto');
  const aa = Number(l1.slice(18, 20)), dia = Number(l1.slice(20, 32));
  const ms = Date.UTC(aa < 57 ? 2000 + aa : 1900 + aa, 0, 1) + (dia - 1) * 86400e3;
  const ent = Math.floor(ms), micro = Math.round((ms - ent) * 1000);
  const des = l1.slice(9, 17).trim();
  return {
    OBJECT_NAME: nombre, OBJECT_ID: des ? `${Number(des.slice(0, 2)) < 57 ? 20 : 19}${des.slice(0, 2)}-${des.slice(2)}` : '',
    NORAD_CAT_ID: alpha5ToNumber(l1.slice(2, 7)),
    EPOCH: new Date(ent + (micro === 1000 ? 1 : 0)).toISOString().slice(0, -1) + String(micro % 1000).padStart(3, '0'),
    INCLINATION: l2.slice(8, 16), RA_OF_ASC_NODE: l2.slice(17, 25), ECCENTRICITY: `0.${l2.slice(26, 33).replace(/\s/g, '0')}`,
    ARG_OF_PERICENTER: l2.slice(34, 42), MEAN_ANOMALY: l2.slice(43, 51), MEAN_MOTION: l2.slice(52, 63),
    MEAN_MOTION_DOT: l1.slice(33, 43).replace(/\s/g, ''), MEAN_MOTION_DDOT: expo(l1.slice(44, 52)), BSTAR: expo(l1.slice(53, 61)),
  };
}

export function leerTLE(texto) {
  const l = texto.split(/\r?\n/).map((x) => x.trimEnd()).filter(Boolean), f = [];
  for (let i = 0; i < l.length; i++) {
    if (l[i].startsWith('1 ') && l[i + 1]?.startsWith('2 ')) {
      const a = l[i], b = l[i + 1], previo = l[i - 1], n = previo && !/^[12] /.test(previo) ? previo.replace(/^0 /, '').trim() : '';
      f.push(() => tleAOmm(a, b, n)); i++;
    }
  }
  return reunir(f);
}

/** Detecta el formato de un texto pegado o de un archivo y lo lee. */
export function leerElementos(texto) {
  const t = texto.trim();
  if (!t) throw new Error('no hay datos');
  if (t[0] === '[' || t[0] === '{') return { formato: 'OMM JSON', ...leerJSON(t) };
  if (/NORAD_CAT_ID/.test(t.split('\n', 1)[0])) return { formato: 'OMM CSV', ...leerCSV(t) };
  if (/^1 .{60,}\r?\n2 /m.test(t)) return { formato: 'TLE', ...leerTLE(t) };
  throw new Error('formato no reconocido: use CSV u OMM en JSON, o TLE');
}

export const aSatrec = (omm) => json2satrec(omm);
export { twoline2satrec };
