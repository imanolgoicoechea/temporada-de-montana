// Utilidades compartidas por los generadores de ejercicios.

import { F, sub, div, add, mul, eq } from '../core/fraction.js';
import { iguales } from '../core/answer.js';
import { poly, num, fracTok, frac, br } from '../core/tokens.js';

/** Solución de m1·x + k1 = m2·x + k2 (fracciones o enteros). null si m1 = m2. */
export function resolverLineal(m1, k1, m2, k2) {
  const m = sub(m1, m2);
  if (m.n === 0) return null;
  return div(sub(k2, k1), m);
}

/** Solución del sistema a1x + b1y = c1, a2x + b2y = c2 (regla de Cramer). null si det = 0. */
export function resolverSistema([a1, b1, c1], [a2, b2, c2]) {
  const det = sub(mul(a1, b2), mul(a2, b1));
  if (det.n === 0) return null;
  return [
    div(sub(mul(c1, b2), mul(c2, b1)), det),
    div(sub(mul(a1, c2), mul(a2, c1)), det),
  ];
}

// Constructores de respuestas.
export const unica = (q) => ({ formato: 'unica', valor: F(q) });
export const raices = (...qs) => ({ formato: 'dos_raices', valor: qs.map((q) => F(q)) });
export const par = (a, b) => ({ formato: 'par', valor: [F(a), F(b)] });
export const siNo = (s) => ({ formato: 'si_no', valor: s });
export const sinSolucion = () => ({ formato: 'sin_solucion' });

/** Un error típico: si el alumno responde `respuesta`, se muestra `mensaje`. */
export const err = (respuesta, mensaje) => (respuesta ? { respuesta, mensaje } : null);

/**
 * Quita errores nulos, los que coinciden con la respuesta correcta
 * (no deben marcarse como error) y los repetidos.
 */
export function limpiarErrores(correcta, errores) {
  const out = [];
  for (const e of errores) {
    if (!e || !e.respuesta) continue;
    if (iguales(e.respuesta, correcta)) continue;
    if (out.some((o) => iguales(o.respuesta, e.respuesta))) continue;
    out.push(e);
  }
  return out;
}

/** Paso de la resolución: explicación en texto y, opcionalmente, una expresión. */
export const paso = (t, e = null) => ({ t, e });

/** Ecuación lineal en x e y: a·x + b·y = c, con coeficientes enteros. */
export function ecXY(a, b, c) {
  return [...poly([[a, 'x', 1], [b, 'y', 1]]), ' = ', num(c)];
}

/** Sistema de dos ecuaciones (cada una, lista de tokens), una por línea. */
export const sistema = (e1, e2) => [...e1, br, ...e2];

/** «x = 3» o «x = −3/4». */
export const igualA = (nombre, q) => [{ v: nombre }, ' = ', ...fracTok(q)];

/** Comprueba que un entero esté en [a, b]. */
export const enRango = (k, a, b) => k >= a && k <= b;

export { F, add, sub, mul, div, eq, poly, num, frac, fracTok, br };

/** Crea el objeto ejercicio con todos los campos que usa la interfaz. */
export function crearItem({ tipo, nivel, seed, instruccion, enunciado, formato, etiquetas, respuesta, pasos, errores, datos, contexto = false }) {
  return {
    id: `${tipo}-${nivel}-${seed}`,
    tipo,
    nivel,
    seed,
    instruccion,
    enunciado,
    formato,
    etiquetas: etiquetas || null,
    respuesta,
    pasos,
    erroresTipicos: limpiarErrores(respuesta, errores || []),
    datos,
    contexto,
  };
}

/** Repite `fn` hasta que devuelva algo distinto de null (con un límite de seguridad). */
export function reintentar(fn, max = 500) {
  for (let i = 0; i < max; i++) {
    const r = fn();
    if (r != null) return r;
  }
  throw new Error('reintentar: no se encontró un ejercicio válido');
}
