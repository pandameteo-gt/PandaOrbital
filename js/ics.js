// Calendarios iCalendar (RFC 5545). Las horas van en UTC para que cada calendario las muestre en su zona.
import { rumbo } from './util.js';
import { CLASES } from './nucleo/pasos.js';
const f = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const e = (s) => String(s).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const pliega = (l) => { const b = new TextEncoder(); let r = '', n = 0; for (const c of l) { const k = b.encode(c).length; if (n + k > 73) { r += '\r\n '; n = 1; } r += c; n += k; } return r; };
export function crearICS(pasos, lugar, min, ahora = Date.now()) {
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MeteoPanda//PandaOrbital 1.0//ES', 'CALSCALE:GREGORIAN'];
  for (const p of pasos) {
    const v = p.ventanas[0], a = v?.ini ?? p.desde, b = p.ventanas.at(-1)?.fin ?? p.hasta;
    l.push('BEGIN:VEVENT', `UID:${p.id}-${Math.round(p.max.t / 1000)}@pandaorbital`, `DTSTAMP:${f(ahora)}`, `DTSTART:${f(a)}`, `DTEND:${f(Math.max(b, a + 1000))}`,
      `SUMMARY:${e(`${p.nombre}: máximo ${p.max.el.toFixed(0)}° al ${rumbo(p.max.az)}`)}`, `LOCATION:${e(lugar.nombre)}`,
      `DESCRIPTION:${e(`${CLASES[p.clase]}.\n${p.sale ? `Aparece por el ${rumbo(p.sale.az)}. ` : ''}${p.pone ? `Desaparece por el ${rumbo(p.pone.az)}.` : ''}\nNORAD ${p.id}. Elementos orbitales: CelesTrak o importados, época ${new Date(p.epoca).toISOString()}.\nPredicción geométrica: no garantiza la visibilidad. Vuelva a calcular poco antes del paso.`)}`);
    if (min > 0) l.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(`${p.nombre} pasa en ${min} minutos`)}`, `TRIGGER:-PT${min}M`, 'END:VALARM');
    l.push('END:VEVENT');
  }
  l.push('END:VCALENDAR'); return l.map(pliega).join('\r\n') + '\r\n';
}
