// Lectura y corrección de las respuestas escritas por el alumno.
// Todo se compara con aritmética racional exacta (nunca con coma flotante).
//
// Forma de una respuesta (la del ejercicio y la del alumno):
//   { formato: 'unica',       valor: Fracción }
//   { formato: 'dos_raices',  valor: [Fracción, ...] }   conjunto: el orden no importa
//   { formato: 'par',         valor: [Fracción, Fracción] }  (x, y)
//   { formato: 'si_no',       valor: 'si' | 'no' }
//   { formato: 'sin_solucion' }

import { F, eq } from './fraction.js';

const RE_ENTERO = /^[+-]?\d+$/;
const RE_FRACCION = /^([+-]?\d+)\/([+-]?\d+)$/;
const RE_DECIMAL = /^([+-]?)(\d*)[.,](\d+)$/;

/**
 * Convierte el texto escrito en una fracción. Acepta enteros («−3»), fracciones
 * («6/4», equivalente a 3/2) y decimales exactos con coma o punto («2,5»).
 * Devuelve null si el texto no es un número válido.
 */
export function parseNumero(texto) {
  if (texto == null) return null;
  const s = String(texto)
    .trim()
    .replace(/[−–—]/g, '-') // signos menos tipográficos
    .replace(/\s+/g, '');
  if (s === '') return null;
  if (RE_ENTERO.test(s)) return F(parseInt(s, 10));
  let m = s.match(RE_FRACCION);
  if (m) {
    const d = parseInt(m[2], 10);
    return d === 0 ? null : F(parseInt(m[1], 10), d);
  }
  m = s.match(RE_DECIMAL);
  if (m) {
    const [, signo, ent, dec] = m;
    if (dec.length > 9) return null;
    const n = parseInt((ent || '0') + dec, 10) * (signo === '-' ? -1 : 1);
    return F(n, 10 ** dec.length);
  }
  return null;
}

/**
 * Construye la respuesta del alumno a partir de lo que ha escrito en la interfaz.
 * entrada = { campos: [texto, ...], sinSolucion: bool, doble: bool, siNo: 'si'|'no' }
 * Devuelve { ok: true, respuesta } o { ok: false, aviso } (aviso para el alumno).
 */
export function leerRespuesta(formato, entrada, etiquetas = []) {
  if (entrada.sinSolucion) return { ok: true, respuesta: { formato: 'sin_solucion' } };
  const nombre = (i) => etiquetas[i] || ['x', 'y'][i] || `campo ${i + 1}`;
  switch (formato) {
    case 'si_no':
      if (entrada.siNo !== 'si' && entrada.siNo !== 'no') return { ok: false, aviso: 'Elige «Sí» o «No».' };
      return { ok: true, respuesta: { formato, valor: entrada.siNo } };
    case 'unica': {
      const a = parseNumero(entrada.campos[0]);
      if (!a) return { ok: false, aviso: avisoNumero(entrada.campos[0], nombre(0)) };
      return { ok: true, respuesta: { formato, valor: a } };
    }
    case 'par': {
      const vals = [0, 1].map((i) => parseNumero(entrada.campos[i]));
      const mal = vals.findIndex((q) => !q);
      if (mal >= 0) return { ok: false, aviso: avisoNumero(entrada.campos[mal], nombre(mal)) };
      return { ok: true, respuesta: { formato, valor: vals } };
    }
    case 'dos_raices': {
      const t1 = entrada.campos[0];
      const t2 = entrada.doble ? '' : entrada.campos[1];
      const a = parseNumero(t1);
      if (!a) return { ok: false, aviso: avisoNumero(t1, 'x₁') };
      if (t2 == null || String(t2).trim() === '') return { ok: true, respuesta: { formato, valor: [a] } };
      const b = parseNumero(t2);
      if (!b) return { ok: false, aviso: avisoNumero(t2, 'x₂') };
      return { ok: true, respuesta: { formato, valor: [a, b] } };
    }
    default:
      throw new Error(`Formato desconocido: ${formato}`);
  }
}

function avisoNumero(texto, campo) {
  if (texto == null || String(texto).trim() === '') return `Escribe un valor en ${campo}.`;
  return `«${texto}» no es un número válido en ${campo}. Puedes escribir enteros, fracciones (3/4) o decimales (2,5).`;
}

/** Quita valores repetidos de una lista de fracciones (conjunto de raíces). */
function sinRepetidos(lista) {
  const out = [];
  for (const q of lista) if (!out.some((r) => eq(r, q))) out.push(q);
  return out;
}

/** ¿Son iguales dos respuestas? */
export function iguales(a, b) {
  if (!a || !b || a.formato !== b.formato) return false;
  switch (a.formato) {
    case 'sin_solucion':
      return true;
    case 'si_no':
      return a.valor === b.valor;
    case 'unica':
      return eq(a.valor, b.valor);
    case 'par':
      return eq(a.valor[0], b.valor[0]) && eq(a.valor[1], b.valor[1]);
    case 'dos_raices': {
      const A = sinRepetidos(a.valor);
      const B = sinRepetidos(b.valor);
      return A.length === B.length && A.every((q) => B.some((r) => eq(q, r)));
    }
    default:
      return false;
  }
}

/**
 * Corrige la respuesta del alumno. Devuelve { correcto, mensaje }.
 * Si la respuesta coincide con un error típico previsto por el generador,
 * `mensaje` es su explicación específica.
 */
export function corregir(item, respuesta) {
  if (iguales(item.respuesta, respuesta)) return { correcto: true, mensaje: null };
  const tipico = (item.erroresTipicos || []).find((e) => iguales(e.respuesta, respuesta));
  return { correcto: false, mensaje: tipico ? tipico.mensaje : null, errorTipico: !!tipico };
}
