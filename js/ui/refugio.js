// Refugio: tres preguntas de reflexión. Se guardan solo en este dispositivo y no se exportan.

import { h, toast } from './dom.js';
import * as App from '../app.js';
import { TIPOS } from '../items/index.js';

const SENSACIONES = [['😟', 'Agobio'], ['🙁', 'Me ha costado'], ['😐', 'Normal'], ['🙂', 'Bien'], ['😄', 'Muy bien']];

export function vistaRefugio(nav) {
  const pend = App.estado.prog.refugiosPendientes;
  if (!pend.length) {
    return h('div', {}, h('h1', {}, 'Refugio'), h('p', {}, 'Ahora no hay ningún refugio pendiente. Aparece uno cada vez que llegas a un collado o a una cumbre.'),
      h('a', { class: 'btn sec', href: '#/mapa' }, 'Volver al mapa'));
  }
  const motivo = pend.map((p) => (p.final ? 'has completado la ruta' : `has llegado ${p.tramo === 1 ? 'al collado' : 'a la cumbre'} en ${TIPOS[p.ej].nombre.toLowerCase()}`));
  const tipos = [...new Set(App.rutas().filter((r) => r.activa).flatMap((r) => App.tiposAbiertosRuta(r)))];
  const costado = h('textarea', { id: 'r-costado', placeholder: 'Opcional', style: 'min-height:80px' });
  const error = h('textarea', { id: 'r-error', placeholder: 'Por ejemplo: me olvido de la solución negativa', style: 'min-height:80px' });
  const notas = h('textarea', { id: 'r-notas', placeholder: 'Opcional', style: 'min-height:80px' });

  const form = h('form', { class: 'tarjeta', on: { submit: (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    App.guardarRefugio({
      costado: fd.getAll('costado'),
      costadoTexto: costado.value.trim(),
      error: error.value.trim(),
      sensacion: fd.get('sensacion') ? Number(fd.get('sensacion')) : null,
      notas: notas.value.trim(),
    });
    toast('Reflexión guardada en este dispositivo.');
    nav('#/mapa');
  } } },
  h('fieldset', { class: 'chips' }, h('legend', {}, '1. ¿Qué te ha costado más?'),
    tipos.map((t) => h('label', { class: 'chip' }, h('input', { type: 'checkbox', name: 'costado', value: t }), h('span', {}, TIPOS[t].corto))),
    h('label', { class: 'chip' }, h('input', { type: 'checkbox', name: 'costado', value: 'nada' }), h('span', {}, 'Nada en especial'))),
  h('label', { for: 'r-costado', class: 'solo-lector' }, '¿Qué te ha costado? Texto libre'),
  costado,
  h('label', { for: 'r-error', style: 'margin-top:16px' }, '2. ¿Qué error se te repite?'),
  error,
  h('fieldset', { class: 'emojis', style: 'margin-top:16px' }, h('legend', {}, '3. ¿Cómo te has sentido?'),
    SENSACIONES.map(([e, t], i) => h('label', {}, h('input', { type: 'radio', name: 'sensacion', value: i + 1 }), h('span', {}, h('b', { 'aria-hidden': 'true' }, e), t)))),
  h('label', { for: 'r-notas' }, '¿Algo más que quieras apuntar?'),
  notas,
  h('div', { class: 'botonera' }, h('button', { class: 'btn', type: 'submit' }, 'Guardar y seguir'),
    h('button', { class: 'btn sec', type: 'button', on: { click: () => { App.guardarRefugio({ omitido: true }); nav('#/mapa'); } } }, 'Ahora no')),
  );

  return h('div', {},
    h('header', { class: 'cabecera' }, h('div', {}, h('h1', {}, 'Refugio'), h('p', { class: 'sub' }, `Parada para pensar: ${motivo.join(' y ')}.`))),
    h('p', {}, 'Solo tú ves estas respuestas: se quedan en este dispositivo y no aparecen en el código para tu profe.'),
    form,
  );
}
