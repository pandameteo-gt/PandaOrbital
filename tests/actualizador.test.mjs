import test from 'node:test'; import assert from 'node:assert/strict'; import { mkdtemp, readFile, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { actualizar } from '../tools/actualizar-catalogos.mjs';
const csv = await readFile('data/orbital/stations.csv', 'utf8'), grupos = [{ id: 'stations', minimo: 3 }, { id: 'visual', minimo: 3 }];
const r = (status, t = csv) => ({ status, text: async () => t }), base = { grupos, pausa: 0, registro: () => {} };
const con = async (f) => { const d = await mkdtemp(join(tmpdir(), 'po-')); try { await f(d); } finally { await rm(d, { recursive: true }); } };

test('descarga una vez y respeta el intervalo mínimo', () => con(async (dir) => {
  let n = 0; const buscar = async () => { n++; return r(200); }; let t = 1e12; const op = { ...base, dir, buscar, ahora: () => t };
  assert.ok((await actualizar(op)).ok); assert.equal(n, 2); t += 2 * 36e5; await actualizar(op); assert.equal(n, 2); t += 2 * 36e5; await actualizar(op); assert.equal(n, 4);
}));
test('un 403 detiene todo, conserva los datos y exige revisión humana', () => con(async (dir) => {
  let t = 1e12, n = 0, est = 200; const buscar = async () => { n++; return r(est); }, op = { ...base, dir, buscar, ahora: () => t };
  await actualizar(op); est = 403; t += 4 * 36e5; n = 0; const a = await actualizar(op); assert.equal(a.ok, false); assert.equal(n, 1);
  assert.equal(await readFile(join(dir, 'stations.csv'), 'utf8'), csv); assert.ok(a.manifiesto.grupos.stations.sha256);
  t += 30 * 864e5; assert.equal((await actualizar(op)).consultas, 0); assert.equal(n, 1);
  est = 200; assert.ok((await actualizar({ ...op, reanudar: true })).ok);
}));
test('un 503 pausa y se reanuda en el ciclo siguiente', () => con(async (dir) => {
  let t = 1e12, est = 503; const op = { ...base, dir, buscar: async () => r(est), ahora: () => t };
  assert.equal((await actualizar(op)).consultas, 1); est = 200; t += 10 * 60e3; assert.equal((await actualizar(op)).consultas, 0); t += 4 * 36e5; assert.ok((await actualizar(op)).ok);
}));
test('una respuesta 200 corrupta no reemplaza la última válida', () => con(async (dir) => {
  let t = 1e12, txt = csv; const op = { ...base, dir, buscar: async () => r(200, txt), ahora: () => t };
  await actualizar(op); txt = '<html>error</html>'; t += 4 * 36e5; assert.equal((await actualizar(op)).ok, false); assert.equal(await readFile(join(dir, 'stations.csv'), 'utf8'), csv);
}));
