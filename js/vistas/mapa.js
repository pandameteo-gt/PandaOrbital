// Mapa orbital interactivo: proyección equirrectangular en canvas, con vista 3D opcional.
import { $, $$, html, pinta, num, coord, avisa, rumbo } from '../util.js';
import { E, cambia, alCambiar, observador, reloj, ahora, ponReloj, enVivo, quieto } from '../estado.js';
import * as C from '../catalogo.js';
import { describir, estado, aFijo, gmst, geodesicas, solFijo, circulo, radioHuella, vigencia, regimen, GRA, RAD } from '../nucleo/orbita.js';
import * as T from '../tiempo.js';
import { ponLugar } from './lugar.js';

const V = () => $('#v-mapa');
let mundo = null, tierra, fronteras, guate, base, capa, cb, cc, W = 0, H = 0, dpr = 1, vista = { lon: -90.5, lat: 14.6, z: 1 }, sucia = true, obrero = null, lista = [], pos = null, posT = 0, pide = false, version = 0;
let sel = 25544, sigue = false, eligiendo = false, traza = null, noche = null, nocheT = NaN, globo = null, listo = null, irPasos = () => {}, ultFicha = 0;
export const aPasos = (f) => { irPasos = f; };
const visible = () => !V().hidden, k = () => Math.max(W / 360, H / 180) * vista.z, X = (lon) => W / 2 + (lon - vista.lon) * k(), Y = (lat) => H / 2 - (lat - vista.lat) * k();

export function montar() {
  pinta(V(), html`<aside id="lado"><label>Buscar por nombre o número NORAD<input id="q" type="search" autocomplete="off" placeholder="ISS, HST, 25544"></label>
    <label>Categoría<select id="cat">${C.CATEGORIAS.map((c) => html`<option value="${c.id}">${c.nombre}</option>`)}</select></label>
    <div id="resultados" role="group" aria-label="Satélites"></div><p id="resN" class="nota"></p><div id="ficha"></div>
    <div class="fila"><button id="imp" class="llano">Importar elementos propios</button></div></aside>
   <div id="lienzos"><canvas id="base"></canvas><canvas id="capa" tabindex="0" role="img" aria-label="Mapa mundial con la posición de los satélites. Usa las flechas para desplazarte y más o menos para acercar."></canvas><div id="tresD" hidden></div>
    <div id="arriba" class="flota"><button id="b3d" aria-pressed="false">Vista 3D</button><button id="bSig" aria-pressed="false">Seguir satélite</button><button id="bYo">Mi ubicación</button></div>
    <div id="zoom" class="flota"><button id="mas1" aria-label="Acercar">+</button><button id="menos1" aria-label="Alejar">−</button></div><p id="pieMapa"></p></div>
   <div id="tiempo" role="group" aria-label="Tiempo"><button id="pausa">Pausar</button><button id="hoy">Ahora</button><button id="at" aria-label="Retroceder 10 minutos">−10 min</button><button id="ad" aria-label="Adelantar 10 minutos">+10 min</button><input id="cuando" type="datetime-local" aria-label="Fecha y hora"><select id="vel" aria-label="Velocidad"><option value="1">1× (tiempo real)</option><option value="10">10×</option><option value="60">60×</option><option value="300">300×</option><option value="1200">1200×</option><option value="-60">−60× (atrás)</option></select><span class="est" id="est"></span></div>`);
  base = $('#base'); capa = $('#capa'); cb = base.getContext('2d'); cc = capa.getContext('2d');
  $('#cat').value = E.categoria; $('#cat').onchange = (e) => { cambia({ categoria: e.target.value }); $('#q').value = ''; categoria(true); };
  let d; $('#q').oninput = (e) => { clearTimeout(d); d = setTimeout(async () => { const q = e.target.value; if (!q.trim()) return resultados(lista); const r = await C.buscar(q); if ($('#q').value === q) resultados(r, true); }, 200); };
  $('#resultados').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) elige(+b.dataset.s, true); };
  $('#pausa').onclick = () => { ponReloj(ahora(), reloj.vel === 0 ? +$('#vel').value : 0); tiempo(); }; $('#hoy').onclick = () => { enVivo(); $('#vel').value = 1; tiempo(); };
  $('#at').onclick = () => { ponReloj(ahora() - 6e5); tiempo(); }; $('#ad').onclick = () => { ponReloj(ahora() + 6e5); tiempo(); };
  $('#vel').onchange = (e) => { ponReloj(ahora(), +e.target.value); tiempo(); }; $('#cuando').onchange = (e) => { if (e.target.value) { ponReloj(T.desdeCampo(e.target.value, E.lugar.tz)); tiempo(); } };
  $('#mas1').onclick = () => acerca(1.6); $('#menos1').onclick = () => acerca(1 / 1.6); $('#b3d').onclick = () => tresD(!globo?.activo); $('#bSig').onclick = () => { sigue = !sigue; $('#bSig').setAttribute('aria-pressed', sigue); };
  $('#bYo').onclick = () => { sigue = false; $('#bSig').setAttribute('aria-pressed', false); vista = { lon: E.lugar.lon, lat: E.lugar.lat, z: Math.max(vista.z, 3) }; globo?.mira(E.lugar.lat, E.lugar.lon); limita(); }; $('#imp').onclick = importar;
  puntero(); new ResizeObserver(mide).observe($('#lienzos'));
  alCambiar((c) => { if ('lugar' in c) { sucia = true; globo?.lugar(); ficha(); tiempo(); } if (('favoritos' in c && E.categoria === 'favoritos') || ('importados' in c && E.categoria === 'importados')) categoria(); });
}
export function mostrar() { listo ??= arranca(); tiempo(); return listo; }
async function arranca() {
  obrero = new Worker(new URL('../obrero.js', import.meta.url), { type: 'module' }); obrero.onmessage = ({ data: d }) => { if (d.tipo === 'pos') { pide = false; if (d.version === version) { pos = d.r; posT = d.t; } } };
  await categoria(); await C.asegura([sel]); ficha();
  try { mundo = await (await fetch('data/geo/mundo.json')).json(); } catch { avisa('No se pudo cargar el mapa base.'); mundo = { poligonos: [], fronteras: [], guatemala: [] }; }
  // Se desenrolla la longitud al cruzar el antimeridiano; si el anillo rodea un polo (Antártida), se cierra por él.
  const linea = (P, l, cierra) => { let d = 0, a = l[0][0]; l.forEach(([x, y], i) => { if (x + d - a > 180) d -= 360; else if (x + d - a < -180) d += 360; a = x + d; if (i) P.lineTo(a, -y); else P.moveTo(a, -y); }); if (cierra) { if (Math.abs(a - l[0][0]) > 180) { const p = l[0][1] < 0 ? 90 : -90; P.lineTo(a, p); P.lineTo(l[0][0], p); } P.closePath(); } };
  tierra = new Path2D(); for (const p of mundo.poligonos) for (const a of p) linea(tierra, a, true); fronteras = new Path2D(); for (const l of mundo.fronteras) linea(fronteras, l); guate = new Path2D(); for (const p of mundo.guatemala) for (const a of p) linea(guate, a, true);
  sucia = true; if (E.tresD) tresD(true); requestAnimationFrame(cuadro);
}
function mide() { const r = $('#lienzos').getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); for (const c of [base, capa]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } limita(); globo?.mide(); }
function limita() { vista.z = Math.min(60, Math.max(1, vista.z)); vista.lon = ((vista.lon + 540) % 360) - 180; const m = Math.max(0, 90 - H / 2 / k()); vista.lat = Math.max(-m, Math.min(m, vista.lat)); sucia = true; }
function acerca(f, x = W / 2, y = H / 2) { if (globo?.activo) return globo.acerca(f); const lo = vista.lon + (x - W / 2) / k(), la = vista.lat - (y - H / 2) / k(); vista.z = Math.min(60, Math.max(1, vista.z * f)); vista.lon = lo - (x - W / 2) / k(); vista.lat = la + (y - H / 2) / k(); limita(); }

async function categoria(enfoca) {
  const id = E.categoria; $('#resN').textContent = 'Leyendo el catálogo.'; let l; try { l = await C.deCategoria(id); } catch (e) { $('#resN').textContent = `No se pudo leer: ${e.message}.`; return; }
  if (id !== E.categoria) return; lista = l; version++; pos = null; pide = false; obrero?.postMessage({ tipo: 'catalogo', version, omms: l.map((s) => s.omm) }); resultados(l); if (enfoca && l.length && !l.some((s) => s.id === sel)) elige(l[0].id);
}
function resultados(l, busca) {
  pinta($('#resultados'), html`${l.slice(0, 60).map((s) => html`<button data-s="${s.id}" ${s.id === sel ? 'aria-current' : ''}><span>${s.nombre}</span><small>${s.id}</small></button>`)}`);
  $('#resN').textContent = !l.length ? (busca ? 'Ningún satélite del catálogo coincide.' : E.categoria === 'favoritos' ? 'Aún no tienes favoritos.' : E.categoria === 'importados' ? 'No has importado elementos.' : 'Sin satélites.') : `${num(l.length)} ${l.length === 1 ? "satélite" : "satélites"}${l.length > 60 ? '; se listan 60. Busca por nombre para ver otros.' : '.'}${E.categoria === 'visual' && !busca ? ' Candidatos según CelesTrak: no todos se ven a simple vista.' : ''}`;
}
export async function elige(id, centra) {
  await C.asegura([id]); if (!C.satelites.has(id)) return; sel = id; traza = null; $$('#resultados button').forEach((b) => b.toggleAttribute('aria-current', +b.dataset.s === id)); ficha();
  if (centra) { const d = describir(C.satelites.get(id), ahora()); if (d) { vista.lon = d.lon; vista.lat = d.lat; limita(); globo?.mira(d.lat, d.lon); } }
}
function ficha() {
  const s = C.satelites.get(sel), n = $('#ficha'); if (!s) return pinta(n, ''); const t = ahora(), d = describir(s, t, observador()), v = vigencia(s, t), fv = E.favoritos.includes(s.id);
  const cuerpo = html`<div><h3>${s.nombre}</h3><p class="nota">NORAD ${s.id}${s.omm.OBJECT_ID ? ` · ${s.omm.OBJECT_ID}` : ''} · ${regimen(s)}</p></div>
   ${d ? html`<dl class="datos"><dt>Posición</dt><dd>${coord(d.lat, d.lon)}</dd><dt>Altitud</dt><dd>${num(d.alt, 1)} km</dd><dt>Velocidad</dt><dd>${num(d.vel, 2)} km/s</dd><dt>Luz</dt><dd>${{ luz: 'Iluminado por el Sol', penumbra: 'En penumbra', umbra: 'En la sombra de la Tierra' }[d.luz]}</dd><dt>Desde tu sitio</dt><dd>${d.el > 0 ? `${num(d.el)}° de altura, ${rumbo(d.az)} (${num(d.az)}°)` : 'Bajo el horizonte'}, a ${num(d.dist)} km</dd><dt>Período</dt><dd>${num(s.periodo, 1)} min</dd></dl>` : html`<p>Sin una solución SGP4 válida en esta fecha: los elementos no sirven para ella o la órbita ya decayó.</p>`}
   ${v.nivel !== 'vigente' && html`<p class="nota"><b>${v.nivel === 'antiguo' ? 'Fecha lejana a la época de los elementos: posición poco fiable.' : 'Elementos con varios días: la posición puede desviarse.'}</b></p>`}
   <dl class="datos"><dt>Fuente</dt><dd>${s.fuente}</dd><dt>Época</dt><dd>${T.utc(s.epoca)} (${T.antiguedad(v.dias)})</dd><dt>Descarga</dt><dd>${T.utc(s.descargado)}</dd></dl>`;
  if (n.dataset.s !== `${s.id}${fv}`) { n.dataset.s = `${s.id}${fv}`; pinta(n, html`<div id="fichaD" style="display:grid;gap:10px"></div><div class="fila"><button id="fP" class="oro">Calcular pasos</button><button id="fF" aria-pressed="${fv}">${fv ? 'En favoritos' : 'Añadir a favoritos'}</button></div>`); $('#fP').onclick = () => irPasos(s.id); $('#fF').onclick = () => { C.alternaFavorito(s.id); ficha(); }; }
  pinta($('#fichaD'), cuerpo);
}
function tiempo() { const t = ahora(), tz = E.lugar.tz, c = $('#cuando'); if (document.activeElement !== c) c.value = T.paraCampo(t, tz); const p = reloj.vel === 0; $('#pausa').textContent = p ? 'Reanudar' : 'Pausar'; $('#est').textContent = `${T.hora(t, tz)} (${T.nombreZona(tz, t)}) · ${reloj.vivo ? 'tiempo real' : p ? 'en pausa' : 'hora simulada'}`; }

// --- Dibujo ---
// Copias del mundo a la vista; m amplía el margen para las figuras que cruzan el antimeridiano.
function copias(m = 0) { const a = []; for (let i = -2; i <= 2; i++) if (X(i * 360 - 180 - m) < W && X(i * 360 + 180 + m) > 0) a.push(i * 360); return a; }
export function pintaBase(c, w, h, esc, lon, lat, cs, r = 1, grueso = 1) {
  c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = '#10224a'; c.fillRect(0, 0, w, h);
  for (const o of cs) {
    c.setTransform(r * esc, 0, 0, r * esc, r * (w / 2 + (o - lon) * esc), r * (h / 2 + lat * esc)); const px = grueso / esc;
    c.strokeStyle = '#ffffff12'; c.lineWidth = px; c.beginPath(); for (let i = -180; i < 180; i += 30) { c.moveTo(i, -90); c.lineTo(i, 90); } for (let i = -60; i <= 60; i += 30) { c.moveTo(-180, i); c.lineTo(180, i); } c.stroke();
    c.fillStyle = '#3a5480'; c.fill(tierra, 'evenodd'); c.strokeStyle = '#7f9ac8'; c.lineWidth = px * 0.8; c.stroke(tierra); c.strokeStyle = '#7f9ac880'; c.lineWidth = px * 0.7; c.stroke(fronteras); c.fillStyle = '#DAB57955'; c.fill(guate); c.strokeStyle = '#DAB579'; c.lineWidth = px * 1.2; c.stroke(guate);
  }
}
function pintaNoche(t) {
  // Oscuridad por altura solar: día, crepúsculos civil, náutico y astronómico, y noche.
  if (!noche) { noche = document.createElement('canvas'); noche.width = 360; noche.height = 180; } if (Math.abs(t - nocheT) < 3e4) return; nocheT = t;
  const s = solFijo(t), d = Math.hypot(...s), x = noche.getContext('2d'), im = x.createImageData(360, 180), sd = s[2] / d, cd = Math.hypot(s[0], s[1]) / d, l0 = Math.atan2(s[1], s[0]), ch = Array.from({ length: 360 }, (_, i) => Math.cos((i - 179.5) * RAD - l0));
  for (let j = 0, q = 3; j < 180; j++) { const f = (89.5 - j) * RAD, a = Math.sin(f) * sd, b = Math.cos(f) * cd; for (let i = 0; i < 360; i++, q += 4) { const h = Math.asin(a + b * ch[i]) * GRA; im.data[q - 3] = 3; im.data[q - 2] = 5; im.data[q - 1] = 18; im.data[q] = h > 0 ? 0 : h > -18 ? 60 + (-h / 18) * 110 : 170; } } x.putImageData(im, 0, 0);
}
function calculaTraza(s, t) {
  const P = Math.min(s.periodo, 1440) * 60e3, n = 180, f = (a, b) => { const r = []; for (let i = 0; i <= n; i++) { const q = a + (b - a) * i / n, e = estado(s, q); if (e) { const g = geodesicas(aFijo(e, gmst(q))); r.push([g.lon, g.lat]); } } return r; };
  const g = gmst(t), orb = []; for (let i = 0; i <= n; i++) { const e = estado(s, t + s.periodo * 60e3 * i / n); if (e) orb.push(e.slice(0, 3)); } return { id: s.id, t, antes: f(t - P, t), luego: f(t, t + P), orb, g };
}
function linea(c, l) { c.beginPath(); let p = null; for (const [lo, la] of l) { if (p !== null) { while (lo + p.d - p.lo > 180) p.d -= 360; while (lo + p.d - p.lo < -180) p.d += 360; c.lineTo(X(lo + p.d), Y(la)); p.lo = lo + p.d; } else { c.moveTo(X(lo), Y(la)); p = { d: 0, lo }; } } }
function envuelve(c, dibuja) { for (const o of [-720, -360, 0, 360, 720]) { c.save(); c.translate(o * k(), 0); dibuja(); c.restore(); } }

let ultT = 0;
function cuadro(n) {
  requestAnimationFrame(cuadro); if (!visible() || document.hidden) return; const lento = quieto() ? 1000 : 33; if (n - ultT < lento && !sucia) return; ultT = n;
  const t = ahora(), s = C.satelites.get(sel), d = s && describir(s, t, observador()); if (!pide && obrero && lista.length && Math.abs(t - posT) > 200) { pide = true; obrero.postMessage({ tipo: 'pos', t }); }
  if (s && (!traza || traza.id !== s.id || Math.abs(t - traza.t) > 6e4)) traza = calculaTraza(s, t); if (n - ultFicha > 1000) { ultFicha = n; if (!$('#lado').contains(document.activeElement) || document.activeElement.closest('#ficha') === null) ficha(); tiempo(); }
  $('#pieMapa').textContent = globo?.activo ? 'Distancias a escala. Los satélites se dibujan muchísimo más grandes de lo que son. Mapa: Natural Earth.' : `Los puntos no están a escala. Dorado: iluminado por el Sol; azul: en sombra. Mapa: Natural Earth.`;
  if (globo?.activo) return globo.dibuja({ t, s, d, traza, pos, sigue });
  if (sigue && d) { vista.lon = d.lon; vista.lat = d.lat; limita(); } if (sucia) { pintaBase(cb, W, H, k(), vista.lon, vista.lat, copias(180), dpr); sucia = false; }
  const c = cc; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); pintaNoche(t); c.imageSmoothingEnabled = true; for (const o of copias()) c.drawImage(noche, X(o - 180), Y(90), 360 * k(), 180 * k());
  const sf = solFijo(t), so = [Math.atan2(sf[1], sf[0]) * GRA, Math.asin(sf[2] / Math.hypot(...sf)) * GRA]; c.lineJoin = 'round';
  envuelve(c, () => { c.fillStyle = '#FFE08A'; c.strokeStyle = '#FFE08A'; c.lineWidth = 1.5; c.beginPath(); c.arc(X(so[0]), Y(so[1]), 6, 0, 7); c.fill(); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(X(so[0]) + 9 * Math.cos(a), Y(so[1]) + 9 * Math.sin(a)); c.lineTo(X(so[0]) + 13 * Math.cos(a), Y(so[1]) + 13 * Math.sin(a)); } c.stroke(); });
  if (traza) envuelve(c, () => { c.lineWidth = 1.5; c.strokeStyle = '#c9d4ff'; c.setLineDash([4, 5]); linea(c, traza.antes); c.stroke(); c.setLineDash([]); c.strokeStyle = '#DAB579'; c.lineWidth = 2; linea(c, traza.luego); c.stroke(); });
  if (d) { const r = radioHuella(d.alt), l = circulo(d.lat, d.lon, r), polo = d.lat * RAD + r > Math.PI / 2 ? 90 : d.lat * RAD - r < -Math.PI / 2 ? -90 : 0; envuelve(c, () => { linea(c, l); c.strokeStyle = '#FFF4DEb0'; c.lineWidth = 1.2; c.stroke(); if (!polo) { c.fillStyle = '#FFF4DE14'; c.fill(); } }); }
  const muchos = lista.length > 400; if (pos) { const ts = muchos ? 2.2 : 5; for (let i = 0; i < pos.length; i += 4) { if (Number.isNaN(pos[i])) continue; const y = Y(pos[i + 1]); c.fillStyle = pos[i + 3] >= 1 ? '#8fa4ee' : '#FFCF6B'; for (let x = X(pos[i]) - 360 * k(); x < W + 9; x += 360 * k()) if (x > -9) { if (muchos) c.fillRect(x - 1, y - 1, ts, ts); else { c.beginPath(); c.arc(x, y, ts / 2 + 0.7, 0, 7); c.fill(); } } } }
  c.font = '500 14px Jost,sans-serif'; const rot = (x, y, s2, col) => { c.lineWidth = 3.5; c.strokeStyle = '#060a19cc'; c.strokeText(s2, x, y); c.fillStyle = col; c.fillText(s2, x, y); };
  envuelve(c, () => { if (lista.length <= 12 && pos) lista.forEach((q, i) => { if (q.id !== sel && !Number.isNaN(pos[i * 4])) rot(X(pos[i * 4]) + 7, Y(pos[i * 4 + 1]) - 5, q.nombre, '#e6e9ff'); }); const x = X(E.lugar.lon), y = Y(E.lugar.lat); c.strokeStyle = '#7fe0c4'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 6, 0, 7); c.moveTo(x, y - 10); c.lineTo(x, y + 10); c.moveTo(x - 10, y); c.lineTo(x + 10, y); c.stroke(); if (vista.z > 1.8) rot(x + 12, y + 16, E.lugar.nombre, '#7fe0c4');
    if (d) { const a = X(d.lon), b = Y(d.lat); c.fillStyle = d.sombra >= 1 ? '#8fa4ee' : '#FFCF6B'; c.beginPath(); c.arc(a, b, 6, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(a, b, 10, 0, 7); c.stroke(); rot(a + 14, b - 8, s.nombre, '#fff'); } });
}

function puntero() {
  const p = new Map(); let mov = 0, sep = 0;
  capa.addEventListener('pointerdown', (e) => { capa.setPointerCapture(e.pointerId); p.set(e.pointerId, [e.offsetX, e.offsetY]); mov = 0; sep = 0; capa.classList.add('arrastra'); });
  capa.addEventListener('pointermove', (e) => { const a = p.get(e.pointerId); if (!a) return; const dx = e.offsetX - a[0], dy = e.offsetY - a[1]; p.set(e.pointerId, [e.offsetX, e.offsetY]); mov += Math.abs(dx) + Math.abs(dy); if (p.size === 2) { const [u, v] = [...p.values()], q = Math.hypot(u[0] - v[0], u[1] - v[1]); if (sep) acerca(q / sep, (u[0] + v[0]) / 2, (u[1] + v[1]) / 2); sep = q; } else if (mov > 4) { if (sigue) { sigue = false; $('#bSig').setAttribute('aria-pressed', false); } vista.lon -= dx / k(); vista.lat += dy / k(); limita(); } });
  const fin = (e) => { if (p.delete(e.pointerId) && mov <= 6 && e.type === 'pointerup') toca(e.offsetX, e.offsetY); sep = 0; if (!p.size) capa.classList.remove('arrastra'); }; capa.addEventListener('pointerup', fin); capa.addEventListener('pointercancel', fin);
  capa.addEventListener('wheel', (e) => { e.preventDefault(); acerca(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
  capa.addEventListener('keydown', (e) => { const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (f) { vista.lon += f[0] * 50 / k(); vista.lat += f[1] * 50 / k(); limita(); e.preventDefault(); } else if (e.key === '+' || e.key === '=') acerca(1.4); else if (e.key === '-') acerca(1 / 1.4); else if (e.key === 'Escape' && eligiendo) terminaElegir(); });
}
function toca(x, y) {
  if (eligiendo) { const lon = ((vista.lon + (x - W / 2) / k() + 540) % 360) - 180, lat = vista.lat - (y - H / 2) / k(); terminaElegir(); if (Math.abs(lat) <= 90) ponLugar({ nombre: `Punto ${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat: +lat.toFixed(4), lon: +lon.toFixed(4), alt: 0 }); return; }
  if (!pos) return; let m = 18 * 18, q = -1; for (let i = 0; i < lista.length; i++) { const dy = Y(pos[i * 4 + 1]) - y; let dx = (((X(pos[i * 4]) - x) / k() + 540) % 360) - 180; dx *= k(); const r = dx * dx + dy * dy; if (r < m) { m = r; q = i; } } if (q >= 0) elige(lista[q].id);
}
export function elegirPunto() { if (globo?.activo) tresD(false); eligiendo = true; capa.classList.add('elige'); avisa('Toca el mapa en tu lugar de observación. Puedes acercarte antes.'); capa.focus(); }
function terminaElegir() { eligiendo = false; capa.classList.remove('elige'); }

async function tresD(si) {
  const b = $('#b3d'); if (si && !globo) { b.disabled = true; try { globo = await (await import('./globo.js')).crearGlobo($('#tresD'), { mundo: () => mundo, pintaBase, lista: () => lista, elige }); } catch { avisa('Este dispositivo no pudo iniciar la vista 3D. El mapa 2D sigue disponible.'); } b.disabled = false; if (!globo) return; }
  globo.activo = si; $('#tresD').hidden = !si; base.hidden = capa.hidden = si; b.setAttribute('aria-pressed', si); b.textContent = si ? 'Vista 2D' : 'Vista 3D'; if (E.tresD !== si) cambia({ tresD: si }); globo.mide(); if (!si) sucia = true;
}

function importar() {
  const d = $('#dImporta'); pinta(d, html`<header><h2 id="dImportaT">Importar elementos orbitales</h2><button data-c>Cerrar</button></header><section><p>Pega elementos GP en CSV u OMM en JSON. También se acepta TLE, un formato complementario que no admite todos los números NORAD de seis dígitos o más.</p><label>Elementos<textarea id="iT" spellcheck="false"></textarea></label><label>O elige un archivo<input id="iF" type="file" accept=".csv,.json,.txt,.tle"></label><p id="iE" class="nota" role="status">Se guardan solo en este dispositivo y se marcan como importados.</p><div class="fila"><button id="iOk" class="oro">Importar</button>${E.importados.length > 0 && html`<button id="iNo">Olvidar los ${E.importados.length} importados</button>`}</div></section>`);
  $('[data-c]', d).onclick = () => d.close(); $('#iF').onchange = async (e) => { const f = e.target.files[0]; if (f && f.size < 2e6) $('#iT').value = await f.text(); else if (f) $('#iE').textContent = 'El archivo supera 2 MB.'; };
  $('#iOk').onclick = () => { try { const r = C.importarTexto($('#iT').value); $('#iE').textContent = `${r.formato}: ${r.cuenta} importados${r.errores.length ? `, ${r.errores.length} rechazados (${r.errores[0].motivo})` : ''}.`; if (r.cuenta) { d.close(); cambia({ categoria: 'importados' }); $('#cat').value = 'importados'; categoria(true); avisa(`Satélites importados desde ${r.formato}: ${r.cuenta}.`); } } catch (e) { $('#iE').textContent = `No se pudo importar: ${e.message}.`; } };
  const no = $('#iNo'); if (no) no.onclick = () => { C.olvidaImportados(); d.close(); avisa('Se olvidaron los elementos importados.'); categoria(); }; d.showModal();
}
