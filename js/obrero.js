// Web Worker: cálculo intensivo de pasos y de posiciones masivas.
import { crearSatelite, crearObservador, estado, aFijo, gmst, geodesicas, sol, sombra } from './nucleo/orbita.js';
import { buscarPasos } from './nucleo/pasos.js';
let sats = [], version = 0;
self.onmessage = ({ data: d }) => {
  if (d.tipo === 'pasos') {
    const o = crearObservador(d.lugar.lat, d.lugar.lon, d.lugar.alt), t = performance.now(); let u = t, lote = [];
    d.omms.forEach((x, i) => {
      try { const r = buscarPasos(crearSatelite(x), o, d.t0, d.t1, d.op); lote.push(...r.pasos); if (r.error) self.postMessage({ tipo: 'error', nombre: x.OBJECT_NAME, id: x.NORAD_CAT_ID, motivo: r.error }); }
      catch (e) { self.postMessage({ tipo: 'error', nombre: x.OBJECT_NAME, id: x.NORAD_CAT_ID, motivo: e.message }); }
      if (performance.now() - u > 150) { self.postMessage({ tipo: 'avance', hechos: i + 1, total: d.omms.length, pasos: lote }); lote = []; u = performance.now(); }
    });
    self.postMessage({ tipo: 'fin', pasos: lote, ms: performance.now() - t, total: d.omms.length });
  } else if (d.tipo === 'catalogo') {
    version = d.version; sats = d.omms.map((x) => { try { return crearSatelite(x); } catch { return null; } });
  } else if (d.tipo === 'pos') {
    const r = new Float32Array(sats.length * 4), g = gmst(d.t), s = sol(d.t);
    sats.forEach((x, i) => { const e = x && estado(x, d.t); if (!e) { r[i * 4] = NaN; return; } const q = geodesicas(aFijo(e, g)); r[i * 4] = q.lon; r[i * 4 + 1] = q.lat; r[i * 4 + 2] = q.alt; r[i * 4 + 3] = sombra(e, s); });
    self.postMessage({ tipo: 'pos', version, t: d.t, r }, [r.buffer]);
  }
};
