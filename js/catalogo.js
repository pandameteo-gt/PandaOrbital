// Catálogos orbitales publicados junto a la aplicación. El navegador nunca consulta a CelesTrak.
import { leerCSV, leerElementos } from './nucleo/formatos.js';
import { crearSatelite } from './nucleo/orbita.js';
import { E, cambia } from './estado.js';

export const CATEGORIAS = [
  { id: 'iss', nombre: 'Estación Espacial Internacional (ISS)', grupo: 'stations', ids: [25544] },
  { id: 'tiangong', nombre: 'Estación espacial china Tiangong', grupo: 'stations', ids: [48274] },
  { id: 'hubble', nombre: 'Telescopio espacial Hubble', grupo: 'science', ids: [20580] },
  { id: 'visual', nombre: 'Candidatos a observación visual', grupo: 'visual' },
  { id: 'starlink', nombre: 'Starlink', grupo: 'starlink' },
  { id: 'weather', nombre: 'Meteorológicos', grupo: 'weather' },
  { id: 'gnss', nombre: 'Navegación (GPS, GLONASS, Galileo, BeiDou)', grupo: 'gnss' },
  { id: 'resource', nombre: 'Observación terrestre', grupo: 'resource' },
  { id: 'science', nombre: 'Científicos', grupo: 'science' },
  { id: 'favoritos', nombre: 'Mis favoritos' },
  { id: 'importados', nombre: 'Elementos importados por mí' },
];
const DIR = 'data/orbital/', CACHE = 'pandaorbital-catalogos', KM = 'pandaorbital.manifiesto';
export const satelites = new Map(); // NORAD -> satélite
const grupos = new Map(), promesas = new Map();
export let manifiesto = null, sinConexion = false;

export async function iniciar() {
  try {
    const r = await fetch(DIR + 'manifiesto.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
    manifiesto = await r.json(); try { localStorage.setItem(KM, JSON.stringify(manifiesto)); } catch { /* opcional */ }
  } catch (e) {
    sinConexion = true; try { manifiesto = JSON.parse(localStorage.getItem(KM)); } catch { /* sin copia */ }
    if (!manifiesto) throw new Error('No se pudo leer el catálogo orbital y no hay una copia guardada en este dispositivo.');
  }
  importa();
  return manifiesto;
}

async function texto(g) {
  const url = `${DIR}${g.archivo}?v=${g.sha256.slice(0, 16)}`; let c = null;
  try { c = await caches.open(CACHE); const r = await c.match(url); if (r) return r.text(); } catch { /* sin Cache API */ }
  const r = await fetch(url); if (!r.ok) throw new Error(`no se pudo descargar ${g.archivo} (HTTP ${r.status})`);
  if (c) { try { for (const k of await c.keys()) if (new URL(k.url).pathname.endsWith('/' + g.archivo)) await c.delete(k); await c.put(url, r.clone()); } catch { /* cuota */ } }
  return r.text();
}

export function cargaGrupo(id) {
  if (!promesas.has(id)) promesas.set(id, (async () => {
    const g = manifiesto.grupos[id]; if (!g) throw new Error(`el grupo ${id} no está en el catálogo`);
    const l = leerCSV(await texto(g)).satelites.map((o) => {
      const s = satelites.get(o.NORAD_CAT_ID); if (s && !s.importado) { s.grupos.push(id); return s; }
      const n = crearSatelite(o, { fuente: 'CelesTrak', url: g.url, descargado: Date.parse(g.descargado), grupos: [id] }); if (!s) satelites.set(n.id, n); return n;
    });
    grupos.set(id, l); return l;
  })().catch((e) => { promesas.delete(id); throw e; }));
  return promesas.get(id);
}

function importa() {
  for (const { omm, fecha } of E.importados) { try { const s = crearSatelite(omm, { fuente: 'Importado por el usuario', importado: true, descargado: fecha, grupos: ['importados'] }); satelites.set(s.id, s); } catch { /* registro dañado */ } }
}
export function importarTexto(t) {
  const { formato, satelites: l, errores } = leerElementos(t), fecha = Date.now(), m = new Map(E.importados.map((x) => [x.omm.NORAD_CAT_ID, x]));
  if (l.length > 200) throw new Error('se admiten hasta 200 satélites importados');
  for (const omm of l) m.set(omm.NORAD_CAT_ID, { omm, fecha });
  cambia({ importados: [...m.values()].slice(-200) }); importa(); return { formato, cuenta: l.length, errores };
}
/** Quita los importados; los satélites que también están en CelesTrak vuelven a sus elementos originales. */
export function olvidaImportados() { cambia({ importados: [] }); for (const [k, s] of satelites) if (s.importado) satelites.delete(k); for (const l of grupos.values()) for (const s of l) if (!satelites.has(s.id)) satelites.set(s.id, s); }

export async function deCategoria(id) {
  const c = CATEGORIAS.find((x) => x.id === id);
  if (id === 'importados') return [...satelites.values()].filter((s) => s.importado);
  if (id === 'favoritos') { await asegura(E.favoritos); return E.favoritos.map((i) => satelites.get(i)).filter(Boolean); }
  const l = await cargaGrupo(c.grupo); return (c.ids ? l.filter((s) => c.ids.includes(s.id)) : l).map((s) => satelites.get(s.id) ?? s);
}
const LIGEROS = ['stations', 'science', 'visual', 'weather', 'gnss', 'resource'];
export async function asegura(ids) {
  const falta = () => ids.some((i) => !satelites.has(i));
  if (falta()) await Promise.all(LIGEROS.map((g) => cargaGrupo(g).catch(() => []))); if (falta()) await cargaGrupo('starlink').catch(() => []);
}
/** Busca por nombre o número NORAD. Starlink se carga solo cuando hace falta. */
export async function buscar(q, max = 40) {
  q = q.trim().toUpperCase(); if (!q) return [];
  await Promise.all(LIGEROS.map((g) => cargaGrupo(g).catch(() => [])));
  const alias = { TIANGONG: 'CSS (', 'ESTACION ESPACIAL': 'ISS (', 'ESTACIÓN ESPACIAL': 'ISS (' }, f = () => {
    const n = /^\d+$/.test(q), a = Object.entries(alias).find(([k]) => k.startsWith(q) && q.length > 2)?.[1], r = [];
    for (const s of satelites.values()) { const N = s.nombre.toUpperCase(); if (n ? String(s.id).startsWith(q) || N.includes(q) : N.includes(q) || (a && N.startsWith(a))) r.push(s); }
    return r.sort((x, y) => (String(y.id) === q) - (String(x.id) === q) || y.nombre.toUpperCase().startsWith(q) - x.nombre.toUpperCase().startsWith(q) || x.id - y.id);
  };
  let r = f(); if (!r.length || 'STARLINK'.startsWith(q.slice(0, 8))) { await cargaGrupo('starlink').catch(() => []); r = f(); }
  return r.slice(0, max);
}
/** Quita módulos y naves acopladas: comparten los mismos elementos orbitales. */
export function sinAcoplados(l) { const m = new Map(); for (const s of [...l].sort((a, b) => a.id - b.id)) { const o = s.omm, k = `${o.EPOCH}|${o.MEAN_MOTION}|${o.MEAN_ANOMALY}`; if (!m.has(k)) m.set(k, s); } return [...m.values()]; }
export async function ultimoStarlink() {
  const l = await cargaGrupo('starlink'), m = {}; for (const s of l) (m[s.omm.OBJECT_ID.slice(0, 8)] ??= []).push(s);
  const k = Object.keys(m).filter((x) => /^\d{4}-\d{3}$/.test(x) && m[x].length >= 10).sort().at(-1); return { lanzamiento: k, lista: m[k] ?? [] };
}
export const nombreGrupo = (g) => CATEGORIAS.find((c) => c.grupo === g && !c.ids)?.nombre ?? (g === 'stations' ? 'Estaciones espaciales' : 'Importados');
export async function objetivos(o) {
  if (o === 'principales') return (await Promise.all(['iss', 'tiangong', 'hubble'].map(deCategoria))).flat();
  if (o === 'starlink-ultimo') return (await ultimoStarlink()).lista;
  if (o.startsWith('sat:')) { const i = +o.slice(4); await asegura([i]); return [satelites.get(i)].filter(Boolean); }
  return sinAcoplados(await deCategoria(o));
}
export function alternaFavorito(id) { const f = E.favoritos.includes(id) ? E.favoritos.filter((x) => x !== id) : [...E.favoritos, id]; cambia({ favoritos: f }); return f.includes(id); }
