// Vista del profesor: pegar códigos de resumen, tabla por grupo, avisos, travesía y modo proyector.
// Los datos se guardan solo en el dispositivo del profesor.

import { h, s, toast, marcasTramo, fmt } from './dom.js';
import * as App from '../app.js';
import * as Store from '../store.js';
import { añadirCodigos, ultimos, avisos, travesia, csv, NOMBRE_TRAMO } from '../core/teacher.js';
import { TIPOS_CODIGO } from '../core/codec.js';
import { TIPOS } from '../items/index.js';
import { fechaLocal } from '../core/dates.js';
import { codigosDemo } from '../demo.js';

let grupoSel = null;
const nombres = Object.fromEntries(Object.entries(TIPOS).map(([k, v]) => [k, v.corto]));

export function vistaProfesor(nav, redibujar) {
  const cfg = App.cfg();
  const hoy = App.estado ? App.hoy() : fechaLocal();
  let datos = Store.cargarProfesor(localStorage);
  const grupos = cfg.grupos || ['A', 'B', 'C', 'D'];
  const conDatos = grupos.filter((g) => datos.registros.some((r) => r.grupo === g));
  if (!grupoSel || !grupos.includes(grupoSel)) grupoSel = conDatos[0] || grupos[0];

  const area = h('textarea', { id: 'codigos', placeholder: 'TM1-XXXX-XXXX-XXXX-XXXX\nTM1-…', spellcheck: 'false' });
  const resultado = h('div', { role: 'status' });
  const formulario = h('section', { class: 'tarjeta' },
    h('h2', {}, 'Añadir códigos de resumen'),
    h('label', { for: 'codigos' }, 'Pega los códigos (uno por línea; se admite texto alrededor)'),
    area,
    h('div', { class: 'botonera' }, h('button', { class: 'btn', type: 'button', on: { click: () => {
      const r = añadirCodigos(datos, area.value, hoy);
      datos = r.datos;
      Store.guardarProfesor(localStorage, datos);
      const ok = r.resultados.filter((x) => x.ok);
      const mal = r.resultados.filter((x) => !x.ok);
      if (ok.length) grupoSel = ok[ok.length - 1].grupo;
      redibujar();
      toast(`${ok.length} ${ok.length === 1 ? 'código añadido' : 'códigos añadidos'}${mal.length ? `; ${mal.length} ${mal.length === 1 ? 'línea no válida' : 'líneas no válidas'}` : ''}.`, 5000);
      if (mal.length) {
        setTimeout(() => {
          const zona = document.getElementById('errores-codigos');
          if (zona) zona.replaceChildren(h('ul', { class: 'avisos-alumno' }, mal.map((m) => h('li', {}, `«${m.linea.slice(0, 40)}»: ${m.error}`))));
        });
      }
    } } }, 'Añadir códigos')),
    h('div', { id: 'errores-codigos' }),
    resultado,
  );

  const pestanas = h('div', { class: 'pestanas', role: 'tablist', 'aria-label': 'Grupos' },
    grupos.map((g) => h('button', {
      type: 'button', role: 'tab', 'aria-selected': String(g === grupoSel),
      on: { click: () => { grupoSel = g; redibujar(); } },
    }, `3.º ${g}`)));

  const alumnos = ultimos(datos.registros, grupoSel);
  const tr = travesia(datos.registros, grupoSel, cfg);
  const cardTravesia = h('section', { class: 'tarjeta' },
    h('h2', {}, `Travesía de 3.º ${grupoSel}`),
    h('p', {}, `Meta de clase del trimestre: ${fmt(tr.sesiones)} de ${fmt(tr.meta)} sesiones (${Math.floor(tr.pct)} %).`),
    h('div', { class: 'progreso-barra', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.floor(tr.pct), 'aria-label': 'Progreso de la travesía' }, h('div', { style: `width:${tr.pct}%` })),
    h('ul', { class: 'lista-logros' }, tr.hitos.map((x) => h('li', {}, h('span', { class: x.alcanzado ? 'marca' : 'marca vacia' }), `${x.pct} %: ${x.nombre}${x.recompensa ? ` (${x.recompensa})` : ''}`))),
    h('p', { class: 'suave' }, `Calculada con el último código de ${tr.alumnosConCodigo} ${tr.alumnosConCodigo === 1 ? 'alumno' : 'alumnos'}. El modo proyector no muestra datos individuales.`),
    h('div', { class: 'botonera' }, h('button', { class: 'btn sec', type: 'button', on: { click: () => proyectar(grupoSel, tr) } }, 'Proyectar la travesía')));

  const tabla = alumnos.length ? h('div', { class: 'tabla-envoltura' }, h('table', {},
    h('caption', { class: 'solo-lector' }, `Último código de cada alumno de 3.º ${grupoSel}, por número de lista`),
    h('thead', {}, h('tr', {},
      h('th', { class: 'num' }, 'N.º'),
      TIPOS_CODIGO.map((t) => h('th', {}, nombres[t])),
      h('th', { class: 'num' }, 'Sesiones'), h('th', { class: 'num' }, 'Esta semana'), h('th', { class: 'num' }, 'Racha'), h('th', { class: 'num' }, 'Acierto'), h('th', {}, 'Código'), h('th', {}, 'Avisos'))),
    h('tbody', {}, alumnos.map((r) => h('tr', {},
      h('td', { class: 'num' }, String(r.lista)),
      TIPOS_CODIGO.map((t) => {
        const x = r.tipos[t];
        return h('td', {}, x.tramo === 0 ? h('span', { class: 'suave' }, 'cerrado')
          : h('span', { title: `${NOMBRE_TRAMO[x.tramo]}, nivel dominado ${x.nivel}` }, marcasTramo(x.tramo - 1), h('br'), h('small', {}, `${NOMBRE_TRAMO[x.tramo]}, N${x.nivel}`)));
      }),
      h('td', { class: 'num' }, String(r.sesionesTotales)),
      h('td', { class: 'num' }, String(r.sesionesSemana)),
      h('td', { class: 'num' }, String(r.racha)),
      h('td', { class: 'num' }, r.acierto == null ? '—' : `${r.acierto} %`),
      h('td', { style: 'white-space:nowrap' }, `Sem. ${r.semana.split('-W')[1]}`),
      h('td', {}, (() => { const a = avisos(datos.registros, r, hoy, nombres); return a.length ? h('ul', { class: 'avisos-alumno' }, a.map((t) => h('li', {}, t))) : h('span', { class: 'suave' }, '—'); })()))))))
    : h('p', { class: 'suave' }, `Aún no hay códigos de 3.º ${grupoSel}.`);

  const exportar = () => {
    const blob = new Blob([csv(datos.registros, grupoSel, nombres)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: `temporada_3${grupoSel}_${hoy}.csv` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return h('div', {},
    h('p', { style: 'margin:0' }, h('a', { href: App.hayPerfil() ? '#/ajustes' : '#/inicio' }, 'Volver')),
    h('header', { class: 'cabecera' }, h('div', {}, h('h1', {}, 'Vista del profesor'), h('p', { class: 'sub' }, 'Los códigos se guardan solo en este dispositivo.'))),
    formulario,
    pestanas,
    cardTravesia,
    h('section', { class: 'tarjeta' },
      h('h2', {}, `Alumnado de 3.º ${grupoSel}`),
      h('p', { class: 'suave' }, 'Ordenado por número de lista. Los tramos son base, collado y cumbre; N indica el nivel dominado. El resumen es formativo: no sirve para calificar.'),
      tabla,
      h('div', { class: 'botonera' },
        alumnos.length ? h('button', { class: 'btn sec', type: 'button', on: { click: exportar } }, 'Exportar CSV') : null,
        h('button', { class: 'btn sec', type: 'button', on: { click: () => {
          const r = añadirCodigos(datos, codigosDemo(cfg, hoy, grupoSel), hoy);
          Store.guardarProfesor(localStorage, r.datos);
          toast(`Añadidos ${r.resultados.length} códigos de ejemplo a 3.º ${grupoSel}.`);
          redibujar();
        } } }, 'Cargar datos de ejemplo'),
        datos.registros.length ? h('button', { class: 'btn peligro', type: 'button', on: { click: () => {
          if (!window.confirm('Se borrarán todos los códigos guardados en este dispositivo. ¿Seguir?')) return;
          Store.borrarProfesor(localStorage);
          redibujar();
        } } }, 'Borrar todos los datos') : null)),
  );
}

/** Modo proyector: la travesía del grupo a pantalla completa, sin datos individuales. */
function proyectar(grupo, tr) {
  const camino = s('path', { class: 'camino', d: 'M60 450 C 250 440 300 320 470 330 S 760 220 860 230 S 1060 110 1140 60' });
  const hecho = s('path', { class: 'hecho', d: 'M60 450 C 250 440 300 320 470 330 S 760 220 860 230 S 1060 110 1140 60', pathLength: 100, 'stroke-dasharray': `${tr.pct} 100` });
  const capaHitos = s('g', {});
  const svg = s('svg', { viewBox: '0 0 1200 520', role: 'img', 'aria-label': `Travesía al ${Math.floor(tr.pct)} %` }, camino, hecho, capaHitos);
  const cerrar = () => { capa.remove(); document.removeEventListener('keydown', tecla); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  const capa = h('div', { class: 'proyector', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Travesía de 3.º ${grupo}` },
    h('button', { class: 'btn sec cerrar', type: 'button', on: { click: cerrar } }, 'Cerrar'),
    h('h1', {}, `Travesía de 3.º ${grupo}`),
    h('p', { class: 'dato' }, `${fmt(tr.sesiones)} de ${fmt(tr.meta)} sesiones entre todos: ${Math.floor(tr.pct)} % del camino.`),
    svg,
    h('p', { class: 'dato' }, tr.hitos.filter((x) => x.alcanzado).length
      ? `Último hito alcanzado: ${tr.hitos.filter((x) => x.alcanzado).at(-1).nombre}.`
      : `Próximo hito: ${tr.hitos[0]?.nombre || ''}.`),
  );
  document.body.append(capa);
  document.addEventListener('keydown', tecla);
  const L = camino.getTotalLength();
  for (const x of tr.hitos) {
    const p = camino.getPointAtLength((L * x.pct) / 100);
    capaHitos.append(
      s('circle', { class: x.alcanzado ? 'hito-p ok' : 'hito-p', cx: p.x, cy: p.y, r: 18 }),
      s('text', { class: 'etq-p', x: p.x, y: p.y - 34 }, x.nombre),
      x.recompensa ? s('text', { class: 'etq-r', x: p.x, y: p.y + 48 }, x.recompensa) : null,
    );
  }
  capa.querySelector('.cerrar').focus();
  capa.requestFullscreen?.().catch(() => {});
}
