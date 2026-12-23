// Descarga centralizada de elementos GP de CelesTrak en CSV.
//
// Cumple https://celestrak.org/usage-policy.php (versión del 16-nov-2026):
//  - CSV, compresión y una sola descarga por actualización (mínimo 2 h; aquí 3 h).
//  - Ante cualquier respuesta distinta de 200 se detiene de inmediato, sin reintentos.
//  - Tras 3xx/4xx queda BLOQUEADO hasta que una persona lo revise y ejecute con --reanudar.
//  - La última descarga válida de cada grupo se conserva siempre.
//
// Uso: node tools/actualizar-catalogos.mjs [--dir data/orbital] [--reanudar]
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { leerCSV } from '../js/nucleo/formatos.js';

export const BASE = 'https://celestrak.org/NORAD/elements/gp.php';
export const GRUPOS = [
  { id: 'stations', minimo: 3 }, { id: 'visual', minimo: 50 }, { id: 'weather', minimo: 20 },
  { id: 'gnss', minimo: 60 }, { id: 'resource', minimo: 40 }, { id: 'science', minimo: 20 },
  { id: 'starlink', minimo: 1000 },
];
const MIN_INTERVALO_MS = 3 * 3600e3 - 10 * 60e3; // 3 h con margen para el retraso del programador

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const leerJSON = async (f) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const guardar = async (f, t) => { await writeFile(f + '.tmp', t); await rename(f + '.tmp', f); };

export function validar(texto, minimo) {
  const { satelites, errores } = leerCSV(texto);
  if (satelites.length < minimo) throw new Error(`solo ${satelites.length} registros válidos (mínimo ${minimo})`);
  if (errores.length > satelites.length * 0.02) throw new Error(`${errores.length} registros inválidos`);
  const epocas = satelites.map((s) => s.EPOCH).sort();
  return { cuenta: satelites.length, epocaMin: epocas[0], epocaMax: epocas.at(-1) };
}

export async function actualizar({ dir = 'data/orbital', reanudar = false, buscar = fetch, ahora = () => Date.now(), pausa = 2500, grupos = GRUPOS, registro = console.log } = {}) {
  await mkdir(dir, { recursive: true });
  const ruta = join(dir, 'manifiesto.json');
  const m = (await leerJSON(ruta)) ?? { version: 1, grupos: {} };
  m.fuente = 'CelesTrak'; m.politica = 'https://celestrak.org/usage-policy.php';
  if (m.bloqueo && !reanudar) {
    const pasa = m.bloqueo.hasta && ahora() >= Date.parse(m.bloqueo.hasta);
    if (!pasa) { registro(`BLOQUEADO desde ${m.bloqueo.fecha}: ${m.bloqueo.motivo}. No se consulta.`); return { ok: false, consultas: 0, manifiesto: m }; }
  }
  delete m.bloqueo;
  let consultas = 0, ok = true;
  for (const g of grupos) {
    const previo = m.grupos[g.id];
    if (previo && ahora() - Date.parse(previo.descargado) < MIN_INTERVALO_MS) { registro(`${g.id}: vigente, sin consulta`); continue; }
    if (consultas) await espera(pausa);
    const url = `${BASE}?GROUP=${g.id}&FORMAT=csv`;
    consultas++;
    let estado = 0, motivo;
    try {
      const r = await buscar(url, { redirect: 'manual', headers: { 'accept-encoding': 'gzip, br', 'user-agent': 'orbital-catalog-updater/1.0' }, signal: AbortSignal.timeout(60e3) });
      estado = r.status;
      if (estado !== 200) motivo = `HTTP ${estado}`;
      else {
        const texto = await r.text();
        const info = validar(texto, g.minimo);
        await guardar(join(dir, `${g.id}.csv`), texto);
        m.grupos[g.id] = { archivo: `${g.id}.csv`, url, descargado: new Date(ahora()).toISOString(), ...info, sha256: createHash('sha256').update(texto).digest('hex') };
        registro(`${g.id}: ${info.cuenta} satélites`);
      }
    } catch (e) { motivo = estado === 200 ? `contenido no válido: ${e.message}` : `sin respuesta: ${e.message}`; }
    if (motivo) {
      // 5xx y fallos de red: pausa hasta el ciclo siguiente (la política pide al menos 15 min).
      const temporal = estado === 0 || estado >= 500;
      m.bloqueo = { fecha: new Date(ahora()).toISOString(), grupo: g.id, estado, motivo };
      if (temporal) m.bloqueo.hasta = new Date(ahora() + 60 * 60e3).toISOString();
      registro(`${g.id}: ${motivo}. Se detienen todas las consultas; se conservan los datos anteriores.`);
      ok = false; break;
    }
  }
  m.revisado = new Date(ahora()).toISOString();
  await guardar(ruta, JSON.stringify(m, null, 1) + '\n');
  return { ok, consultas, manifiesto: m };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv, i = a.indexOf('--dir');
  const { ok } = await actualizar({ dir: i > 0 ? a[i + 1] : undefined, reanudar: a.includes('--reanudar') });
  process.exitCode = ok ? 0 : 3; // 3: revisar a mano; los datos anteriores siguen siendo válidos
}
