// Vista 3D opcional (Three.js). Marco fijo a la Tierra: X = lon 0°, Y = polo norte, Z = lon 90° O. Radio terrestre = 1.
import * as H from '../vendor/three.js';
import { solFijo, aFijo, gmst, circulo, radioHuella, RAD } from '../nucleo/orbita.js';
import { E, quieto } from '../estado.js';
const R = 6371.0088, v3 = (lat, lon, alt = 0) => { const r = 1 + alt / R, f = lat * RAD, l = lon * RAD; return [r * Math.cos(f) * Math.cos(l), r * Math.sin(f), -r * Math.cos(f) * Math.sin(l)]; };
const deFijo = (f) => [f[0] / R, f[2] / R, -f[1] / R];

export async function crearGlobo(nodo, { pintaBase, lista, elige }) {
  const g = new H.WebGLRenderer({ antialias: true, alpha: false }); g.setClearColor(0x050816); nodo.append(g.domElement); nodo.style.cssText = 'position:absolute;inset:0'; const cv = g.domElement; cv.style.cursor = 'grab'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Globo terrestre con los satélites. Arrastra para girar.');
  const esc = new H.Scene(), cam = new H.PerspectiveCamera(40, 1, 0.01, 200), w = Math.min(4096, g.capabilities.maxTextureSize), c = document.createElement('canvas'); c.width = w; c.height = w / 2;
  pintaBase(c.getContext('2d'), w, w / 2, w / 360, 0, 0, [-360, 0, 360], 1, w / 2048 * 1.2); const tx = new H.CanvasTexture(c); tx.colorSpace = H.SRGBColorSpace; tx.anisotropy = Math.min(8, g.capabilities.getMaxAnisotropy());
  const mat = new H.ShaderMaterial({ uniforms: { m: { value: tx }, s: { value: new H.Vector3(1, 0, 0) } }, vertexShader: 'varying vec2 u;varying vec3 n;void main(){u=uv;n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D m;uniform vec3 s;varying vec2 u;varying vec3 n;void main(){float a=dot(normalize(n),s);vec3 c=texture2D(m,u).rgb;float d=smoothstep(-.31,.02,a);gl_FragColor=vec4(mix(c*.22+vec3(.004,.006,.02),c*1.25,d),1.);\n#include <colorspace_fragment>\n}' });
  esc.add(new H.Mesh(new H.SphereGeometry(1, 96, 64), mat));
  const lin = (col, op = 1) => { const l = new H.Line(new H.BufferGeometry(), new H.LineBasicMaterial({ color: col, transparent: op < 1, opacity: op })); l.frustumCulled = false; esc.add(l); return l; }, orb = lin(0xdab579), hue = lin(0xfff4de, 0.7), nad = lin(0xffffff, 0.5);
  const pon = (l, p) => { l.geometry.setAttribute('position', new H.Float32BufferAttribute(p.flat(), 3)); l.geometry.attributes.position.needsUpdate = true; };
  const disco = (() => { const k = document.createElement('canvas'); k.width = k.height = 32; const x = k.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, 7); x.fill(); return new H.CanvasTexture(k); })();
  const nube = (tam) => { const m = new H.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { p: { value: tam }, d: { value: disco } }, vertexShader: 'attribute vec3 color;varying vec3 c;uniform float p;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=p;}', fragmentShader: 'uniform sampler2D d;varying vec3 c;void main(){float a=texture2D(d,gl_PointCoord).a;if(a<.3)discard;gl_FragColor=vec4(c,a);}' }), q = new H.Points(new H.BufferGeometry(), m); q.frustumCulled = false; esc.add(q); return q; };
  const puntos = nube(6), uno = nube(15), yo = nube(12); let ref = null, lat = 15, lon = -90, dist = 4.2;
  const color = (q, a) => q.geometry.setAttribute('color', new H.Float32BufferAttribute(a, 3)), LUZ = [1, 0.81, 0.42], SOM = [0.56, 0.64, 0.93];
  const api = { activo: false,
    mide() { const r = nodo.parentElement.getBoundingClientRect(); if (!r.width) return; const p = Math.min(2, devicePixelRatio || 1); g.setPixelRatio(p); g.setSize(r.width, r.height); cam.aspect = r.width / r.height; cam.fov = cam.aspect < 1 ? 55 : 40; cam.updateProjectionMatrix(); puntos.material.uniforms.p.value = 6 * p; uno.material.uniforms.p.value = 15 * p; yo.material.uniforms.p.value = 11 * p; },
    lugar() { pon(yo, [v3(E.lugar.lat, E.lugar.lon, 25)]); color(yo, [0.5, 0.88, 0.77]); }, mira(a, o) { lat = Math.max(-85, Math.min(85, a)); lon = o; }, acerca(f) { dist = Math.max(1.25, Math.min(24, 1 + (dist - 1) / f)); },
    dibuja({ t, s, d, traza, pos, sigue }) {
      const q = solFijo(t), k = Math.hypot(...q); mat.uniforms.s.value.set(q[0] / k, q[2] / k, -q[1] / k); if (sigue && d) api.mira(d.lat, d.lon);
      if (pos && pos !== ref) { ref = pos; const n = pos.length / 4, p = new Float32Array(n * 3), co = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = Number.isNaN(pos[i * 4]) ? [0, 0, 0] : v3(pos[i * 4 + 1], pos[i * 4], pos[i * 4 + 2]); p.set(x, i * 3); co.set(pos[i * 4 + 3] >= 1 ? SOM : LUZ, i * 3); } puntos.geometry.dispose(); puntos.geometry = new H.BufferGeometry(); puntos.geometry.setAttribute('position', new H.BufferAttribute(p, 3)); puntos.geometry.setAttribute('color', new H.BufferAttribute(co, 3)); puntos.material.uniforms.p.value = (n > 400 ? 3 : 6) * Math.min(2, devicePixelRatio || 1); }
      // La órbita se dibuja en el marco inercial y se gira con la hora sidérea del instante mostrado.
      const gm = gmst(t); if (traza) pon(orb, traza.orb.map((e) => deFijo(aFijo(e, gm)))); orb.visible = !!traza; hue.visible = nad.visible = uno.visible = !!d;
      if (d) { const x = deFijo(d.fijo); pon(uno, [x]); color(uno, d.sombra >= 1 ? SOM : LUZ); pon(hue, circulo(d.lat, d.lon, radioHuella(d.alt)).map(([o, a]) => v3(a, o, 12))); pon(nad, [x, v3(d.lat, d.lon)]); }
      cam.position.set(...v3(lat, lon).map((x) => x * dist)); cam.lookAt(0, 0, 0); g.render(esc, cam);
    } };
  const pt = new Map(); let mov = 0, sep = 0; cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.offsetX, e.offsetY]); mov = 0; sep = 0; });
  cv.addEventListener('pointermove', (e) => { const a = pt.get(e.pointerId); if (!a) return; const dx = e.offsetX - a[0], dy = e.offsetY - a[1]; pt.set(e.pointerId, [e.offsetX, e.offsetY]); mov += Math.abs(dx) + Math.abs(dy); if (pt.size === 2) { const [u, v] = [...pt.values()], q = Math.hypot(u[0] - v[0], u[1] - v[1]); if (sep) api.acerca(q / sep); sep = q; } else { const f = Math.min(0.35, 0.09 * (dist - 0.8)); lon = ((lon - dx * f + 540) % 360) - 180; lat = Math.max(-85, Math.min(85, lat + dy * f)); } });
  const fin = (e) => { if (pt.delete(e.pointerId) && mov < 6 && e.type === 'pointerup') toca(e.offsetX, e.offsetY); sep = 0; }; cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin); cv.addEventListener('wheel', (e) => { e.preventDefault(); api.acerca(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  function toca(x, y) { if (!ref) return; const r = cv.getBoundingClientRect(), l = lista(), v = new H.Vector3(); let m = 324, q = -1; for (let i = 0; i < l.length; i++) { if (Number.isNaN(ref[i * 4])) continue; v.set(...v3(ref[i * 4 + 1], ref[i * 4], ref[i * 4 + 2])); if (oculto(v)) continue; v.project(cam); const a = (v.x + 1) / 2 * r.width - x, b = (1 - v.y) / 2 * r.height - y, z = a * a + b * b; if (z < m) { m = z; q = i; } } if (q >= 0) elige(l[q].id); }
  function oculto(v) { const c0 = cam.position, d = v.clone().sub(c0), L = d.length(); d.normalize(); const b = c0.dot(d), disc = b * b - (c0.lengthSq() - 1); return disc > 0 && -b - Math.sqrt(disc) < L - 1e-3; }
  api.lugar(); api.mide(); void quieto; return api;
}
