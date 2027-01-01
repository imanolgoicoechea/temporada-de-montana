// Resumen al terminar una sesión.

import { h, fmt } from './dom.js';
import * as App from '../app.js';
import { TIPOS } from '../items/index.js';

export function vistaFin(nav) {
  const r = App.estado.ultimoResumen;
  if (!r) { nav('#/mapa'); return h('div'); }
  const racha = App.racha();
  const umbral = racha.umbral;
  const logros = [];
  for (const e of r.eventos) {
    if (e.tipo === 'tramo') logros.push(`Nuevo tramo en ${TIPOS[e.ej].nombre.toLowerCase()}: ${e.tramo === 1 ? 'collado' : 'cumbre'}.`);
    if (e.tipo === 'variante') logros.push(`Variantes desbloqueadas en ${TIPOS[e.ej].nombre.toLowerCase()}.`);
    if (e.tipo === 'mejorSemana') logros.push(`Tu mejor semana hasta ahora: ${e.sesiones} sesiones (+200 m).`);
    if (e.tipo === 'rutaCompleta') logros.push('Has coronado la ruta completa.');
  }
  const semana = r.semana >= umbral
    ? `Esta semana llevas ${r.semana} ${r.semana === 1 ? 'sesión' : 'sesiones'}: la semana ya cuenta para tu racha (${racha.actual}).`
    : `Esta semana llevas ${r.semana} de ${umbral} sesiones para que cuente en tu racha.`;
  const pend = App.estado.prog.refugiosPendientes.length > 0;
  const volver = () => { App.descartarResumen(); nav(`#/ruta/${r.rutaId}`); };
  return h('div', { class: 'cima' },
    h('header', { class: 'cabecera' }, h('div', {}, h('h1', {}, 'Sesión completada'), h('p', { class: 'sub' }, 'Buen trabajo de constancia.'))),
    h('section', { class: 'tarjeta' },
      h('p', { class: 'grande sube' }, `+${fmt(r.metros)} m`),
      h('p', {}, `de desnivel en esta sesión. Has acertado ${r.aciertos} de ${r.total} a la primera.`),
      h('ul', { class: 'lista-logros' },
        logros.map((t) => h('li', {}, h('span', { class: 'marca' }), t)),
        h('li', {}, h('span', { class: 'marca pr' }), semana)),
    ),
    h('div', { class: 'botonera' },
      pend ? h('button', { class: 'btn', type: 'button', id: 'acc-principal', on: { click: () => { App.descartarResumen(); nav('#/refugio'); } } }, 'Ir al refugio') : null,
      h('button', { class: pend ? 'btn sec' : 'btn', type: 'button', id: pend ? null : 'acc-principal', on: { click: volver } }, 'Volver a la ruta'),
    ),
  );
}
