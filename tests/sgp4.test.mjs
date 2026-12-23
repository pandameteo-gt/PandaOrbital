// SGP4 frente a la salida de referencia de Vallado et al. (2006), «Revisiting Spacetrack Report #3».
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { twoline2satrec, sgp4 } from '../js/vendor/satellite.js';

const ref = {}; let k, orden = [];
for (const l of readFileSync('tests/referencias/tcppver.out', 'utf8').split(/\r?\n/)) {
  const c = l.trim().split(/\s+/); if (c[1] === 'xx') { k = `${c[0]}#${orden.length}`; orden.push(k); ref[k] = []; } else if (c.length >= 7) ref[k].push(c.slice(0, 7).map(Number));
}
const tle = readFileSync('tests/referencias/SGP4-VER.TLE', 'utf8').split(/\r?\n/).filter((l) => /^[12] /.test(l));
test('SGP4/SDP4 reproduce los casos publicados', (t) => {
  let max = 0, maxV = 0, n = 0;
  assert.equal(tle.length / 2, orden.length);
  orden.forEach((id, i) => {
    const s = twoline2satrec(tle[2 * i].slice(0, 69), tle[2 * i + 1].slice(0, 69));
    assert.equal(Number(s.satnum), Number(id.split('#')[0]));
    for (const [m, x, y, z, vx, vy, vz] of ref[id]) {
      const e = sgp4(s, m); if (!e?.position) { t.diagnostic(`${id}: sin solución en ${m} min (código ${s.error})`); continue; }
      const p = e.position, v = e.velocity; n++;
      const d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d > 1e-5) t.diagnostic(`${id} t=${m} Δ=${d} km`);
      max = Math.max(max, d); maxV = Math.max(maxV, Math.hypot(v.x - vx, v.y - vy, v.z - vz));
    }
  });
  t.diagnostic(`${orden.length} satélites, ${n} estados; diferencia máxima ${max.toExponential(2)} km y ${maxV.toExponential(2)} km/s`);
  assert.ok(n > 600); assert.ok(max < 1e-3); assert.ok(maxV < 1e-6);
});
