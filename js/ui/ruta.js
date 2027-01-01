// Vista de una ruta: perfil base–collado–cumbre, tipos de ejercicio, código de apertura y sesión.

import { h, s, toast, marcasTramo } from './dom.js';
import * as App from '../app.js';
import { TIPOS, NIVELES } from '../items/index.js';
import { TRAMOS } from '../core/gamification.js';

function perfil(tramo) {
  const hitos = [{ x: 110, y: 204, n: 'Base' }, { x: 520, y: 124, n: 'Collado' }, { x: 900, y: 42, n: 'Cumbre' }];
  return s('svg', { viewBox: '0 0 1000 280', role: 'img', 'aria-label': `Perfil de la ruta. Estás en: ${TRAMOS[tramo]}` },
    s('path', { class: 'ladera', d: 'M0 262 L110 204 C 250 190 380 108 520 124 C 640 138 720 62 900 42 L1000 70 L1000 262 Z' }),
    ...hitos.map((p, i) => s('g', {},
      s('circle', { class: i <= tramo ? 'hito ok' : 'hito', cx: p.x, cy: p.y, r: 14 }),
      s('text', { class: 'etq', x: p.x, y: p.y + 46 }, p.n),
    )),
    s('g', {},
      s('circle', { class: 'yo', cx: hitos[tramo].x, cy: hitos[tramo].y - 34, r: 9 }),
      s('text', { class: 'etq', x: hitos[tramo].x, y: hitos[tramo].y - 52 }, 'Estás aquí')),
  );
}

export function vistaRuta(id, nav, redibujar) {
  const r = App.ruta(id);
  if (!r || !r.activa) return h('div', {}, h('h1', {}, 'Ruta no disponible'), h('p', {}, h('a', { href: '#/mapa' }, 'Volver al mapa')));
  const prog = App.estado.prog;
  const abiertos = App.tiposAbiertosRuta(r);
  const tramo = App.tramoDeRuta(r);
  const sesion = App.estado.sesion;
  const sesionAqui = sesion && sesion.rutaId === r.id;
  const pend = prog.refugiosPendientes.length;

  const entrada = h('input', { type: 'text', id: 'cod-ap', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'Por ejemplo, UBINA-1' });
  const formCodigo = h('form', { class: 'fila-form', on: { submit: (e) => {
    e.preventDefault();
    const res = App.usarCodigoApertura(entrada.value);
    toast(res.mensaje, 5000);
    if (res.ok) redibujar();
  } } },
  h('div', {}, h('label', { for: 'cod-ap' }, 'Código de apertura'), entrada),
  h('button', { class: 'btn sec', type: 'submit' }, 'Abrir'));

  const tipos = h('ul', { class: 'tipos' }, r.tipos.map((t) => {
    const abierto = App.tipoAbierto(t);
    const niv = App.nivelesAbiertos(t);
    const tr = prog.tramo[t] || 0;
    const dom = prog.dominado[t] || 0;
    const nb = App.nivelesBase(t);
    const variante = prog.variantes[t];
    const filas = [
      h('span', { class: 'nombre-tipo' }, TIPOS[t].nombre),
      abierto
        ? h('span', {}, marcasTramo(tr), ' ', h('span', { class: 'tramo-texto' }, TRAMOS[tr]))
        : h('span', { class: 'cerrado' }, 'Cerrado'),
      h('span', { class: 'detalle' }, abierto
        ? `Niveles abiertos: ${niv.filter((n) => n <= nb).map((n) => NIVELES[t][n - 1]).join(', ')}.${dom ? ` Dominas hasta el nivel ${dom}.` : ''}`
        : 'Se abre con un código que te dará tu profe en clase.'),
    ];
    if (variante) {
      const act = !!prog.variantesActivas[t];
      filas.push(h('label', { class: 'interruptor detalle', style: 'border:0;padding:4px 0' },
        h('span', {}, h('b', {}, 'Variantes desbloqueadas: '), `${NIVELES[t][nb]}. Es un reto opcional.`),
        h('input', { type: 'checkbox', checked: act, on: { change: () => { const v = App.alternarVariante(t); toast(v ? 'Variantes activadas: aparecerán cuando estés en tu punto.' : 'Variantes desactivadas.'); } } })));
    }
    return h('li', {}, ...filas);
  }));

  return h('div', {},
    h('p', { style: 'margin:0' }, h('a', { href: '#/mapa' }, 'Volver al mapa')),
    h('header', { class: 'cabecera' },
      h('div', {}, h('h1', {}, r.nombre), h('p', { class: 'sub' }, `Ruta ${r.id}: ${r.saberes.toLowerCase()}`))),
    h('div', { class: 'tarjeta perfil-ruta' }, perfil(tramo)),
    pend ? h('div', { class: 'aviso verde' },
      h('p', { style: 'margin:0 0 8px' }, 'Has llegado a un refugio: un buen momento para parar y pensar cómo vas.'),
      h('a', { class: 'btn peq', href: '#/refugio' }, 'Ir al refugio')) : null,
    abiertos.length
      ? h('div', { class: 'botonera', style: 'margin:0 0 16px' },
        h('button', { class: 'btn ancho', type: 'button', on: { click: () => {
          if (!sesionAqui) App.empezarSesion(r.id);
          nav('#/sesion');
        } } }, sesionAqui ? `Continuar la sesión (${sesion.idx + 1} de ${sesion.plan.length})` : 'Empezar una sesión'),
        h('p', { class: 'suave', style: 'margin:4px 0 0' }, '12 ejercicios, unos 15 minutos. Sin prisa: no hay cronómetro.'))
      : h('div', { class: 'aviso' }, 'Aún no hay ejercicios abiertos en esta ruta.'),
    sesion && !sesionAqui ? h('p', { class: 'suave' }, `Tienes una sesión a medias en otra ruta. Si empiezas aquí, se sustituye.`) : null,
    h('section', { class: 'tarjeta' }, h('h2', {}, 'Tramos de esta ruta'), tipos),
    Object.values(App.cfg().aperturas || {}).flat().some((k) => r.tipos.includes(k.split(':')[0])) ? h('section', { class: 'tarjeta' }, formCodigo) : null,
  );
}
