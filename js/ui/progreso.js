// Mi progreso: comparación con uno mismo, tramos por tipo y códigos.

import { h, fmt, toast, copiar, marcasTramo } from './dom.js';
import * as App from '../app.js';
import { TIPOS } from '../items/index.js';
import { TRAMOS, mejorSemana, porcentajeAcierto } from '../core/gamification.js';
import { claveSemana, sumarDias, lunesDeSemana, fechaCorta } from '../core/dates.js';
import { decodificarProgreso } from '../core/codec.js';

function barrasSemanas(semanas, hoy, umbral) {
  const actual = claveSemana(hoy);
  const claves = [];
  for (let i = 7; i >= 0; i--) claves.push(claveSemana(sumarDias(lunesDeSemana(actual), -7 * i)));
  const max = Math.max(umbral + 1, ...claves.map((k) => semanas[k] || 0));
  const mejor = mejorSemana(semanas);
  return h('div', { class: 'barras', role: 'img', 'aria-label': `Sesiones por semana en las últimas 8 semanas: ${claves.map((k) => semanas[k] || 0).join(', ')}. Umbral de racha: ${umbral}.` },
    h('div', { class: 'umbral', style: `bottom:calc(${((umbral / max) * 0.72 * 132).toFixed(1)}px + 0.9rem + 4px)` }, h('span', {}, `racha: ${umbral}`)),
    claves.map((k) => {
      const n = semanas[k] || 0;
      return h('div', { class: 'col' },
        h('span', { class: 'v' }, String(n)),
        h('div', { class: `barra${n === 0 ? ' cero' : n === mejor ? ' mejor' : ''}`, style: `height:${(n / max) * 72}%` }),
        h('span', { class: 'e' }, k === actual ? 'esta' : lunesDeSemana(k).slice(5).split('-').reverse().map(Number).join('/')));
    }));
}

export function vistaProgreso(nav, redibujar) {
  const e = App.estado;
  const prog = e.prog;
  const r = App.racha();
  const pct = porcentajeAcierto(prog);
  const umbral = r.umbral;

  const tipos = Object.keys(TIPOS).filter((t) => App.tipoAbierto(t));
  const tabla = h('div', { class: 'tabla-envoltura' }, h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, 'Ejercicios'), h('th', {}, 'Tramo'), h('th', { class: 'num' }, 'Nivel dominado'))),
    h('tbody', {}, tipos.map((t) => h('tr', {},
      h('td', {}, TIPOS[t].nombre),
      h('td', {}, marcasTramo(prog.tramo[t] || 0), ' ', TRAMOS[prog.tramo[t] || 0]),
      h('td', { class: 'num' }, String(prog.dominado[t] || 0)))))));

  // Código de resumen para el profesor
  const codigoRes = App.codigoResumen();
  const resumen = h('section', { class: 'tarjeta' },
    h('h2', {}, 'Código para tu profe'),
    h('p', {}, 'Cópialo y pégalo en la tarea de la plataforma del centro. Lleva tu grupo, tu número de lista y tu progreso; no lleva tu nombre ni tus reflexiones.'),
    h('p', { class: 'codigo', id: 'codigo-resumen' }, codigoRes),
    h('div', { class: 'botonera' }, h('button', { class: 'btn', type: 'button', on: { click: async () => toast(await copiar(codigoRes) ? 'Código copiado.' : 'No se ha podido copiar: selecciónalo y cópialo a mano.') } }, 'Copiar código')));

  // Código de progreso (copia de seguridad)
  const salida = h('p', { class: 'codigo largo', hidden: true });
  const area = h('textarea', { id: 'cargar-prog', placeholder: 'TP1.…', spellcheck: 'false' });
  const progreso = h('section', { class: 'tarjeta' },
    h('h2', {}, 'Llevar tu progreso a otro dispositivo'),
    h('p', {}, 'Si usas otro Chromebook u otro móvil, copia tu código de progreso (guárdalo en tu cuaderno digital o en la plataforma) y cárgalo allí.'),
    salida,
    h('div', { class: 'botonera' }, h('button', { class: 'btn sec', type: 'button', on: { click: async () => {
      const c = await App.codigoProgreso();
      salida.textContent = c;
      salida.hidden = false;
      toast(await copiar(c) ? 'Código de progreso copiado.' : 'Selecciona el código y cópialo a mano.');
    } } }, 'Copiar código de progreso')),
    h('details', { style: 'margin-top:12px' }, h('summary', {}, 'Cargar un código de progreso'),
      h('p', { style: 'margin-top:8px' }, 'Sustituye el progreso de este dispositivo por el del código.'),
      h('label', { for: 'cargar-prog' }, 'Código de progreso'), area,
      h('div', { class: 'botonera' }, h('button', { class: 'btn peligro', type: 'button', on: { click: async () => {
        const res = await decodificarProgreso(area.value);
        if (!res.ok) { toast(res.error); return; }
        const n = res.estado;
        const ok = window.confirm(`Vas a sustituir el progreso de este dispositivo (3.º ${e.perfil.grupo}, n.º ${e.perfil.lista}, ${fmt(prog.metros)} m) por el del código (3.º ${n.perfil.grupo}, n.º ${n.perfil.lista}, ${fmt(n.prog.metros)} m). ¿Seguir?`);
        if (!ok) return;
        App.sustituirEstado(n);
        toast('Progreso cargado.');
        redibujar();
      } } }, 'Cargar y sustituir'))));

  const refugios = prog.refugios.filter((x) => !x.omitido);
  const caras = ['😟', '🙁', '😐', '🙂', '😄'];
  return h('div', {},
    h('header', { class: 'cabecera' }, h('div', {}, h('h1', {}, 'Mi progreso'), h('p', { class: 'sub' }, 'Te comparas solo contigo.'))),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, `${fmt(prog.metros)} m`), h('span', {}, 'de desnivel')),
      h('div', { class: 'stat' }, h('b', {}, String(prog.sesionesTotales)), h('span', {}, 'sesiones')),
      h('div', { class: 'stat' }, h('b', {}, `${r.actual}`), h('span', {}, `racha (mejor: ${r.mejor})`)),
      h('div', { class: 'stat' }, h('b', {}, pct == null ? '—' : `${pct} %`), h('span', {}, 'acierto reciente')),
    ),
    h('section', { class: 'tarjeta' },
      h('h2', {}, 'Tus semanas'),
      h('p', { class: 'suave' }, `Una semana cuenta para la racha con ${umbral} sesiones. En amarillo, tu mejor semana (${mejorSemana(prog.semanas)}).`),
      barrasSemanas(prog.semanas, App.hoy(), umbral)),
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Tramos'), tabla),
    resumen,
    progreso,
    refugios.length ? h('section', { class: 'tarjeta' }, h('h2', {}, 'Tus reflexiones'),
      h('p', { class: 'suave' }, 'Solo están en este dispositivo.'),
      h('ul', { class: 'lista-logros' }, refugios.slice().reverse().map((x) => h('li', {},
        h('span', { 'aria-hidden': 'true', style: 'font-size:1.4rem' }, x.sensacion ? caras[x.sensacion - 1] : '·'),
        h('span', {}, h('b', {}, fechaCorta(x.fecha)), x.error ? `: ${x.error}` : '', x.notas ? ` (${x.notas})` : ''))))) : null,
  );
}
