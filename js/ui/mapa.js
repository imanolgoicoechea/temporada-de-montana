// Mapa de la temporada: 9 cumbres (una por ruta) y la lista de rutas.

import { h, s, fmt, marcasTramo } from './dom.js';
import * as App from '../app.js';
import { TRAMOS, mejorSemana } from '../core/gamification.js';

// Altitud aproximada para dar forma a cada silueta (solo decorativo).
const ALTURA = { 1: 634, 2: 1161, 3: 2417, 4: 1600, 5: 1791, 6: 500, 7: 2648, 8: 1560, 9: 2519 };

function mapaSVG(rutas) {
  // Dos filas en zigzag, como un sendero que va y vuelve: 1-5 de izquierda a derecha y 6-9 de vuelta.
  const pos = (i) => (i < 5 ? { x: 100 + i * 200, base: 250 } : { x: 900 - (i - 4) * 200 + 100, base: 520 });
  const pts = rutas.map((r, i) => {
    const { x, base } = pos(i);
    const alto = 70 + (ALTURA[r.id] / 2650) * 120;
    return { r, x, base, alto };
  });
  const curvas = [0, 1, 2, 3, 4, 5, 6].map((k) => s('path', {
    class: 'curva',
    d: `M0 ${60 + k * 84} C 200 ${30 + k * 88}, 330 ${110 + k * 80}, 520 ${78 + k * 84} S 840 ${40 + k * 86}, 1000 ${96 + k * 82}`,
  }));
  const a = pts.slice(0, 5); const b = pts.slice(5);
  const senda = s('path', {
    class: 'senda',
    d: `M${a[0].x} ${a[0].base + 6} ${a.slice(1).map((p) => `L${p.x} ${p.base + 6}`).join(' ')} C 990 ${a[4].base + 40}, 990 ${b[0].base - 60}, ${b[0].x} ${b[0].base + 6} ${b.slice(1).map((p) => `L${p.x} ${p.base + 6}`).join(' ')}`,
  });
  const picos = pts.map((p) => {
    const w = Math.min(84, p.alto * 0.62);
    const activa = p.r.activa;
    const cima = p.base - p.alto;
    const tramo = activa ? App.tramoDeRuta(p.r) : -1;
    const grupo = s('g', {},
      s('polygon', { class: activa ? 'pico-activo' : 'pico', points: `${p.x - w},${p.base} ${p.x},${cima} ${p.x + w},${p.base}` }),
      p.alto > 130 ? s('polygon', { class: 'nieve', points: `${p.x},${cima} ${p.x + w * 0.24},${cima + p.alto * 0.2} ${p.x},${cima + p.alto * 0.14} ${p.x - w * 0.24},${cima + p.alto * 0.2}` }) : null,
      s('circle', { cx: p.x, cy: p.base, r: 19, fill: activa ? 'var(--pizarra)' : 'var(--papel)', stroke: activa ? 'var(--papel)' : 'var(--pizarra-suave)', 'stroke-width': 3 }),
      s('text', { class: activa ? 'num' : 'num off', x: p.x, y: p.base + 7 }, String(p.r.id)),
      // Bandera con la marca de GR en la cumbre si la ruta está coronada.
      tramo === 2 ? s('g', {},
        s('line', { x1: p.x, y1: cima, x2: p.x, y2: cima - 34, stroke: 'var(--pizarra)', 'stroke-width': 3 }),
        s('rect', { x: p.x, y: cima - 34, width: 28, height: 9, fill: 'var(--blanco-marca)', stroke: 'var(--pizarra)', 'stroke-width': 1 }),
        s('rect', { x: p.x, y: cima - 25, width: 28, height: 9, fill: 'var(--marca)', stroke: 'var(--pizarra)', 'stroke-width': 1 })) : null,
      s('text', { class: activa ? 'nombre' : 'nombre off', x: p.x, y: p.base + 52 }, p.r.nombre),
    );
    if (!activa) return grupo;
    return s('a', { href: `#/ruta/${p.r.id}`, 'aria-label': `Ruta ${p.r.id}: ${p.r.nombre}` }, grupo);
  });
  return s('svg', { viewBox: '0 0 1000 600', role: 'img', 'aria-label': 'Mapa de la temporada con las nueve rutas del curso' },
    ...curvas, senda, ...picos);
}

export function vistaMapa() {
  const prog = App.estado.prog;
  const r = App.racha();
  const avisos = App.avisosTemporada();
  const perfil = App.estado.perfil;
  return h('div', {},
    h('header', { class: 'cabecera' },
      h('div', {},
        h('h1', {}, 'Tu temporada'),
        h('p', { class: 'sub' }, `3.º ${perfil.grupo}, n.º ${perfil.lista}`)),
    ),
    avisos.map((a) => h('div', { class: `aviso ${a.tipo}`, role: 'status' }, a.texto)),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('b', {}, `${fmt(prog.metros)} m`), h('span', {}, 'de desnivel')),
      h('div', { class: 'stat' }, h('b', {}, `${r.actual}`), h('span', {}, r.actual === 1 ? 'semana de racha' : 'semanas de racha')),
      h('div', { class: 'stat' }, h('b', {}, `${mejorSemana(prog.semanas)}`), h('span', {}, 'sesiones en tu mejor semana')),
    ),
    App.estado.sesion ? h('div', { class: 'aviso verde' },
      h('p', { style: 'margin:0 0 8px' }, `Tienes una sesión a medias: vas por el ejercicio ${App.estado.sesion.idx + 1} de ${App.estado.sesion.plan.length}.`),
      h('a', { class: 'btn peq', href: '#/sesion' }, 'Continuar la sesión')) : null,
    h('div', { class: 'tarjeta mapa' }, mapaSVG(App.rutas())),
    h('h2', {}, 'Rutas del curso'),
    h('ul', { class: 'rutas' }, App.rutas().map((ru) => {
      const contenido = [
        h('span', { class: 'n', 'aria-hidden': 'true' }, String(ru.id)),
        h('span', {}, h('span', { class: 't' }, ru.nombre), h('br'), h('span', { class: 's' }, ru.saberes)),
      ];
      if (!ru.activa) {
        return h('li', {}, h('div', { class: 'ruta-fila off' }, ...contenido, h('span', { class: 's' }, 'Próximamente')));
      }
      const t = App.tramoDeRuta(ru);
      return h('li', {}, h('a', { class: 'ruta-fila', href: `#/ruta/${ru.id}` }, ...contenido,
        h('span', { title: `Tramo: ${TRAMOS[t]}` }, marcasTramo(t), h('span', { class: 'solo-lector' }, `Tramo: ${TRAMOS[t]}`))));
    })),
  );
}
