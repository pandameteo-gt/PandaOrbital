import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as T from '../js/tiempo.js'; import { crearICS } from '../js/ics.js'; import { rumbo, html } from '../js/util.js';
globalThis.localStorage = { getItem: () => null, setItem() {} }; const { apuntado } = await import('../js/vistas/carta.js'); const zona = (await import('../js/vendor/tz-lookup.js')).default;

test('UTC y hora local: Guatemala, horario de verano y desfases fraccionarios', () => {
  const t = Date.parse('2026-12-24T00:39:19Z'); assert.equal(T.hora(t, 'America/Guatemala'), '18:39:19'); assert.equal(T.diaLocal(t, 'America/Guatemala'), '2026-12-23'); assert.equal(T.desfase(t, 'America/Guatemala'), -360); assert.equal(T.desfase(Date.parse('2026-07-01T00:00:00Z'), 'America/Guatemala'), -360);
  assert.equal(T.desfase(t, 'Europe/Madrid'), 60); assert.equal(T.desfase(Date.parse('2026-07-01T00:00:00Z'), 'Europe/Madrid'), 120); assert.equal(T.nombreZona('Asia/Kathmandu', t), 'UTC+5:45');
  for (const z of ['America/Guatemala', 'Europe/Madrid', 'Asia/Kathmandu', 'Pacific/Auckland']) for (const s of ['2026-01-15T00:30', '2026-07-15T23:59']) assert.equal(T.paraCampo(T.desdeCampo(s, z), z), s);
});
test('zona horaria de cada departamento y de otros lugares', () => {
  const d = JSON.parse(readFileSync('data/geo/departamentos.json', 'utf8')).lugares; assert.equal(d.length, 22);
  for (const x of d) { assert.equal(zona(x.lat, x.lon), 'America/Guatemala', x.departamento); assert.ok(x.lat > 13.7 && x.lat < 17.9 && x.lon > -92.3 && x.lon < -88.2); }
  assert.equal(zona(40.4, -3.7), 'Europe/Madrid'); assert.equal(zona(-33.4, -70.6), 'America/Santiago');
});
test('rumbos', () => { assert.deepEqual([0, 45, 90, 180, 270, 348.7, 349, 359.9].map(rumbo), ['N', 'NE', 'E', 'S', 'O', 'NNO', 'N', 'N']); });
test('ICS válido: UTC, CRLF, líneas de 75 octetos o menos y escape', () => {
  const t = Date.parse('2026-12-24T00:39:19Z'), p = { id: 20580, nombre: 'Hubble, (HST); prueba', epoca: t, clase: 'favorable', desde: t - 1e5, hasta: t + 5e5, sale: { az: 296 }, pone: { az: 117 }, max: { t: t + 2e5, el: 88, az: 206 }, ventanas: [{ ini: t, fin: t + 369e3 }] };
  const c = crearICS([p], { nombre: 'Sololá, Guatemala' }, 10, t), l = c.split('\r\n'); assert.match(c, /DTSTART:20261224T003919Z\r\nDTEND:20261224T004528Z/); assert.match(c, /TRIGGER:-PT10M/); assert.match(c, /Hubble\\, \(HST\)\\; prueba/);
  assert.ok(l.every((x) => Buffer.byteLength(x) <= 75)); assert.ok(!/[^\r]\n/.test(c)); assert.equal(l.at(-2), 'END:VCALENDAR');
});
test('orientación del teléfono (convención W3C)', () => {
  const c = (a, az, el) => { assert.ok(Math.abs(((a.az - az + 540) % 360) - 180) < 1e-6, `${a.az}`); assert.ok(Math.abs(a.el - el) < 1e-6, `${a.el}`); };
  c(apuntado(0, 90, 0), 0, 0); c(apuntado(270, 90, 0), 90, 0); c(apuntado(90, 90, 0), 270, 0); c(apuntado(0, 135, 0), 0, 45); assert.ok(apuntado(0, 0, 0).el < -89.9);
});
test('las plantillas escapan datos externos', () => { assert.equal(String(html`<b>${'<img src=x onerror=1>'}</b>${html`<i>${'&'}</i>`}`), '<b>&lt;img src=x onerror=1&gt;</b><i>&amp;</i>'); });
