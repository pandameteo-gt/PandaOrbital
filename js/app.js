import { $, $$, html, pinta, num, avisa } from './util.js';
import { E, alCambiar, observador, quieto } from './estado.js';
import * as C from './catalogo.js';
import * as T from './tiempo.js';
import { describir } from './nucleo/orbita.js';
import * as Pasos from './vistas/pasos.js';
import * as Mapa from './vistas/mapa.js';
import * as Aprende from './vistas/aprende.js';
import * as Fuentes from './vistas/fuentes.js';
import { abrirLugar, siElige } from './vistas/lugar.js';

const VISTAS = { pasos: Pasos, mapa: Mapa, aprende: Aprende, fuentes: Fuentes }, montadas = new Set();
let dentro = false; try { dentro = !!sessionStorage.getItem('pandaorbital.dentro') || (location.hash.length > 1); } catch { /* sin almacenamiento */ }
const lista = C.iniciar().then(() => true, (e) => { alerta(e.message); return false; });

async function ruta() {
  const id = VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'pasos'; if (!await lista && (id === 'pasos' || id === 'mapa')) { $$('.vista').forEach((v) => { v.hidden = v.id !== `v-${id}`; }); return; }
  $$('.vista').forEach((v) => { v.hidden = v.id !== `v-${id}`; }); $$('#nav a').forEach((a) => (a.hash === `#${id}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (!montadas.has(id)) { montadas.add(id); VISTAS[id].montar(); } document.title = `${{ pasos: 'Pasos', mapa: 'Mapa', aprende: 'Aprende', fuentes: 'Fuentes' }[id]} · PandaOrbital`; scrollTo(0, 0); return VISTAS[id].mostrar?.();
}
const ve = async (id) => { if (location.hash !== `#${id}`) { history.pushState(null, '', `#${id}`); } await ruta(); };
function alerta(t) { const n = $('#alerta'); n.textContent = t; n.hidden = !t; }
function vigencia() {
  const m = C.manifiesto; if (!m) return; const g = m.grupos.stations, h = (Date.now() - Date.parse(g.descargado)) / 36e5;
  if (h > 24) alerta(`El catálogo orbital se descargó hace ${T.antiguedad(h / 24)}. Las predicciones pueden haber perdido precisión.`); else if (C.sinConexion) alerta('Sin conexión: se usa el último catálogo guardado en este dispositivo.'); else alerta('');
}
function cabeza() { const l = E.lugar; $('#lugarN').textContent = l.nombre; $('#reloj').textContent = `${T.hora(Date.now(), l.tz, false)} (${T.nombreZona(l.tz)})`; $('#lugarBtn').setAttribute('aria-label', `Ubicación: ${l.nombre}. Cambiar`); document.documentElement.classList.toggle('quieto', quieto()); document.documentElement.classList.toggle('mueve', E.quieto === false); }

Pasos.alMapa(async (id) => { await ve('mapa'); Mapa.elige(id, true); }); Mapa.aPasos((id) => { ve('pasos').then(() => Pasos.pasosDe(id)); }); siElige(async () => { await ve('mapa'); Mapa.elegirPunto(); });
$('#lugarBtn').onclick = () => abrirLugar().catch(() => avisa('No se pudo abrir la lista de lugares.')); addEventListener('hashchange', ruta); addEventListener('popstate', ruta); alCambiar(cabeza); cabeza(); setInterval(() => { cabeza(); vigencia(); }, 2e4); lista.then(vigencia);

const b = $('#bienvenida'), main = [$('#cabeza'), $('main')];
function entra() { try { sessionStorage.setItem('pandaorbital.dentro', '1'); } catch { /* nada */ } main.forEach((x) => { x.inert = false; }); b.classList.add('sale'); setTimeout(() => { b.hidden = true; }, quieto() ? 0 : 800); if (!location.hash) history.replaceState(null, '', '#pasos'); ruta(); }
async function bienvenida() {
  b.hidden = false; b.classList.remove('sale'); main.forEach((x) => { x.inert = true; }); $('#comenzar').focus({ preventScroll: true });
  if (!await lista) return; await C.cargaGrupo('stations').catch(() => {}); const s = C.satelites.get(25544);
  const di = () => { if (b.hidden || !s) return; const d = describir(s, Date.now(), observador()); if (d) pinta($('#vivo'), html`En este momento la ISS vuela a ${num(d.alt)} km de altitud y a ${num(d.dist)} km de ${E.lugar.nombre}${d.el > 0 ? `, a ${num(d.el)}° sobre su horizonte` : ', bajo su horizonte'}.`); setTimeout(di, 2000); }; di();
}
$('#comenzar').onclick = entra; $('#marca').onclick = bienvenida; if (dentro) { b.hidden = true; ruta(); } else bienvenida();
