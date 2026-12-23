export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
class Seguro { constructor(s) { this.s = s; } toString() { return this.s; } }
const parte = (v) => (v instanceof Seguro ? v.s : Array.isArray(v) ? v.map(parte).join('') : v === false || v == null ? '' : esc(v));
/** Plantilla HTML que escapa todo valor interpolado, salvo otras plantillas html``. */
export const html = (t, ...v) => new Seguro(t.reduce((a, s, i) => a + parte(v[i - 1]) + s));
export const pinta = (nodo, contenido) => { nodo.innerHTML = parte(contenido); return nodo; };
export const num = (x, d = 0) => (Math.abs(x) < 0.5 / 10 ** d ? 0 : x).toLocaleString('es-GT', { minimumFractionDigits: d, maximumFractionDigits: d });
const V = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
const L = { N: 'norte', NNE: 'nornoreste', NE: 'noreste', ENE: 'estenoreste', E: 'este', ESE: 'estesureste', SE: 'sureste', SSE: 'sursureste', S: 'sur', SSO: 'sursuroeste', SO: 'suroeste', OSO: 'oestesuroeste', O: 'oeste', ONO: 'oestenoroeste', NO: 'noroeste', NNO: 'nornoroeste' };
export const rumbo = (az) => V[Math.round(az / 22.5) % 16];
export const rumboLargo = (az) => L[rumbo(az)];
export const coord = (lat, lon) => `${num(Math.abs(lat), 3)}° ${lat < 0 ? 'S' : 'N'}, ${num(Math.abs(lon), 3)}° ${lon < 0 ? 'O' : 'E'}`;
let av;
export function avisa(t) { const n = $('#aviso'); n.textContent = t; n.hidden = false; clearTimeout(av); av = setTimeout(() => { n.hidden = true; }, 6000); }
export function descarga(nombre, texto, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
