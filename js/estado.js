// Preferencias. Se guardan únicamente en este dispositivo (localStorage).
import { crearObservador } from './nucleo/orbita.js';
const K = 'pandaorbital.v1';
export const LUGAR0 = { nombre: 'Ciudad de Guatemala', lat: 14.64072, lon: -90.51327, alt: 1508, tz: 'America/Guatemala' };
const inicial = { lugar: LUGAR0, lugares: [], favoritos: [25544], elMin: 10, solMax: -6, dias: 1, objetivo: 'principales', desde: '', hasta: '', soloVisibles: true, meteo: false, avisoMin: 10, quieto: null, importados: [], categoria: 'visual', tresD: false };
let g = {}; try { g = JSON.parse(localStorage.getItem(K)) ?? {}; } catch { /* almacenamiento no disponible */ }
export const E = { ...inicial, ...g };
const oyentes = new Set();
export const alCambiar = (f) => oyentes.add(f);
export function cambia(c) {
  Object.assign(E, c);
  try { localStorage.setItem(K, JSON.stringify(E)); } catch { /* sigue en memoria */ }
  for (const f of oyentes) f(c);
}
export function borraTodo() { try { localStorage.removeItem(K); } catch { /* nada */ } }
let o, clave; export const observador = () => { const l = E.lugar, k = `${l.lat},${l.lon},${l.alt}`; if (k !== clave) { o = crearObservador(l.lat, l.lon, l.alt); clave = k; } return o; };
export const quieto = () => E.quieto ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reloj del mapa: tiempo real o simulado. */
export const reloj = { base: Date.now(), real: performance.now(), vel: 1, vivo: true };
export const ahora = () => (reloj.vivo ? Date.now() : reloj.base + (performance.now() - reloj.real) * reloj.vel);
export function ponReloj(t, vel = reloj.vel) { reloj.base = t; reloj.real = performance.now(); reloj.vel = vel; reloj.vivo = false; }
export function enVivo() { reloj.vivo = true; reloj.vel = 1; }
