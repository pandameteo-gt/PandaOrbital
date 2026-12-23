// «¿Hacia dónde miro?»: carta del cielo de un paso. Proyección acimutal equidistante, vista hacia arriba (norte arriba, este a la izquierda).
import { html, pinta, $, rumbo, rumboLargo, num } from '../util.js';
import { hora, duracion } from '../tiempo.js';
import { muestra, trayectoria } from '../nucleo/pasos.js';
import { luna } from '../nucleo/luna.js';
import { mirar, aFijo, gmst } from '../nucleo/orbita.js';
import { E, observador, quieto } from '../estado.js';

const R = 200;
const xy = (az, el) => { const r = R * (90 - el) / 90, a = az * Math.PI / 180; return [-r * Math.sin(a), -r * Math.cos(a)]; };
const tipo = (m, p) => (m.luz === 'umbra' ? 'u' : m.luz === 'penumbra' ? 'p' : m.el >= p.elMin && m.sol <= p.solMax ? 'v' : 'l');
const EST = { v: 'stroke="#FFCF6B" stroke-width="5"', l: 'stroke="#FFF4DE" stroke-width="2"', p: 'stroke="#ff9f6b" stroke-width="5"', u: 'stroke="#8295d8" stroke-width="3" stroke-dasharray="7 6"' };

export function montarCarta(nodo, paso, sat) {
  const o = observador(), tz = E.lugar.tz, a = paso.desde, b = paso.hasta;
  const tr = trayectoria(sat, o, a, b).filter((m) => m.el >= -0.5);
  // Tramos: el punto final de uno es el inicial del siguiente.
  const ext = [...tr]; for (const v of paso.ventanas) for (const t of [v.ini, v.fin]) ext.push(muestra(sat, o, t + (t === v.ini ? 60 : -60)));
  ext.sort((x, y) => x.t - y.t); const seg = []; for (const m of ext) { const k = tipo(m, paso), s = seg.at(-1), q = xy(m.az, Math.max(0, m.el)); if (!s || s.k !== k) { if (s) s.p.push(q); seg.push({ k, p: [q] }); } else s.p.push(q); }
  const flechas = [0.22, 0.5, 0.78].map((f) => { const t = a + (b - a) * f, p = muestra(sat, o, t), q = muestra(sat, o, t + Math.min(2000, (b - a) / 200)); const [x, y] = xy(p.az, p.el), [u, v] = xy(q.az, q.el); return { x, y, g: Math.atan2(v - y, u - x) * 180 / Math.PI }; });
  const L = mirar(o, aFijo(luna(paso.max.t), gmst(paso.max.t))), hitos = [['A', paso.sale], ['M', paso.max], ['D', paso.pone]].filter((h) => h[1]);
  pinta(nodo, html`<svg viewBox="-236 -236 472 472" role="img" aria-label="Carta del cielo. ${paso.sale ? `Aparece por el ${rumboLargo(paso.sale.az)}, ` : ''}máximo de ${num(paso.max.el)} grados hacia el ${rumboLargo(paso.max.az)}${paso.pone ? ` y desaparece por el ${rumboLargo(paso.pone.az)}` : ''}.">
   <g id="giro"><circle r="${R}" fill="#0a1030" stroke="#FFF4DE" stroke-width="1.500"/>
   ${[30, 60].map((e) => html`<circle r="${R * (90 - e) / 90}" fill="none" stroke="#33427a"/><text x="4" y="${-R * (90 - e) / 90 - 4}" fill="#b9bdd6" font-size="12">${e}°</text>`)}
   ${paso.elMin > 0 && html`<circle r="${R * (90 - paso.elMin) / 90}" fill="none" stroke="#DAB579" stroke-width=".8" stroke-dasharray="2 5"/>`}
   <path d="M0 ${-R}V${R}M${-R} 0H${R}" stroke="#33427a"/><path d="M-5 0H5M0-5V5" stroke="#FFF4DE"/><text x="8" y="16" fill="#b9bdd6" font-size="12">Cenit</text>
   ${[['N', 0], ['E', 90], ['S', 180], ['O', 270]].map(([n, z]) => { const [x, y] = xy(z, -9); return html`<text x="${x}" y="${y + 7}" text-anchor="middle" fill="${n === 'N' ? '#DAB579' : '#FFF4DE'}" font-size="20" font-weight="600">${n}</text>`; })}
   ${L.el > 0 && (() => { const [x, y] = xy(L.az, L.el); return html`<circle cx="${x}" cy="${y}" r="6" fill="#e9e6da"/><text x="${x + 10}" y="${y + 4}" fill="#b9bdd6" font-size="12">Luna</text>`; })()}
   ${seg.map((s) => html`<path d="M${s.p.map((q) => q.map((n) => n.toFixed(1)).join(' ')).join('L')}" fill="none" stroke-linecap="${s.k === 'u' ? 'butt' : 'round'}" stroke-linejoin="round" ${seguro(EST[s.k])}/>`)}
   ${flechas.map((f) => html`<path d="M7 0L-5-6V6Z" fill="#FFF4DE" stroke="#0a1030" transform="translate(${f.x} ${f.y}) rotate(${f.g})"/>`)}
   ${hitos.map(([n, h]) => { const [x, y] = xy(h.az, Math.max(0, h.el)); return html`<g transform="translate(${x} ${y})"><circle r="11" fill="#0B132B" stroke="#FFF4DE" stroke-width="1.500"/><text y="5" text-anchor="middle" fill="#FFF4DE" font-size="14" font-weight="600">${n}</text></g>`; })}
   <g id="mira" hidden><circle r="16" fill="none" stroke="#7fe0c4" stroke-width="2.500"/><path d="M-24 0H-9M9 0H24M0-24V-9M0 9V24" stroke="#7fe0c4" stroke-width="2.500"/></g>
   <g id="movil"><circle r="9" fill="#fff" fill-opacity=".25"/><circle r="5" fill="#fff"/></g></g></svg>
   <div class="rep"><button id="toca" class="oro">Reproducir</button><input id="cursor" type="range" min="0" max="1000" value="0" aria-label="Instante del paso"></div>
   <p id="lectura" aria-live="off"></p>
   <div class="leyenda"><span><i></i>Potencialmente visible</span><span class="l"><i></i>Iluminado, sin condiciones</span><span class="p"><i></i>Penumbra</span><span class="u"><i></i>En sombra</span></div>
   <p class="nota">A: aparece. M: máximo. D: desaparece. La carta se mira hacia arriba, como si la sostuvieras sobre tu cabeza: por eso el este queda a la izquierda. El brillo es desconocido: no hay fotometría fiable en estos datos.</p>
   <div class="fila"><button id="brujula" aria-pressed="false">Orientar con el teléfono</button></div><p id="guia" class="nota" role="status"></p>`);
  let t = Date.now() > a && Date.now() < b ? Date.now() : paso.max.t, anima = 0, ult = 0, vivo = true;
  const DUR = 18e3;
  function pon(q) {
    t = Math.min(b, Math.max(a, q)); const m = muestra(sat, o, t); if (!m) return;
    const [x, y] = xy(m.az, Math.max(0, m.el)); $('#movil', nodo).setAttribute('transform', `translate(${x} ${y})`); $('#cursor', nodo).value = Math.round((t - a) / (b - a) * 1000); $('#cursor', nodo).setAttribute('aria-valuetext', hora(t, tz));
    const k = tipo(m, paso), luz = { v: 'potencialmente visible', p: 'en penumbra', u: 'en la sombra de la Tierra', l: m.sol > paso.solMax ? 'iluminado, pero el cielo está claro' : 'iluminado, bajo la elevación mínima' }[k];
    pinta($('#lectura', nodo), html`<b class="num">${hora(t, tz)}</b> · mira al <b>${rumboLargo(m.az)}</b> (${num(m.az)}°), a <b>${num(m.el)}°</b> de altura · ${num(m.dist)} km · ${luz}`); guiar();
  }
  function cuadro(n) { if (!vivo || !nodo.isConnected || !anima) return; const q = t + (n - ult) * (b - a) / DUR; ult = n; pon(q); if (q >= b) return para(); anima = requestAnimationFrame(cuadro); }
  function para() { cancelAnimationFrame(anima); anima = 0; $('#toca', nodo).textContent = 'Reproducir'; }
  $('#toca', nodo).onclick = () => { if (anima) return para(); if (t >= b - 500) t = a; if (t === paso.max.t) t = a; $('#toca', nodo).textContent = 'Pausar'; ult = performance.now(); anima = requestAnimationFrame(cuadro); };
  $('#cursor', nodo).oninput = (e) => { para(); pon(a + (b - a) * e.target.value / 1000); };

  // Orientación con los sensores del teléfono.
  let mira = null, activo = false; const br = $('#brujula', nodo), guia = $('#guia', nodo);
  function guiar() {
    if (!activo || !mira) return; const m = muestra(sat, o, t), d = ((m.az - mira.az + 540) % 360) - 180, h = m.el - mira.el;
    const [x, y] = xy(mira.az, Math.max(-5, mira.el)), g = $('#mira', nodo); g.removeAttribute('hidden'); g.setAttribute('transform', `translate(${x} ${y})`);
    guia.textContent = Math.abs(d) < 6 && Math.abs(h) < 6 ? 'Ahí es: el teléfono apunta a esa parte del cielo.' : `${Math.abs(d) < 6 ? 'Dirección correcta' : `Gira ${num(Math.abs(d))}° a la ${d > 0 ? 'derecha' : 'izquierda'}`}; ${Math.abs(h) < 6 ? 'altura correcta' : `${h > 0 ? 'sube' : 'baja'} ${num(Math.abs(h))}°`}. La brújula puede fallar 10° o más cerca de metales, imanes o vehículos: compruébala con un punto conocido y calíbrala moviendo el teléfono en forma de 8.`;
  }
  let ab = false; const sensor = (e) => {
    if (e.type === 'deviceorientationabsolute') ab = true; else if (ab) return;
    const ios = typeof e.webkitCompassHeading === 'number'; if (e.beta === null || (!ios && !e.absolute)) return;
    mira = apuntado(ios ? 360 - e.webkitCompassHeading : e.alpha, e.beta, e.gamma); guiar();
  };
  const EV = ['deviceorientationabsolute', 'deviceorientation'];
  function apaga(msj = '') { activo = false; EV.forEach((x) => removeEventListener(x, sensor)); br.setAttribute('aria-pressed', 'false'); $('#mira', nodo)?.setAttribute('hidden', ''); guia.textContent = msj; }
  br.onclick = async () => {
    if (activo) return apaga();
    if (!('DeviceOrientationEvent' in window)) { guia.textContent = 'Este navegador no ofrece sensores de orientación.'; return; }
    try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') { guia.textContent = 'No se concedió permiso para usar los sensores.'; return; } } catch { guia.textContent = 'No se pudo pedir permiso para usar los sensores.'; return; }
    activo = true; mira = null; br.setAttribute('aria-pressed', 'true'); guia.textContent = 'Apunta la cámara trasera hacia el cielo.'; EV.forEach((x) => addEventListener(x, sensor));
    setTimeout(() => { if (activo && !mira) apaga('No hay una brújula utilizable en este dispositivo. Usa la carta y los puntos cardinales.'); }, 3000);
  };
  pon(t); if (quieto()) $('#toca', nodo).textContent = 'Reproducir';
  return () => { vivo = false; para(); EV.forEach((x) => removeEventListener(x, sensor)); };
}
const seguro = (s) => { const x = html``; x.s = s; return x; };

/** Azimut y elevación hacia donde apunta la cámara trasera (eje −z), según la rotación Z-X'-Y'' de la norma W3C. */
export function apuntado(al, be, ga) {
  const r = Math.PI / 180, [ca, sa, cb, sb, cg, sg] = [Math.cos(al * r), Math.sin(al * r), Math.cos(be * r), Math.sin(be * r), Math.cos(ga * r), Math.sin(ga * r)];
  const x = -(ca * sg + sa * sb * cg), y = -(sa * sg - ca * sb * cg), z = -(cb * cg);
  return { az: (Math.atan2(x, y) / r + 360) % 360, el: Math.asin(Math.max(-1, Math.min(1, z))) / r };
}
