import { $, html, pinta, num, avisa } from '../util.js';
import * as C from '../catalogo.js';
import * as T from '../tiempo.js';
import { E, cambia, alCambiar, borraTodo, quieto } from '../estado.js';
const a = (t, u) => html`<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
export function montar() {
  const m = C.manifiesto, tz = E.lugar.tz;
  pinta($('#v-fuentes'), html`<div class="presenta"><img src="img/panda.webp" width="76" height="76" alt=""><div><h1>Fuentes y método</h1><p>De dónde sale cada número y hasta dónde confiar en él.</p></div></div>
  <section><h2>Catálogo orbital</h2><p>Elementos GP de ${a('CelesTrak', 'https://celestrak.org/')}, mantenido por el Dr. T.S. Kelso, a partir de datos públicos de la Fuerza Espacial de Estados Unidos. Se descargan de forma centralizada, como máximo cada tres o cuatro horas; tu navegador nunca consulta a CelesTrak.</p>
   ${m ? html`<div class="tabla"><table><thead><tr><th scope="col">Grupo</th><th scope="col">Satélites</th><th scope="col">Descargado</th><th scope="col">Épocas de los elementos</th></tr></thead><tbody>${Object.entries(m.grupos).map(([k, g]) => html`<tr><td>${C.nombreGrupo(k)}</td><td>${num(g.cuenta)}</td><td>${T.fechaCorta(Date.parse(g.descargado), tz)}, ${T.hora(Date.parse(g.descargado), tz, false)}</td><td>${T.fechaCorta(Date.parse(g.epocaMin + 'Z'), tz)} a ${T.fechaCorta(Date.parse(g.epocaMax + 'Z'), tz)}</td></tr>`)}</tbody></table></div>${m.bloqueo && html`<p><b>Actualización detenida</b> desde el ${T.utc(Date.parse(m.bloqueo.fecha))} (${m.bloqueo.motivo}). Se usa la última descarga válida.</p>`}` : html`<p>Catálogo no disponible.</p>`}</section>
  <section><h2>Cómo se calcula</h2><ul>
   <li>Posición: SGP4/SDP4 con ${a('Satellite.js', 'https://github.com/shashwatak/satellite-js')} (MIT). El resultado, en el marco TEME, se gira a la Tierra con la hora sidérea media.</li>
   <li>Azimut, elevación y distancia: elipsoide WGS-84, elevación geométrica sin refracción atmosférica.</li>
   <li>Sol: fórmula de baja precisión de Vallado. Sombra: conos de umbra y penumbra comparando los discos aparentes del Sol y de la Tierra, con corrección por achatamiento.</li>
   <li>Visibilidad potencial: elevación mínima, Sol bajo el umbral elegido y satélite fuera de la umbra. Son filtros configurables, no límites universales.</li>
   <li>«Favorable» exige además llegar a 30° en el tramo visible, durar un minuto o más y estar a menos de 3 000 km. Es un criterio propio de esta aplicación.</li></ul></section>
  <section><h2>Precisión medida</h2><p>Comprobado el 23 de diciembre de 2026 con los datos de ese día:</p><ul>
   <li>SGP4: 666 estados de 33 satélites de referencia de ${a('Vallado y otros (2006)', 'https://celestrak.org/publications/AIAA/2006-6753/')}, con diferencia máxima de 0.0000001 km.</li>
   <li>987 pasos frente a Skyfield con los mismos elementos, en cinco lugares: menos de 0.7 s en horas y de 0.02° en elevación.</li>
   <li>202 entradas y salidas de sombra frente a un trazado de rayos independiente con la efeméride DE421 del JPL: mediana de 0.05 s, máximo de 1.2 s.</li>
   <li>33 pasos de la ISS sobre la Ciudad de Guatemala, a siete días, frente a la trayectoria que publica el Centro Espacial Johnson de la NASA: de 2 a 9 s de diferencia en la hora y hasta 0.5° en la elevación máxima.</li></ul>
   <p>La diferencia con la NASA crece con los días y otros satélites pueden desviarse más. No se comparó con la aplicación Spot the Station: ${a('su página', 'https://www.nasa.gov/spot-the-station/')} ya no publica tablas de pasos.</p></section>
  <section><h2>Limitaciones</h2><ul><li>Una maniobra posterior a la época de los elementos invalida la predicción. Ocurre a menudo con las estaciones y Starlink.</li><li>No hay datos fotométricos: el brillo es desconocido y nunca se estima.</li><li>No se consideran montañas, edificios ni nubes en la clasificación.</li><li>Las fronteras del mapa son de Natural Earth y no expresan una posición oficial.</li><li>No uses esta aplicación para seguridad, navegación ni operaciones.</li></ul></section>
  <section><h2>Preferencias y privacidad</h2><p>Sin cuentas, cookies ni analítica. Tu ubicación, favoritos y ajustes se guardan solo en este dispositivo. Si conectas el pronóstico, se envían a Open-Meteo tus coordenadas redondeadas a 0.1°.</p>
   <label class="marca"><input type="checkbox" id="pQ">Reducir movimiento</label><label class="marca"><input type="checkbox" id="pM">Conectar el pronóstico de Open-Meteo</label><div><button id="pB">Borrar mis datos de este dispositivo</button></div></section>
  <section><h2>Licencias</h2><ul><li>Mapa: ${a('Natural Earth', 'https://www.naturalearthdata.com/')}, dominio público.</li><li>Cabeceras departamentales: ${a('GeoNames', 'https://www.geonames.org/')}, ${a('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')}.</li><li>Pronóstico opcional: ${a('Open-Meteo', 'https://open-meteo.com/')}, CC BY 4.0, uso no comercial.</li><li>${a('Three.js', 'https://threejs.org/')} (MIT), ${a('tz-lookup', 'https://github.com/photostructure/tz-lookup')} (CC0) y tipografía ${a('Jost', 'https://fonts.google.com/specimen/Jost')} (OFL 1.1).</li><li>Ilustración de CosmoPanda: MeteoPanda.</li></ul><p><a href="LICENSES.txt">Textos completos de las licencias</a></p></section>
  <section><h2>Créditos</h2><p><b>PandaOrbital, MeteoPanda</b><br>Desarrollado por Joel Ixcamparij.<br>Guatemala, 2026.</p><p>Proyecto independiente de divulgación científica y astronómica. No está afiliado a CelesTrak, NASA ni a ninguna otra fuente citada.</p></section>`);
  const s = () => { $('#pQ').checked = quieto(); $('#pM').checked = E.meteo; }; s(); alCambiar(s);
  $('#pQ').onchange = (e) => cambia({ quieto: e.target.checked }); $('#pM').onchange = (e) => cambia({ meteo: e.target.checked });
  $('#pB').onclick = () => { if (confirm('Se borrarán tu ubicación, favoritos, ajustes y elementos importados de este dispositivo.')) { borraTodo(); avisa('Datos borrados.'); location.reload(); } };
}
