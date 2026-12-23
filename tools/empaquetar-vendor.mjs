// Empaqueta las bibliotecas de terceros en módulos ES locales (js/vendor).
// Así la página no depende de ningún CDN. Uso: npm install && npm run vendor
import { build } from 'esbuild';
import { writeFileSync, readFileSync } from 'node:fs';
import { feature, mesh } from 'topojson-client';

const banner = (n) => ({ js: `/* ${n}. Licencia completa en LICENSES.txt */` });
const paquete = (contents, outfile, nombre) => build({
  stdin: { contents, resolveDir: process.cwd() }, bundle: true, format: 'esm', minify: true,
  target: 'es2021', outfile, banner: banner(nombre), legalComments: 'none',
});

await Promise.all([
  // Se importan los módulos JavaScript puros; la variante WASM del paquete no se usa.
  paquete(`export { json2satrec, twoline2satrec, alpha5ToNumber } from './node_modules/satellite.js/dist/io.js';
    export { sgp4, gstime } from './node_modules/satellite.js/dist/propagation.js';
    export { sunPos } from './node_modules/satellite.js/dist/sun.js';
    export { shadowFraction } from './node_modules/satellite.js/dist/shadow.js';`,
    'js/vendor/satellite.js', 'satellite.js 7.2.0, MIT'),
  paquete(`export { default } from '@photostructure/tz-lookup'`, 'js/vendor/tz-lookup.js', '@photostructure/tz-lookup 11.8.0, CC0-1.0'),
  paquete(`export { WebGLRenderer, Scene, PerspectiveCamera, Mesh, SphereGeometry, ShaderMaterial, MeshBasicMaterial,
    CanvasTexture, SRGBColorSpace, BufferGeometry, BufferAttribute, Float32BufferAttribute, Points, Line, LineBasicMaterial,
    LineLoop, Vector3, Color, Raycaster, Vector2, Group, AdditiveBlending, BackSide, DynamicDrawUsage } from 'three'`,
    'js/vendor/three.js', 'three.js 0.188.0, MIT'),
]);

// Natural Earth 1:50m (dominio público) vía world-atlas: solo líneas de costa y fronteras, a 2 decimales.
const topo = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const r = (c) => c.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
const tierra = feature(topo, topo.objects.land);
const poligonos = [];
for (const f of tierra.features ?? [tierra]) {
  const g = f.geometry;
  for (const p of g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]) poligonos.push(p.map(r));
}
const fronteras = mesh(topo, topo.objects.countries, (a, b) => a !== b).coordinates.map(r);
const gt = feature(topo, topo.objects.countries).features.find((f) => f.id === '320');
const guatemala = (gt.geometry.type === 'MultiPolygon' ? gt.geometry.coordinates : [gt.geometry.coordinates]).map((p) => p.map(r));
writeFileSync('data/geo/mundo.json', JSON.stringify({ fuente: 'Natural Earth 1:50m, dominio público', poligonos, fronteras, guatemala }));
