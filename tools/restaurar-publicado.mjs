// Recupera el estado orbital ya publicado (datos y posible bloqueo) antes de actualizar, para no volver a descargar lo vigente.
// 404: primera publicación, se usa la copia del repositorio. Cualquier otro fallo aborta y el sitio publicado queda como está.
import { createHash } from 'node:crypto'; import { readFile, writeFile } from 'node:fs/promises';
const base = `${process.argv[2].replace(/\/$/, '')}/data/orbital/`, dir = 'data/orbital/', pide = (f) => fetch(`${base}${f}?t=${Date.now()}`, { signal: AbortSignal.timeout(60e3) });
const r = await pide('manifiesto.json');
if (r.status === 404) console.log('Sin publicación previa: se usa la copia del repositorio.');
else {
  if (!r.ok) throw new Error(`manifiesto publicado: HTTP ${r.status}`);
  const pub = await r.json(), m = JSON.parse(await readFile(dir + 'manifiesto.json', 'utf8'));
  for (const [id, g] of Object.entries(pub.grupos)) {
    if (!/^[a-z0-9-]+\.csv$/.test(g.archivo)) throw new Error('nombre de archivo inesperado');
    if (m.grupos[id] && Date.parse(m.grupos[id].descargado) >= Date.parse(g.descargado)) continue;
    const q = await pide(g.archivo); if (!q.ok) throw new Error(`${g.archivo}: HTTP ${q.status}`); const t = await q.text();
    if (createHash('sha256').update(t).digest('hex') !== g.sha256) throw new Error(`${g.archivo}: la huella no coincide`);
    await writeFile(dir + g.archivo, t); m.grupos[id] = g; console.log(`${id}: recuperado (${g.descargado})`);
  }
  if (pub.bloqueo) m.bloqueo = pub.bloqueo; await writeFile(dir + 'manifiesto.json', JSON.stringify(m, null, 1) + '\n');
}
