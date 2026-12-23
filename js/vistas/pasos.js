// Vista principal: próximos pasos sobre el lugar del observador.
import { $, $$, html, pinta, num, rumbo, avisa, descarga } from '../util.js';
import { E, cambia, alCambiar, observador, ponReloj } from '../estado.js';
import * as C from '../catalogo.js';
import { CLASES, CRITERIOS } from '../nucleo/pasos.js';
import { vigencia, crearSatelite } from '../nucleo/orbita.js';
import { faseLunar } from '../nucleo/luna.js';
import * as T from '../tiempo.js';
import { montarCarta } from './carta.js';
import { crearICS } from '../ics.js';
import { pronostico, enHora } from '../meteo.js';

const V = () => $('#v-pasos'); let obreros = [], pasos = [], errores = [], sel = null, quitaCarta = null, corrida = 0, calculando = false, sats = new Map(), t0 = 0, irMapa = () => {}, cuentaT = 0;
const avisos = new Map();
export const alMapa = (f) => { irMapa = f; };
const clave = (p) => `${p.id}-${Math.round(p.max.t / 60e3)}`;
const util = (p) => p.ventanas.length > 0;
const instante = (p) => p.ventanas[0]?.ini ?? p.max.t;

export function montar() {
  const ops = [['principales', 'ISS, Tiangong y Hubble'], ['favoritos', 'Mis favoritos'], ['visual', 'Candidatos a observación visual'], ['starlink-ultimo', 'Starlink: lanzamiento más reciente'], ['weather', 'Meteorológicos'], ['gnss', 'Navegación'], ['resource', 'Observación terrestre'], ['science', 'Científicos'], ['importados', 'Importados por mí']];
  pinta(V(), html`<div id="proximo" role="status"></div>
   <div id="filtros"><label>Satélites<select id="fObj">${ops.map(([v, n]) => html`<option value="${v}">${n}</option>`)}</select></label>
    <div><span class="nota" id="perN">Período</span><div class="seg" role="group" aria-labelledby="perN">${[[1, '24 horas'], [3, '3 días'], [7, '7 días']].map(([d, n]) => html`<button data-d="${d}">${n}</button>`)}</div></div>
    <label class="marca"><input type="checkbox" id="fVis">Solo potencialmente visibles</label>
    <details id="mas"><summary>Más filtros</summary><div>
     <label><span>Elevación mínima: <b id="fElN"></b></span><input type="range" id="fEl" min="0" max="60" step="5"></label>
     <label>Oscuridad del cielo<select id="fSol"><option value="-6">Crepúsculo civil (Sol a −6°)</option><option value="-12">Crepúsculo náutico (−12°)</option><option value="-18">Crepúsculo astronómico (−18°)</option></select></label>
     <label>Desde las<input type="time" id="fDe"></label><label>Hasta las<input type="time" id="fA"></label>
     <label>Recordatorio<select id="fAv">${[5, 10, 15, 30, 60].map((m) => html`<option value="${m}">${m} minutos antes</option>`)}</select></label>
     <button id="fCal">Exportar la lista al calendario</button></div></details></div>
   <div id="dos"><div id="lista"></div><div id="detalle"></div></div>`);
  $('#fObj').onchange = (e) => cambia({ objetivo: e.target.value }); $$('[data-d]', V()).forEach((b) => { b.onclick = () => cambia({ dias: +b.dataset.d }); });
  $('#fVis').onchange = (e) => cambia({ soloVisibles: e.target.checked }); $('#fEl').oninput = (e) => { $('#fElN').textContent = `${e.target.value}°`; }; $('#fEl').onchange = (e) => cambia({ elMin: +e.target.value });
  $('#fSol').onchange = (e) => cambia({ solMax: +e.target.value }); $('#fDe').onchange = (e) => cambia({ desde: e.target.value }); $('#fA').onchange = (e) => cambia({ hasta: e.target.value }); $('#fAv').onchange = (e) => cambia({ avisoMin: +e.target.value });
  $('#fCal').onclick = () => { const l = filtrados().slice(0, 200); if (!l.length) return avisa('No hay pasos en la lista para exportar.'); descarga('pandaorbital-pasos.ics', crearICS(l, E.lugar, E.avisoMin), 'text/calendar'); };
  $('#lista').onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) elige(pasos.find((p) => clave(p) === b.dataset.p), true); if (e.target.closest('#verTodos')) cambia({ soloVisibles: false }); if (e.target.closest('#ver7')) cambia({ dias: 7 }); };
  alCambiar((c) => { if (['lugar', 'objetivo', 'dias', 'elMin', 'solMax', 'importados'].some((k) => k in c) || ('favoritos' in c && E.objetivo === 'favoritos')) calcular(); else if (['soloVisibles', 'desde', 'hasta'].some((k) => k in c)) { controles(); lista(); proximo(); } else if ('meteo' in c || 'favoritos' in c) detalle(); });
  setInterval(tic, 1000); calcular();
}
function controles() {
  const s = $('#fObj'); $('#unSat')?.remove();
  if (E.objetivo.startsWith('sat:')) { const o = document.createElement('option'); o.id = 'unSat'; o.value = E.objetivo; o.textContent = C.satelites.get(+E.objetivo.slice(4))?.nombre ?? `NORAD ${E.objetivo.slice(4)}`; s.prepend(o); }
  s.value = E.objetivo; $$('[data-d]', V()).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.d === E.dias)); $('#fVis').checked = E.soloVisibles; $('#fEl').value = E.elMin; $('#fElN').textContent = `${E.elMin}°`; $('#fSol').value = E.solMax; $('#fDe').value = E.desde; $('#fA').value = E.hasta; $('#fAv').value = E.avisoMin;
}
async function calcular() {
  const yo = ++corrida; apaga(); pasos = []; errores = []; calculando = true; $('#dos').classList.remove('abierto'); controles(); lista('Leyendo el catálogo orbital.'); proximo();
  let l; try { l = await C.objetivos(E.objetivo); } catch (e) { if (yo === corrida) { calculando = false; pinta($('#lista'), html`<div class="vacio"><p>No se pudo leer el catálogo: ${e.message}.</p></div>`); pinta($('#proximo'), ''); } return; }
  if (yo !== corrida) return; controles(); sats = new Map(l.map((s) => [s.id, s]));
  if (!l.length) { calculando = false; sel = null; detalle(); pinta($('#lista'), html`<div class="vacio"><p>${E.objetivo === 'favoritos' ? 'Aún no tienes satélites favoritos. Búscalos en el Mapa y márcalos ahí.' : 'No hay satélites en esta selección.'}</p></div>`); return proximo(); }
  // Se reparte la carga entre varios Web Workers, dejando un núcleo libre para la interfaz.
  t0 = Date.now(); const n = Math.max(1, Math.min(4, l.length, (navigator.hardwareConcurrency || 2) - 1)), hechos = Array(n).fill(0); let quedan = n;
  for (let i = 0; i < n; i++) {
    const w = new Worker(new URL('../obrero.js', import.meta.url), { type: 'module' }); obreros.push(w);
    w.onerror = () => { if (yo !== corrida) return; corrida++; calculando = false; apaga(); pinta($('#proximo'), ''); pinta($('#lista'), html`<div class="vacio"><p>El cálculo falló en este navegador. Recarga la página; si persiste, actualiza el navegador.</p></div>`); };
    w.onmessage = ({ data: d }) => {
      if (yo !== corrida) return; if (d.tipo === 'error') { errores.push(d); return; }
      for (const p of d.pasos) pasos.push(p); if (d.tipo === 'avance') { hechos[i] = d.hechos; lista(null, hechos.reduce((a, b) => a + b) / l.length); return; }
      hechos[i] = d.total; if (--quedan) return;
      calculando = false; apaga(); pasos.sort((a, b) => instante(a) - instante(b)); const v = filtrados(); sel = v.find((p) => sel && clave(p) === clave(sel)) ?? v.find((p) => p.hasta > Date.now()) ?? null; lista(); detalle(); proximo();
    };
    w.postMessage({ tipo: 'pasos', omms: l.filter((_, j) => j % n === i).map((s) => s.omm), lugar: E.lugar, t0, t1: t0 + E.dias * 864e5, op: { elMin: E.elMin, solMax: E.solMax } });
  }
}
function apaga() { obreros.forEach((w) => w.terminate()); obreros = []; }
function enHorario(p) {
  if (!E.desde && !E.hasta) return true; const m = (s, d) => (s ? +s.slice(0, 2) * 60 + +s.slice(3) : d), a = m(E.desde, 0), b = m(E.hasta, 1440), x = T.minutoLocal(instante(p), E.lugar.tz); return a <= b ? x >= a && x <= b : x >= a || x <= b;
}
const filtrados = () => pasos.filter((p) => (!E.soloVisibles || util(p)) && enHorario(p)).sort((a, b) => instante(a) - instante(b));

function lista(msj, avance) {
  const n = $('#lista'); if (msj || avance !== undefined) return pinta(n, html`<div class="vacio"><p>${msj ?? `Calculando pasos: ${num(avance * 100)} %`}</p>${avance !== undefined && html`<progress value="${avance}" max="1"></progress>`}</div>`);
  if (calculando) return; const l = filtrados(), tz = E.lugar.tz, c = {}; for (const p of pasos) c[p.clase] = (c[p.clase] ?? 0) + 1;
  const res = Object.keys(CLASES).filter((k) => c[k]).map((k) => `${({ favorable: 'favorables', limitado: 'con condiciones limitadas', oscuro: 'no iluminados', diurno: 'diurnos', bajo: 'por debajo de la elevación mínima' })[k]} ${num(c[k])}`).join(', ');
  const err = errores.length > 0 && html`<p class="nota">Sin cálculo para ${errores.length === 1 ? errores[0].nombre : `${errores.length} satélites`}: ${errores[0].motivo}.</p>`;
  if (!l.length) return pinta(n, html`<div class="vacio"><h2>${E.soloVisibles ? 'Sin pasos potencialmente visibles' : 'Sin pasos'}</h2><p>${pasos.length ? `En este período hay ${pasos.length} pasos sobre el horizonte (${res}), pero ninguno cumple los filtros.` : 'Ningún satélite de la selección sube sobre el horizonte en este período.'}</p><div class="fila">${E.dias < 7 && html`<button id="ver7" class="oro">Buscar en 7 días</button>`}${E.soloVisibles && pasos.length > 0 && html`<button id="verTodos">Ver todos los pasos</button>`}</div>${err}</div>`);
  let dia = ''; const MAX = 400;
  pinta(n, html`${l.slice(0, MAX).map((p) => { const t = instante(p), d = T.diaLocal(t, tz), v = p.ventanas[0]; const cab = d !== dia && html`<h3>${T.fecha(t, tz)}</h3>`; dia = d;
    return html`${cab}<button class="paso" data-p="${clave(p)}" ${sel && clave(sel) === clave(p) ? 'aria-current' : ''}><span class="h">${T.hora(t, tz, false)}</span><span class="n">${p.nombre}</span><span class="el">${num(v ? v.elMax : p.max.el)}°</span><span class="d"><span class="clase ${p.clase}">${corto[p.clase]}</span>${p.sale && p.pone ? ` · de ${rumbo(p.sale.az)} a ${rumbo(p.pone.az)}` : ' · larga duración'}${v ? ` · ${T.duracion(v.dur)}` : ''}</span></button>`; })}
   ${l.length > MAX && html`<p class="nota">Se muestran los primeros ${MAX} de ${num(l.length)} pasos. Reduce el período o sube la elevación mínima.</p>`}<p class="nota">Pasos del período: ${res}. Los grados son la altura máxima ${E.soloVisibles ? 'en el tramo potencialmente visible' : 'del tramo visible o, si no lo hay, del paso'}.</p>${err}`);
}
const corto = { favorable: 'Favorable', limitado: 'Limitado', oscuro: 'No iluminado', diurno: 'Diurno', bajo: 'Muy bajo' };

function elige(p, foco) { sel = p; $$('.paso', V()).forEach((b) => b.toggleAttribute('aria-current', b.dataset.p === clave(p))); $('#dos').classList.add('abierto'); detalle(); if (foco && innerWidth <= 820) $('#detalle').scrollIntoView({ block: 'start' }); }

function detalle() {
  quitaCarta?.(); quitaCarta = null; const n = $('#detalle'), p = sel; n.hidden = !p; if (!p) return pinta(n, '');
  const s = sats.get(p.id) ?? C.satelites.get(p.id), tz = E.lugar.tz, vg = vigencia(s, p.max.t), h = (t) => T.hora(t, tz), fv = E.favoritos.includes(p.id), larga = p.hasta - p.desde > 12 * 36e5;
  const dh = (t) => (larga ? `${T.fechaCorta(t, tz)}, ${h(t)}` : h(t)), fila = (x, k) => html`<tr><th scope="row">${k}</th>${x ? html`<td>${dh(x.t)}</td><td>${rumbo(x.az)} (${num(x.az)}°)</td><td>${num(x.el)}°</td><td>${num(x.dist)} km</td>` : html`<td colspan="4">${k === 'Aparece' ? 'Ya estaba sobre el horizonte' : 'Sigue sobre el horizonte al final del período'}</td>`}</tr>`;
  const tx = { 'luz>penumbra': 'Entra en penumbra', 'penumbra>umbra': 'Entra en la sombra de la Tierra', 'umbra>penumbra': 'Empieza a salir de la sombra', 'penumbra>luz': 'Sale a la luz del Sol' };
  pinta(n, html`<div class="cab"><div><h2>${p.nombre}</h2><p class="nota">NORAD ${p.id} · ${p.regimen} · ${T.fecha(p.max.t, tz)}</p><p class="clase ${p.clase}">${CLASES[p.clase]}</p></div><button id="volver">Volver a la lista</button></div>
   <div class="ventana">${p.ventanas.length ? html`${p.ventanas.slice(0, 7).map((v) => html`<p>Intervalo potencialmente visible: <strong>${dh(v.ini)} a ${dh(v.fin)}</strong> (${T.duracion(v.dur)}), hasta ${num(v.elMax)}° hacia el ${rumbo(v.azMax)}</p>`)}` : html`<p>Sin intervalo de visibilidad óptica: ${({ oscuro: 'el satélite pasa dentro de la sombra de la Tierra mientras el cielo está oscuro', diurno: 'el cielo está demasiado claro durante el paso', bajo: `no supera los ${p.elMin}° de elevación mínima` })[p.clase]}.</p>`}
    ${p.motivo.length > 0 && html`<p class="nota">Condiciones limitadas porque ${p.motivo.join('; ')}.</p>`}<p class="nota">Intervalo completo sobre el horizonte: ${dh(p.desde)} a ${dh(p.hasta)} (${T.duracion(p.hasta - p.desde)}).</p></div>
   <div id="cuerpo"><div class="carta" id="carta"></div><div style="display:grid;gap:16px">
    <div class="tabla"><table><thead><tr><th></th><th scope="col">Hora</th><th scope="col">Dirección</th><th scope="col">Altura</th><th scope="col">Distancia</th></tr></thead><tbody>${fila(p.sale, 'Aparece')}${fila(p.max, 'Máximo')}${fila(p.pone, 'Desaparece')}</tbody></table></div>
    <dl class="datos"><dt>Altitud orbital</dt><dd>${num(p.max.alt, 1)} km en el máximo</dd><dt>Velocidad</dt><dd>${num(p.max.vel, 2)} km/s (${num(p.max.vel * 3600)} km/h)</dd><dt>Iluminación</dt><dd>${{ luz: 'Iluminado por el Sol', penumbra: 'En penumbra', umbra: 'En la sombra de la Tierra' }[p.max.luz]} en el máximo${p.cambios.slice(0, 4).map((c) => html`<br>${tx[c.cambio] ?? c.cambio}: ${dh(c.t)}, a ${num(Math.max(0, c.el))}°`)}</dd><dt>Altura del Sol</dt><dd>${num(p.max.sol, 1)}° en el máximo</dd><dt>Brillo</dt><dd>Desconocido: sin datos fotométricos fiables</dd>
     <dt>Elementos</dt><dd>${s.fuente}, época ${T.utc(s.epoca)}<br>${T.antiguedad(vg.dias)} de antigüedad al momento del paso${vg.nivel !== 'vigente' ? html`. <b>${vg.nivel === 'antiguo' ? 'Elementos antiguos: predicción poco fiable.' : 'La hora puede variar; vuelve a calcular más cerca de la fecha.'}</b>` : ''}</dd><dt>Descarga</dt><dd>${T.utc(s.descargado)}</dd></dl>
    <div class="fila"><button id="bCal" class="oro">Añadir al calendario</button><button id="bRec" aria-pressed="${avisos.has(clave(p))}">${avisos.has(clave(p)) ? 'Quitar recordatorio' : 'Recordarme'}</button><button id="bFav" aria-pressed="${fv}">${fv ? 'En favoritos' : 'Añadir a favoritos'}</button><button id="bMapa">Ver en el mapa</button></div>
    <section id="clima" style="display:grid;gap:8px"></section></div></div>`);
  $('#volver').onclick = () => { $('#dos').classList.remove('abierto'); $('#lista').scrollIntoView({ block: 'nearest' }); };
  $('#bCal').onclick = () => descarga(`${p.nombre.replace(/[^\w-]+/g, '_')}.ics`, crearICS([p], E.lugar, E.avisoMin), 'text/calendar');
  $('#bRec').onclick = () => recordar(p); $('#bFav').onclick = () => { avisa(C.alternaFavorito(p.id) ? `${p.nombre} está en tus favoritos.` : `${p.nombre} ya no está en tus favoritos.`); detalle(); };
  $('#bMapa').onclick = () => { ponReloj(instante(p), 1); irMapa(p.id); };
  quitaCarta = montarCarta($('#carta'), p, s); clima(p);
}

async function clima(p) {
  const t = p.ventanas[0]?.tMax ?? p.max.t, f = faseLunar(t, observador()), n = $('#clima');
  const cielo = html`<h3>Condiciones del cielo</h3><p class="nota">Luna: ${f.nombre.toLowerCase()}, ${num(f.iluminacion * 100)} % iluminada, ${f.el > 0 ? `a ${num(f.el)}° de altura` : 'bajo el horizonte'} (calculado).</p>`;
  if (!E.meteo) { pinta(n, html`${cielo}<p>Datos meteorológicos no disponibles.</p><p class="nota">Puedes conectar el pronóstico de Open-Meteo. Se le enviarán tus coordenadas redondeadas a 0.1°.</p><div><button id="cOn">Conectar pronóstico</button></div>`); $('#cOn').onclick = () => cambia({ meteo: true }); return; }
  pinta(n, html`${cielo}<p class="nota">Consultando el pronóstico.</p>`);
  let h = null, r = null, m = ''; try { r = await pronostico(E.lugar); h = enHora(r, t); if (!h) m = 'El pronóstico no cubre la hora de este paso.'; } catch { m = 'La fuente no respondió.'; }
  if (sel !== p || !n.isConnected) return; const x = (v, u, d = 0) => (v === null || v === undefined ? 'sin dato' : `${num(v, d)} ${u}`), fin = () => { $('#cOff').onclick = () => cambia({ meteo: false }); };
  if (!h) { pinta(n, html`${cielo}<p>Datos meteorológicos no disponibles. ${m}</p><div><button id="cOff" class="llano">Desconectar pronóstico</button></div>`); return fin(); }
  pinta(n, html`${cielo}<dl class="datos"><dt>Nubosidad total</dt><dd>${x(h.total, '%')}</dd><dt>Baja, media y alta</dt><dd>${x(h.baja, '%')}, ${x(h.media, '%')}, ${x(h.alta, '%')}</dd><dt>Humedad relativa</dt><dd>${x(h.humedad, '%')}</dd><dt>Precipitación</dt><dd>${x(h.lluvia, 'mm', 1)}</dd><dt>Viento</dt><dd>${x(h.viento, 'km/h')}</dd></dl><p class="nota">Pronóstico para las ${T.hora(h.t, E.lugar.tz, false)}. ${r.enlace ? html`<a href="${r.enlace}" target="_blank" rel="noopener">${r.fuente}</a>` : r.fuente}, CC BY 4.0. No modifica la clasificación astronómica del paso. <button id="cOff" class="llano">Desconectar</button></p>`); fin();
}

async function recordar(p) {
  const k = clave(p); if (avisos.has(k)) { clearTimeout(avisos.get(k)); avisos.delete(k); detalle(); return; }
  const cuando = instante(p) - E.avisoMin * 60e3 - Date.now(); if (cuando < 0) return avisa('Ese paso ya empezó o falta menos tiempo que el del recordatorio.');
  if (cuando > 24 * 36e5) return avisa('Para pasos de otro día usa «Añadir al calendario»: su alarma funciona con la página cerrada.');
  let permiso = 'denied'; if ('Notification' in window) { try { permiso = await Notification.requestPermission(); } catch { /* sin soporte */ } }
  avisos.set(k, setTimeout(() => { avisos.delete(k); const m = `${p.nombre} pasa en ${E.avisoMin} minutos. Mira hacia el ${rumbo(p.ventanas[0]?.azMax ?? p.max.az)}.`; avisa(m); if (permiso === 'granted') { try { new Notification('PandaOrbital', { body: m, icon: 'img/panda.webp' }); } catch { /* algunos móviles no lo permiten */ } } }, cuando));
  avisa('Recordatorio activo solo mientras esta página siga abierta. Para un aviso seguro, añádelo al calendario.'); detalle();
}

function proximo() {
  const n = $('#proximo'); if (calculando) return pinta(n, html`<p class="nota">Calculando los próximos pasos sobre ${E.lugar.nombre}.</p>`);
  const a = Date.now(), p = pasos.filter((x) => util(x) && x.ventanas.some((v) => v.fin > a)).sort((x, y) => x.ventanas.find((v) => v.fin > a).ini - y.ventanas.find((v) => v.fin > a).ini);
  const q = p.find((x) => x.clase === 'favorable') ?? p[0]; cuentaT = 0;
  if (!q) return pinta(n, html`<p>No hay pasos potencialmente visibles de esta selección en ${E.dias === 1 ? 'las próximas 24 horas' : `los próximos ${E.dias} días`} desde ${E.lugar.nombre}.</p>`);
  const v = q.ventanas.find((w) => w.fin > a); cuentaT = v; pinta(n, html`<span class="cuenta" id="cuenta"></span><p>${q.clase === 'favorable' ? 'Próximo candidato favorable' : 'Próximo paso potencialmente visible'}: <strong>${q.nombre}</strong>, ${T.fecha(v.ini, E.lugar.tz)} a las ${T.hora(v.ini, E.lugar.tz)}. Llega a ${num(v.elMax)}° hacia el ${rumbo(v.azMax)}. <button class="llano" id="verProx">Ver hacia dónde mirar</button></p>`);
  $('#verProx').onclick = () => elige(q, true); tic();
}
function tic() { if (!cuentaT || V().hidden) return; const c = $('#cuenta'), a = Date.now(); if (!c) return; if (a > cuentaT.fin) return proximo(); c.textContent = a >= cuentaT.ini ? 'Ahora' : T.cuenta(cuentaT.ini - a); }
export function pasosDe(id) { cambia({ objetivo: `sat:${id}` }); }
export { CRITERIOS, crearSatelite };
