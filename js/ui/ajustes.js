// Ajustes de accesibilidad (DUA), perfil y salida del dispositivo.

import { h, toast, copiar, vozDisponible } from './dom.js';
import * as App from '../app.js';

export function aplicarAjustes(aj) {
  const root = document.documentElement;
  root.dataset.letra = String(aj?.letra || 1);
  root.classList.toggle('contraste', !!aj?.contraste);
  root.classList.toggle('interlineado', !!aj?.interlineado);
}

export function vistaAjustes(nav, redibujar) {
  const aj = App.estado.ajustes;
  const p = App.estado.perfil;
  const cambiar = (k, v) => { App.cambiarAjuste(k, v); aplicarAjustes(App.estado.ajustes); redibujar(); };
  const interruptor = (k, texto, ayuda) => h('label', { class: 'interruptor' },
    h('span', {}, texto, ayuda ? h('br') : null, ayuda ? h('small', {}, ayuda) : null),
    h('input', { type: 'checkbox', checked: !!aj[k], on: { change: (e) => cambiar(k, e.target.checked) } }));

  const grupoSel = h('select', { id: 'aj-grupo' }, (App.cfg().grupos || ['A', 'B', 'C', 'D']).map((g) => h('option', { value: g, selected: g === p.grupo }, g)));
  const listaInp = h('input', { type: 'number', id: 'aj-lista', min: 1, max: 40, value: p.lista });

  return h('div', {},
    h('header', { class: 'cabecera' }, h('h1', {}, 'Ajustes')),
    h('section', { class: 'tarjeta' },
      h('h2', {}, 'Lectura'),
      h('fieldset', { class: 'chips' }, h('legend', {}, 'Tamaño de letra'),
        [[1, 'Normal'], [2, 'Grande'], [3, 'Muy grande']].map(([v, t]) => h('label', { class: 'chip' },
          h('input', { type: 'radio', name: 'letra', value: v, checked: aj.letra === v, on: { change: () => cambiar('letra', v) } }), h('span', {}, t)))),
      interruptor('contraste', 'Alto contraste'),
      interruptor('interlineado', 'Interlineado amplio', 'Más espacio entre líneas y letras.'),
      interruptor('voz', 'Botón de lectura en voz alta', vozDisponible() ? 'Lee el enunciado y la solución.' : 'Este navegador no ofrece lectura en voz alta.'),
    ),
    h('section', { class: 'tarjeta' },
      h('h2', {}, 'Tu perfil'),
      h('p', {}, 'Solo se usan tu grupo y tu número de lista, para el código que copias a tu profe.'),
      h('div', { class: 'fila-form' },
        h('div', {}, h('label', { for: 'aj-grupo' }, 'Grupo'), grupoSel),
        h('div', {}, h('label', { for: 'aj-lista' }, 'N.º de lista'), listaInp),
        h('button', { class: 'btn sec', type: 'button', on: { click: () => {
          const n = Number(listaInp.value);
          if (!Number.isInteger(n) || n < 1 || n > 40) { toast('El número de lista va de 1 a 40.'); return; }
          App.cambiarPerfil(grupoSel.value, n);
          toast('Perfil actualizado.');
        } } }, 'Guardar'))),
    h('section', { class: 'tarjeta' },
      h('h2', {}, 'Dispositivo compartido'),
      h('p', {}, 'Si este Chromebook lo usa más gente, cierra tu sesión al terminar. Antes, copia tu código de progreso para poder seguir en otro dispositivo.'),
      h('div', { class: 'botonera' },
        h('button', { class: 'btn sec', type: 'button', on: { click: async () => toast(await copiar(await App.codigoProgreso()) ? 'Código de progreso copiado.' : 'Ve a «Mi progreso» para copiarlo a mano.') } }, 'Copiar código de progreso'),
        h('button', { class: 'btn peligro', type: 'button', on: { click: () => {
          if (!window.confirm('Se borrará tu progreso de este dispositivo. Si no has copiado tu código de progreso, no podrás recuperarlo. ¿Cerrar sesión?')) return;
          App.cerrarSesionDispositivo();
          nav('#/inicio');
        } } }, 'Cerrar sesión en este dispositivo'))),
    h('section', { class: 'tarjeta' },
      h('h2', {}, 'Para el profesorado'),
      h('p', {}, 'Pega los códigos de resumen de tu grupo y proyecta la travesía de la clase.'),
      h('a', { class: 'btn sec', href: '#/profesor' }, 'Abrir la vista del profesor')),
    h('section', { class: 'tarjeta' },
      h('h2', {}, 'Privacidad'),
      h('p', {}, 'Esta app no tiene cuentas, no usa cookies ni analítica y no envía datos a ningún servidor. Todo se guarda en este navegador. El código para tu profe lleva tu grupo y tu número de lista (no tu nombre), y lo gestiona tu centro.'),
      h('p', { class: 'suave' }, 'Temporada de montaña, versión 1.0.')),
  );
}
