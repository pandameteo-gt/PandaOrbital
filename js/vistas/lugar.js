import { $, html, pinta, avisa, coord, num } from '../util.js';
import { E, cambia, LUGAR0 } from '../estado.js';
import zonaDe from '../vendor/tz-lookup.js';

let deps = null; const d = () => $('#dLugar');
const nav = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function zona(lat, lon) { try { const z = zonaDe(lat, lon); new Intl.DateTimeFormat('es', { timeZone: z }); return z; } catch { return nav || 'UTC'; } }
export function ponLugar(l) { cambia({ lugar: { tz: zona(l.lat, l.lon), alt: 0, ...l } }); d().close(); avisa(`Ubicación: ${l.nombre}`); }
let alElegir = null; export const siElige = (f) => { alElegir = f; };

export async function abrirLugar() {
  deps ??= (await (await fetch('data/geo/departamentos.json')).json()).lugares;
  const L = E.lugar, fav = E.lugares.some((x) => x.lat === L.lat && x.lon === L.lon);
  pinta(d(), html`<header><h2 id="dLugarT">Tu ubicación</h2><button data-c>Cerrar</button></header>
   <p class="nota">${L.nombre}: ${coord(L.lat, L.lon)}, ${num(L.alt)} m. Zona horaria ${L.tz}.</p>
   <section><label>Departamento de Guatemala (cabecera)<select id="lDep"><option value="">Elige un departamento</option>${deps.map((x, i) => html`<option value="${i}">${x.departamento}: ${x.cabecera}</option>`)}</select></label>
    <div class="fila"><button id="lGeo">Usar mi ubicación</button><button id="lMapa">Elegir en el mapa</button><button id="lFav">${fav ? 'Quitar de favoritas' : 'Guardar como favorita'}</button></div><p id="lEst" class="nota" role="status">Tu ubicación se usa solo en este dispositivo para calcular.</p></section>
   ${E.lugares.length > 0 && html`<section><h3>Favoritas</h3><div class="guardados">${E.lugares.map((x, i) => html`<div><button data-f="${i}">${x.nombre}</button><button data-q="${i}" aria-label="Quitar ${x.nombre}">Quitar</button></div>`)}</div></section>`}
   <section><h3>Coordenadas</h3><form method="dialog" id="lForm" novalidate><label>Nombre<input id="lNom" maxlength="60" placeholder="Mi sitio de observación"></label><div class="tres"><label>Latitud (°)<input id="lLat" inputmode="text" placeholder="14.641" required></label><label>Longitud (°)<input id="lLon" inputmode="text" placeholder="-90.513" required></label><label>Altitud (m)<input id="lAlt" inputmode="numeric" placeholder="0"></label></div><p class="nota">Sur y oeste son negativos.</p><button class="oro">Usar estas coordenadas</button></form></section>`);
  const n = (id) => Number($(id).value.trim().replace(',', '.').replace('−', '-'));
  $('[data-c]', d()).onclick = () => d().close();
  $('#lDep').onchange = (e) => { const x = deps[e.target.value]; if (x) ponLugar({ nombre: x.departamento === 'Guatemala' ? x.cabecera : `${x.cabecera}, ${x.departamento}`, lat: x.lat, lon: x.lon, alt: x.alt, tz: 'America/Guatemala' }); };
  $('#lGeo').onclick = () => {
    if (!navigator.geolocation) { $('#lEst').textContent = 'Este navegador no ofrece geolocalización.'; return; }
    $('#lEst').textContent = 'Buscando tu ubicación.';
    navigator.geolocation.getCurrentPosition(({ coords: c }) => ponLugar({ nombre: 'Mi ubicación', lat: +c.latitude.toFixed(4), lon: +c.longitude.toFixed(4), alt: Math.round(c.altitude ?? 0) }),
      (e) => { $('#lEst').textContent = e.code === 1 ? 'No se concedió permiso. Puedes elegir un departamento, el mapa o las coordenadas.' : 'No se pudo obtener la ubicación. Elige un departamento, el mapa o las coordenadas.'; }, { timeout: 12e3, maximumAge: 6e5 });
  };
  $('#lMapa').onclick = () => { d().close(); alElegir?.(); };
  $('#lFav').onclick = () => { cambia({ lugares: fav ? E.lugares.filter((x) => !(x.lat === L.lat && x.lon === L.lon)) : [...E.lugares, L].slice(-20) }); d().close(); abrirLugar(); };
  d().querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => ponLugar(E.lugares[b.dataset.f]); });
  d().querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { cambia({ lugares: E.lugares.filter((_, i) => i !== +b.dataset.q) }); d().close(); abrirLugar(); }; });
  $('#lForm').onsubmit = (e) => {
    e.preventDefault(); const lat = n('#lLat'), lon = n('#lLon'), alt = n('#lAlt') || 0;
    if ($('#lLat').value.trim() === '' || !(Math.abs(lat) <= 90)) return falla('#lLat', 'La latitud va de -90 a 90.'); if ($('#lLon').value.trim() === '' || !(Math.abs(lon) <= 180)) return falla('#lLon', 'La longitud va de -180 a 180.'); if (!(alt >= -500 && alt <= 9000)) return falla('#lAlt', 'La altitud va de -500 a 9000 m.');
    ponLugar({ nombre: $('#lNom').value.trim() || `Sitio ${lat.toFixed(2)}, ${lon.toFixed(2)}`, lat, lon, alt });
  };
  const falla = (id, t) => { avisa(t); $(id).focus(); };
  if (!d().open) d().showModal();
}
export { LUGAR0 };
