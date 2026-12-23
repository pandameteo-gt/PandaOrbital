// Todo se calcula en UTC (ms). Aquí solo se convierte a la zona horaria del observador para mostrar o leer.
const cache = new Map();
const fmt = (tz, o) => { const k = tz + JSON.stringify(o); if (!cache.has(k)) cache.set(k, new Intl.DateTimeFormat('es-GT', { timeZone: tz, hourCycle: 'h23', ...o })); return cache.get(k); };
export const hora = (t, tz, seg = true) => fmt(tz, { hour: '2-digit', minute: '2-digit', ...(seg ? { second: '2-digit' } : {}) }).format(t);
export const fecha = (t, tz) => fmt(tz, { weekday: 'long', day: 'numeric', month: 'long' }).format(t);
export const fechaCorta = (t, tz) => fmt(tz, { day: 'numeric', month: 'short', year: 'numeric' }).format(t);
export const utc = (t) => new Date(t).toISOString().slice(0, 19).replace('T', ' ') + ' UTC';
export function partes(t, tz) { const p = {}; for (const x of fmt(tz, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(t)) p[x.type] = x.value; return p; }
export const diaLocal = (t, tz) => { const p = partes(t, tz); return `${p.year}-${p.month}-${p.day}`; };
export const minutoLocal = (t, tz) => { const p = partes(t, tz); return +p.hour * 60 + +p.minute; };
export const paraCampo = (t, tz) => { const p = partes(t, tz); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
/** Desfase de la zona respecto a UTC, en minutos, en ese instante. */
export function desfase(t, tz) { const p = partes(t, tz), s = Math.floor(t / 1000) * 1000; return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - s) / 60e3); }
export function desdeCampo(s, tz) { const l = Date.parse(s + (s.length === 16 ? ':00Z' : 'Z')); let t = l - desfase(l, tz) * 60e3; t = l - desfase(t, tz) * 60e3; return t; }
export function nombreZona(tz, t = Date.now()) { const d = desfase(t, tz), a = Math.abs(d), m = a % 60; return `UTC${d < 0 ? '−' : '+'}${Math.floor(a / 60)}${m ? ':' + String(m).padStart(2, '0') : ''}`; }
export function duracion(ms) { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${String(m).padStart(2, '0')} min` : m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`; }
export function cuenta(ms) { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), p = (x) => String(x).padStart(2, '0'); return `${d ? d + ' d ' : ''}${p(Math.floor((s % 86400) / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`; }
export const antiguedad = (dias) => (dias < 0 ? 'época futura' : dias < 2 ? `${Math.round(dias * 24)} h` : `${dias.toFixed(1)} días`);
