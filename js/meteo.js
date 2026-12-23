// Meteorología opcional. Cada proveedor devuelve { fuente, enlace, emitido, horas: [{ t, total, baja, media, alta, humedad, lluvia, viento }] }
// con t en ms UTC y null donde no haya dato. Nada se estima ni se rellena.
// Para conectar los productos WRF propios: publique un JSON con ese formato y ponga aquí su ruta (ver docs/METEOROLOGIA.md).
export const WRF_URL = null; // p. ej. 'data/meteo/wrf-guatemala.json'
const cache = new Map();
async function pide(url) { const r = await fetch(url, { signal: AbortSignal.timeout(15e3) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }
async function openMeteo(l) {
  // Coordenadas redondeadas a 0.1° (~11 km): suficiente para el modelo y más privado.
  const q = new URLSearchParams({ latitude: l.lat.toFixed(1), longitude: l.lon.toFixed(1), hourly: 'cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,precipitation,wind_speed_10m', timeformat: 'unixtime', timezone: 'GMT', forecast_days: '8' });
  const h = (await pide(`https://api.open-meteo.com/v1/forecast?${q}`)).hourly, v = (k, i) => h[k]?.[i] ?? null;
  return { fuente: 'Open-Meteo', enlace: 'https://open-meteo.com/', emitido: Date.now(), horas: h.time.map((t, i) => ({ t: t * 1000, total: v('cloud_cover', i), baja: v('cloud_cover_low', i), media: v('cloud_cover_mid', i), alta: v('cloud_cover_high', i), humedad: v('relative_humidity_2m', i), lluvia: v('precipitation', i), viento: v('wind_speed_10m', i) })) };
}
export async function pronostico(l) {
  const k = `${l.lat.toFixed(1)},${l.lon.toFixed(1)}`, c = cache.get(k); if (c && Date.now() - c.en < 36e5) return c.p;
  const p = (WRF_URL ? pide(WRF_URL) : openMeteo(l)).catch((e) => { cache.delete(k); throw e; }); cache.set(k, { en: Date.now(), p }); return p;
}
export function enHora(p, t) { let m = null; for (const h of p.horas) if (!m || Math.abs(h.t - t) < Math.abs(m.t - t)) m = h; return m && Math.abs(m.t - t) <= 36e5 ? m : null; }
