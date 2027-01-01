// Sesión de práctica: enunciado, respuesta escrita con teclado en pantalla y retroalimentación.

import { h, mate, hablar, vozDisponible, iconoVoz } from './dom.js';
import * as App from '../app.js';
import { leerRespuesta } from '../core/answer.js';
import { aVoz, fracTok, v } from '../core/tokens.js';
import { TIPOS } from '../items/index.js';
import { TRAMOS } from '../core/gamification.js';

// Lo que el alumno está escribiendo (se conserva al volver a intentarlo).
let entrada = null;
let campoActivo = 0;

function entradaNueva(id) {
  return { id, campos: ['', ''], sinSolucion: false, doble: false, siNo: null };
}

/** Respuesta correcta como tokens, para mostrarla con la solución. */
function respuestaTokens(item) {
  const r = item.respuesta;
  const et = item.etiquetas;
  switch (r.formato) {
    case 'sin_solucion': return ['No tiene solución real'];
    case 'si_no': return [r.valor === 'si' ? 'Sí es solución' : 'No es solución'];
    case 'unica': return et ? [`${et[0]}: `, ...fracTok(r.valor)] : [v('x'), ' = ', ...fracTok(r.valor)];
    case 'par': return et
      ? [`${et[0]}: `, ...fracTok(r.valor[0]), `;  ${et[1]}: `, ...fracTok(r.valor[1])]
      : ['(', v('x'), ', ', v('y'), ') = (', ...fracTok(r.valor[0]), ', ', ...fracTok(r.valor[1]), ')'];
    case 'dos_raices': return r.valor.length === 1
      ? [v('x'), ' = ', ...fracTok(r.valor[0]), ' (solución doble)']
      : ['x₁ = ', ...fracTok(r.valor[0]), ',  x₂ = ', ...fracTok(r.valor[1])];
    default: return [];
  }
}

const textoEvento = (e) => {
  if (e.tipo === 'tramo') return `Has llegado ${e.tramo === 1 ? 'al collado' : 'a la cumbre'} en ${TIPOS[e.ej].nombre.toLowerCase()}: +300 m.`;
  if (e.tipo === 'variante') return `Has desbloqueado las variantes de ${TIPOS[e.ej].nombre.toLowerCase()}. Puedes activarlas en la ruta si te apetece un reto.`;
  return null;
};

function listaPasos(item) {
  return h('ol', { class: 'pasos' }, item.pasos.map((p) => h('li', { class: 'paso' }, p.t, p.e ? h('span', { class: 'expr' }, mate(p.e)) : null)));
}

const vozItem = (item) => `${item.instruccion}. ${item.contexto ? item.enunciado.filter((t) => typeof t === 'string').join(' ') : aVoz(item.enunciado)}`;
const vozPasos = (item) => item.pasos.map((p) => `${p.t} ${p.e ? aVoz(p.e) : ''}`).join('. ');

export function vistaSesion(nav, redibujar) {
  const s = App.estado.sesion;
  if (!s) { nav(App.estado.ultimoResumen ? '#/fin' : '#/mapa'); return h('div'); }
  const item = App.itemActual();
  if (!entrada || entrada.id !== item.id) { entrada = entradaNueva(item.id); campoActivo = 0; }
  const fb = s.feedback && !s.feedback.oculto ? s.feedback : null;
  const respondiendo = s.fase === 'responder';
  const ajustes = App.estado.ajustes;
  const ultimo = s.idx === s.plan.length - 1;

  // --- barra superior: salir y sendero de 12 marcas ---
  const barra = h('div', { class: 'barra-sesion' },
    h('a', { class: 'btn sec peq', href: `#/ruta/${s.rutaId}` }, 'Salir'),
    h('div', { class: 'sendero-sesion', role: 'img', 'aria-label': `Ejercicio ${s.idx + 1} de ${s.plan.length}` },
      s.plan.map((_, i) => h('span', { class: i < s.idx ? 'marca' : i === s.idx ? 'marca vacia actual' : 'marca vacia' }))),
    h('span', { class: 'suave', 'aria-hidden': 'true' }, `${s.idx + 1}/${s.plan.length}`),
  );

  // --- campos de respuesta ---
  const inputs = [];
  const campo = (i, etiqueta, esTexto) => {
    const id = `campo-${i}`;
    const inp = h('input', {
      id, type: 'text', inputmode: 'none', autocomplete: 'off', spellcheck: 'false', value: entrada.campos[i],
      disabled: !respondiendo || entrada.sinSolucion || (i === 1 && entrada.doble),
      'aria-describedby': 'ayuda-formato',
      on: {
        input: (e) => { entrada.campos[i] = e.target.value; },
        focus: () => { campoActivo = i; },
        keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); enviar(); } },
      },
    });
    inputs[i] = inp;
    return h('div', { class: 'campo' }, h('label', { for: id, class: esTexto ? 'texto' : '' }, etiqueta, esTexto ? '' : ' ='), inp);
  };

  let zona;
  const et = item.etiquetas;
  if (item.formato === 'si_no') {
    const boton = (val, txt) => h('button', {
      type: 'button', class: 'btn', 'aria-pressed': String(entrada.siNo === val), disabled: !respondiendo,
      on: { click: () => { entrada.siNo = val; redibujar(); } },
    }, txt);
    zona = h('div', { class: 'sino', role: 'group', 'aria-label': 'Respuesta' }, boton('si', 'Sí'), boton('no', 'No'));
  } else if (item.formato === 'unica') {
    zona = h('div', { class: 'respuestas' }, campo(0, et ? et[0] : 'x', !!et));
  } else if (item.formato === 'par') {
    zona = h('div', { class: 'respuestas' }, campo(0, et ? et[0] : 'x', !!et), campo(1, et ? et[1] : 'y', !!et));
  } else {
    zona = h('div', { class: 'respuestas' },
      campo(0, 'x₁'), campo(1, 'x₂'),
      h('label', { class: 'marca-doble' },
        h('input', { type: 'checkbox', checked: entrada.doble, disabled: !respondiendo || entrada.sinSolucion, on: { change: (e) => { entrada.doble = e.target.checked; if (entrada.doble) entrada.campos[1] = ''; redibujar(); } } }),
        'Solución doble (una sola solución)'));
  }
  const admiteSinSolucion = item.formato === 'dos_raices' || item.formato === 'par';
  const panelSin = entrada.sinSolucion ? h('div', { class: 'sin-solucion-activa' }, 'Has marcado: no tiene solución',
    respondiendo ? h('button', { class: 'btn sec peq', type: 'button', on: { click: () => { entrada.sinSolucion = false; redibujar(); } } }, 'Quitar') : null) : null;

  const avisoFormato = h('p', { id: 'aviso-formato', class: 'suave', role: 'alert' });
  const enviar = () => {
    if (!respondiendo) return;
    const r = leerRespuesta(item.formato, entrada, et || []);
    if (!r.ok) { avisoFormato.textContent = r.aviso; return; }
    App.comprobar(r.respuesta);
    redibujar({ enfocar: '#acc-principal' });
  };

  // --- retroalimentación ---
  let feedback = h('div', { class: 'feedback', id: 'feedback', 'aria-live': 'polite' });
  if (fb) {
    const titulo = fb.correcto ? (fb.intento === 1 ? '¡Correcto!' : '¡Bien corregido!') : fb.intento === 2 ? 'Esta vez no ha salido' : s.fase === 'corregido' ? 'Así se resuelve' : 'Todavía no';
    const metros = fb.metros > 0 ? h('span', { class: 'metros-ganados' }, `+${fb.metros} m`) : null;
    const eventos = (fb.eventos || []).map(textoEvento).filter(Boolean);
    const mostrarPasos = fb.verPasos;
    const acciones = [];
    if (s.fase === 'fallo') {
      acciones.push(
        h('button', { class: 'btn', id: 'acc-principal', type: 'button', on: { click: () => { App.reintentar(); redibujar({ enfocar: '#campo-0' }); } } }, 'Volver a intentarlo'),
        h('button', { class: 'btn sec', type: 'button', on: { click: () => { App.verSolucion(); redibujar({ enfocar: '#acc-principal' }); } } }, 'Ver la solución'),
      );
    } else {
      acciones.push(h('button', { class: 'btn', id: 'acc-principal', type: 'button', on: { click: () => {
        const fin = App.siguiente();
        entrada = null;
        if (fin) nav('#/fin'); else redibujar({ enfocar: '#campo-0', arriba: true });
      } } }, ultimo ? 'Terminar la sesión' : 'Siguiente ejercicio'));
    }
    feedback = h('div', { class: `feedback ${fb.correcto ? 'bien' : 'mal'} aparece`, id: 'feedback', 'aria-live': 'polite' },
      h('h3', {}, titulo, metros),
      !fb.correcto && fb.mensaje ? h('p', {}, fb.mensaje) : null,
      !fb.correcto && !fb.mensaje && s.fase === 'fallo' ? h('p', {}, 'Repasa tus pasos con calma: puedes volver a intentarlo o ver la solución explicada.') : null,
      !fb.correcto && fb.intento === 2 ? h('p', {}, 'Te llevas +5 m por intentarlo de nuevo. Mira la resolución paso a paso:') : null,
      eventos.map((t) => h('p', { class: 'aviso verde', style: 'margin:8px 0' }, t)),
      mostrarPasos
        ? h('div', {}, h('p', { style: 'margin:8px 0 0' }, h('b', {}, 'Solución: '), h('span', { class: 'm' }, mate(respuestaTokens(item)))), listaPasos(item),
          ajustes.voz && vozDisponible() ? h('button', { class: 'btn-voz', type: 'button', on: { click: () => hablar(vozPasos(item)) } }, iconoVoz(), 'Escuchar la solución') : null)
        : (fb.correcto ? h('details', {}, h('summary', {}, 'Ver los pasos'), listaPasos(item)) : null),
      h('div', { class: 'botonera' }, ...acciones),
    );
  } else if (s.intento === 2 && s.feedback?.mensaje) {
    feedback = h('div', { class: 'feedback mal', id: 'feedback' }, h('p', { style: 'margin:0' }, h('b', {}, 'Pista: '), s.feedback.mensaje));
  }

  // --- teclado en pantalla ---
  const insertar = (txt) => {
    const inp = inputs[campoActivo] && !inputs[campoActivo].disabled ? inputs[campoActivo] : inputs.find((x) => x && !x.disabled);
    if (!inp) return;
    const ini = inp.selectionStart ?? inp.value.length;
    const fin = inp.selectionEnd ?? inp.value.length;
    inp.setRangeText(txt, ini, fin, 'end');
    entrada.campos[inputs.indexOf(inp)] = inp.value;
    inp.focus();
  };
  const borrar = () => {
    const inp = inputs[campoActivo] && !inputs[campoActivo].disabled ? inputs[campoActivo] : null;
    if (!inp) return;
    const ini = inp.selectionStart ?? inp.value.length;
    const fin = inp.selectionEnd ?? inp.value.length;
    if (ini === fin && ini > 0) inp.setRangeText('', ini - 1, fin, 'end'); else inp.setRangeText('', ini, fin, 'end');
    entrada.campos[campoActivo] = inp.value;
    inp.focus();
  };
  const tecla = (txt, etiqueta, fn, clase) => h('button', { type: 'button', class: clase || null, 'aria-label': etiqueta, on: { click: fn || (() => insertar(txt)) } }, txt);
  const siguienteCampo = () => {
    const disponibles = inputs.map((x, i) => (x && !x.disabled ? i : -1)).filter((i) => i >= 0);
    if (!disponibles.length) return;
    const k = disponibles.indexOf(campoActivo);
    campoActivo = disponibles[(k + 1) % disponibles.length];
    inputs[campoActivo].focus();
  };
  const hayVarios = item.formato === 'par' || (item.formato === 'dos_raices' && !entrada.doble);
  const teclado = respondiendo && item.formato !== 'si_no' ? h('div', { class: 'teclado', role: 'group', 'aria-label': 'Teclado para escribir la respuesta' },
    ...['7', '8', '9'].map((d) => tecla(d, d)), tecla('⌫', 'Borrar', borrar),
    ...['4', '5', '6'].map((d) => tecla(d, d)), tecla('/', 'Fracción: barra'),
    ...['1', '2', '3'].map((d) => tecla(d, d)), tecla('−', 'Menos', () => insertar('-')),
    tecla('0', '0'), tecla(',', 'Coma decimal'),
    tecla('Borrar todo', 'Borrar todo', () => { entrada.campos = ['', '']; redibujar({ enfocar: '#campo-0' }); }, 'texto doble'),
    hayVarios ? tecla('Siguiente casilla', 'Ir a la siguiente casilla', siguienteCampo, 'ancha') : null,
    admiteSinSolucion ? tecla('No tiene solución', 'Marcar: no tiene solución', () => { entrada.sinSolucion = true; redibujar({ enfocar: '#btn-comprobar' }); }, 'ancha') : null,
    h('button', { type: 'button', class: 'comprobar', id: 'btn-comprobar', on: { click: enviar } }, 'Comprobar'),
  ) : null;

  const tarjeta = h('section', { class: 'tarjeta', 'aria-labelledby': 'instr' },
    s.actual.repaso ? h('span', { class: 'etiqueta-repaso' }, `Repaso: ${TIPOS[item.tipo].nombre.toLowerCase()}`) : null,
    h('div', { class: 'instruccion' },
      h('h1', { id: 'instr', style: 'font-size:1.08rem;margin:0;font-weight:700' }, item.instruccion),
      ajustes.voz && vozDisponible() ? h('button', { class: 'btn-voz', type: 'button', 'aria-label': 'Escuchar el enunciado', on: { click: () => hablar(vozItem(item)) } }, iconoVoz(), 'Escuchar') : null),
    h('div', { class: item.contexto ? 'enunciado prosa' : 'enunciado m', 'aria-label': item.contexto ? null : aVoz(item.enunciado), role: item.contexto ? null : 'math' }, mate(item.enunciado)),
    zona,
    panelSin,
    respondiendo ? h('p', { id: 'ayuda-formato', class: 'suave', style: 'font-size:0.9rem' }, item.formato === 'si_no' ? 'Elige una opción y pulsa «Comprobar».' : 'Puedes escribir enteros, fracciones (3/4) o decimales (2,5).') : null,
    avisoFormato,
    respondiendo && item.formato === 'si_no' ? h('button', { class: 'btn ancho', id: 'btn-comprobar', type: 'button', on: { click: enviar } }, 'Comprobar') : null,
    feedback,
  );

  return h('div', {},
    barra,
    h('div', { class: 'sesion' }, tarjeta, teclado),
    h('p', { class: 'solo-lector' }, `Tramo actual en este tipo: ${TRAMOS[App.estado.prog.tramo[item.tipo] || 0]}`),
  );
}

export function reiniciarEntrada() { entrada = null; }
