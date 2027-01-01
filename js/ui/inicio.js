// Pantalla de bienvenida: crear el perfil (grupo y n.º de lista, sin nombre) o cargar un progreso.

import { h, s, toast } from './dom.js';
import * as App from '../app.js';
import { decodificarProgreso } from '../core/codec.js';

export function sierra() {
  // Silueta propia de una sierra con marcas de sendero; decorativa.
  return s('svg', { class: 'sierra', viewBox: '0 0 800 150', 'aria-hidden': 'true' },
    s('path', { d: 'M0 150 L90 92 L140 112 L230 40 L300 96 L360 70 L440 118 L520 26 L600 92 L660 64 L740 104 L800 84 L800 150 Z', fill: 'var(--hayedo)' }),
    s('path', { d: 'M230 40 L252 57 L240 62 L228 55 L214 62 Z M520 26 L545 46 L530 50 L518 43 L503 49 Z', fill: 'var(--papel)' }),
    s('path', { d: 'M0 150 L120 118 L210 132 L330 104 L420 128 L560 96 L680 122 L800 110 L800 150 Z', fill: 'var(--pizarra)', opacity: '0.85' }),
    s('path', { d: 'M40 146 C 160 140, 220 120, 300 126 S 470 112, 560 108', fill: 'none', stroke: 'var(--caliza)', 'stroke-width': 3, 'stroke-dasharray': '2 10', 'stroke-linecap': 'round' }),
  );
}

export function vistaInicio(nav) {
  const grupos = App.cfg().grupos || ['A', 'B', 'C', 'D'];
  const lista = h('input', { type: 'number', id: 'lista', min: 1, max: 40, inputmode: 'numeric', required: true, autocomplete: 'off' });
  const form = h('form', { class: 'tarjeta', on: { submit: (e) => {
    e.preventDefault();
    const g = form.querySelector('input[name="grupo"]:checked')?.value;
    const n = Number(lista.value);
    if (!g) { toast('Elige tu grupo.'); return; }
    if (!Number.isInteger(n) || n < 1 || n > 40) { toast('Escribe tu número de lista (de 1 a 40).'); lista.focus(); return; }
    App.crearPerfil(g, n);
    nav('#/mapa');
  } } },
  h('h2', {}, 'Empieza tu temporada'),
  h('fieldset', { class: 'chips' }, h('legend', {}, 'Tu grupo de 3.º'),
    grupos.map((g) => h('label', { class: 'chip' }, h('input', { type: 'radio', name: 'grupo', value: g }), h('span', {}, g)))),
  h('label', { for: 'lista' }, 'Tu número de lista'),
  lista,
  h('p', { class: 'suave', style: 'margin-top:12px' }, 'No pedimos tu nombre. Tu progreso se guarda solo en este dispositivo y no se envía a ningún servidor.'),
  h('button', { class: 'btn ancho', type: 'submit' }, 'Empezar la temporada'),
  );

  const area = h('textarea', { id: 'cod-prog', placeholder: 'TP1.…', spellcheck: 'false' });
  const cargar = h('details', { class: 'tarjeta' },
    h('summary', {}, h('b', {}, 'Ya tengo un código de progreso')),
    h('p', { style: 'margin-top:12px' }, 'Si empezaste en otro dispositivo, pega aquí tu código para seguir donde lo dejaste.'),
    h('label', { for: 'cod-prog' }, 'Código de progreso'),
    area,
    h('div', { class: 'botonera' }, h('button', { class: 'btn sec', type: 'button', on: { click: async () => {
      const r = await decodificarProgreso(area.value);
      if (!r.ok) { toast(r.error); return; }
      App.sustituirEstado(r.estado);
      toast(`Progreso cargado: 3.º ${r.estado.perfil.grupo}, n.º ${r.estado.perfil.lista}.`);
      nav('#/mapa');
    } } }, 'Cargar progreso')),
  );

  return h('div', {},
    h('section', { class: 'inicio-hero' },
      sierra(),
      h('h1', {}, 'Temporada de montaña'),
      h('p', {}, 'Practica las Matemáticas de 3.º en sesiones cortas. Cada ruta es un bloque del curso: subes de tramo cuando dominas un nivel y la app te trae repasos justo cuando toca.'),
    ),
    form,
    cargar,
  );
}
