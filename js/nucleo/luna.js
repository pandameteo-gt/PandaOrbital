// Fase e iluminación lunar. Serie abreviada de J. Meeus, «Astronomical Algorithms» (2.ª ed.), caps. 47 y 48.
import { RAD, GRA, aJD, sol, mirar, aFijo, gmst } from './orbita.js';

export function luna(ms) {
  const T = (aJD(ms) + 69 / 86400 - 2451545) / 36525, s = (x) => Math.sin(x * RAD), c = (x) => Math.cos(x * RAD);
  const L = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T,
    m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const lon = L + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + 0.658314 * s(2 * D) + 0.213618 * s(2 * m) - 0.185116 * s(M) - 0.114332 * s(2 * F)
    + 0.058793 * s(2 * D - 2 * m) + 0.057066 * s(2 * D - M - m) + 0.053322 * s(2 * D + m) + 0.045758 * s(2 * D - M) - 0.040923 * s(M - m) - 0.03472 * s(D) - 0.030383 * s(M + m);
  const lat = 5.128122 * s(F) + 0.280602 * s(m + F) + 0.277693 * s(m - F) + 0.173237 * s(2 * D - F) + 0.055413 * s(2 * D - m + F) + 0.046271 * s(2 * D - m - F) + 0.032573 * s(2 * D + F);
  const d = 385000.56 - 20905.355 * c(m) - 3699.111 * c(2 * D - m) - 2955.968 * c(2 * D) - 569.925 * c(2 * m) + 48.888 * c(M);
  const e = 23.439291 - 0.0130042 * T, x = c(lat) * c(lon), y = c(lat) * s(lon), z = s(lat);
  return [d * x, d * (y * c(e) - z * s(e)), d * (y * s(e) + z * c(e))];
}

export function faseLunar(ms, obs) {
  const l = luna(ms), s = sol(ms), dl = Math.hypot(...l), ds = Math.hypot(...s);
  const psi = Math.acos((l[0] * s[0] + l[1] * s[1] + l[2] * s[2]) / dl / ds), i = Math.atan2(ds * Math.sin(psi), dl - ds * Math.cos(psi));
  const e = 23.4393 * RAD, ecl = (v) => Math.atan2(v[1] * Math.cos(e) + v[2] * Math.sin(e), v[0]);
  const edad = ((ecl(l) - ecl(s)) * GRA + 720) % 360;
  const n = ['Luna nueva', 'Creciente', 'Cuarto creciente', 'Gibosa creciente', 'Luna llena', 'Gibosa menguante', 'Cuarto menguante', 'Menguante'];
  const lim = [6, 84, 96, 174, 186, 264, 276, 354], k = lim.findIndex((q) => edad < q);
  return { iluminacion: (1 + Math.cos(i)) / 2, elongacion: edad, nombre: n[k < 0 ? 0 : k], ...(obs ? { el: mirar(obs, aFijo(l, gmst(ms))).el } : {}) };
}
