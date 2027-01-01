// Sistemas de dos ecuaciones lineales con dos incógnitas (tipo `sis`).

import { int, intNZ, chance } from '../core/rng.js';
import { gcd, F } from '../core/fraction.js';
import { x, y, num, numP, poly } from '../core/tokens.js';
import {
  resolverSistema, par, siNo, sinSolucion, err, paso, ecXY, sistema, crearItem, reintentar, fracTok,
} from './common.js';
import { sisContexto } from './contexts.js';

export function generar(nivel, rng, seed) {
  switch (nivel) {
    case 1: return n1(rng, seed);
    case 2: return n2(rng, seed);
    case 3: return n3(rng, seed);
    case 4: return sisContexto(rng, seed, 4);
    default: throw new Error(`sis: nivel ${nivel}`);
  }
}

const MSG_ORDEN = 'Has intercambiado x e y: en el par (x, y), el primer número es x y el segundo es y.';
const MSG_SIN = 'Este sistema sí tiene solución: las dos rectas se cortan en un punto.';

/** Coeficientes enteros con determinante distinto de cero y términos independientes moderados. */
function coeficientes(rng, x0, y0, max = 6) {
  return reintentar(() => {
    const a1 = intNZ(rng, -max, max); const b1 = intNZ(rng, -max, max);
    const a2 = intNZ(rng, -max, max); const b2 = intNZ(rng, -max, max);
    if (a1 * b2 - a2 * b1 === 0) return null;
    const c1 = a1 * x0 + b1 * y0;
    const c2 = a2 * x0 + b2 * y0;
    if (Math.abs(c1) > 60 || Math.abs(c2) > 60) return null;
    return [[a1, b1, c1], [a2, b2, c2]];
  });
}

// N1: ¿es (p, q) solución del sistema? (Sí/No)
function n1(rng, seed) {
  return reintentar(() => {
    const x0 = int(rng, -6, 6); const y0 = int(rng, -6, 6);
    const [e1, e2] = coeficientes(rng, x0, y0);
    const u = rng();
    let p = x0; let q = y0; let trampa = 'ninguna';
    if (u >= 0.5 && u < 0.78) {
      // Cumple solo la primera ecuación.
      const g = gcd(e1[0], e1[1]);
      const t = chance(rng, 0.5) ? 1 : -1;
      p = x0 + (e1[1] / g) * t; q = y0 - (e1[0] / g) * t;
      trampa = 'solo1';
    } else if (u >= 0.78) {
      if (x0 === y0) return null;
      p = y0; q = x0;
      trampa = 'orden';
    }
    const cumple1 = e1[0] * p + e1[1] * q === e1[2];
    const cumple2 = e2[0] * p + e2[1] * q === e2[2];
    const es = cumple1 && cumple2;
    if (trampa !== 'ninguna' && es) return null;
    const val = (e) => e[0] * p + e[1] * q;
    const comprobacion = (e, i) => paso(
      `${i}.ª ecuación: ${num(e[0])}·${numP(p)} ${e[1] < 0 ? '−' : '+'} ${Math.abs(e[1])}·${numP(q)} = ${num(val(e))} ${val(e) === e[2] ? '✓ se cumple' : `≠ ${num(e[2])}: no se cumple`}.`,
    );
    const errores = es
      ? [err(siNo('no'), `Sustituye x = ${num(p)} e y = ${num(q)} en las dos ecuaciones: se cumplen ambas, así que sí es solución.`)]
      : [err(siNo('si'), trampa === 'solo1'
        ? `(${num(p)}, ${num(q)}) cumple la primera ecuación, pero no la segunda. Para ser solución del sistema tiene que cumplir las dos.`
        : trampa === 'orden'
          ? 'Fíjate en el orden: en un par (x, y), el primer número es el valor de x y el segundo el de y.'
          : 'Comprueba las dos ecuaciones: al menos una no se cumple.')];
    return crearItem({
      tipo: 'sis', nivel: 1, seed,
      instruccion: `¿Es (${num(p)}, ${num(q)}) solución de este sistema?`,
      enunciado: sistema(ecXY(...e1), ecXY(...e2)),
      formato: 'si_no',
      respuesta: siNo(es ? 'si' : 'no'),
      pasos: [
        paso(`Sustituimos x = ${num(p)} e y = ${num(q)} en cada ecuación:`),
        comprobacion(e1, 1), comprobacion(e2, 2),
        paso(es ? 'Cumple las dos ecuaciones: sí es solución.' : 'No cumple las dos ecuaciones: no es solución del sistema.'),
      ],
      errores,
      datos: { forma: 'sistema-par', e1, e2, p, q },
    });
  });
}

// N2: por sustitución, con una incógnita ya despejada.
function n2(rng, seed) {
  return reintentar(() => {
    const x0 = int(rng, -9, 9); const y0 = int(rng, -9, 9);
    const despejada = chance(rng, 0.5) ? 'x' : 'y';
    const m = intNZ(rng, -4, 4);
    const a = intNZ(rng, -6, 6); const b = intNZ(rng, -6, 6);
    let e1Tokens; let filas;
    // Ecuación 1: despejada = m·otra + k
    if (despejada === 'x') {
      const k = x0 - m * y0;
      if (Math.abs(k) > 20) return null;
      e1Tokens = [x, ' = ', ...poly([[m, 'y', 1], [k]])];
      filas = [[1, -m, k]];
    } else {
      const k = y0 - m * x0;
      if (Math.abs(k) > 20) return null;
      e1Tokens = [y, ' = ', ...poly([[m, 'x', 1], [k]])];
      filas = [[-m, 1, k]];
    }
    const c = a * x0 + b * y0;
    if (Math.abs(c) > 60) return null;
    filas.push([a, b, c]);
    if (filas[0][0] * b - a * filas[0][1] === 0) return null;
    const k = filas[0][2];
    // Error típico: no multiplicar el coeficiente por todo el paréntesis.
    let malDistrib = null;
    if (despejada === 'x') {
      // a(my + k) + by = c  →  amy + k + by = c
      const den = a * m + b;
      if (den !== 0) { const yy = F(c - k, den); malDistrib = [F(m * yy.n + k * yy.d, yy.d), yy]; }
    } else {
      const den = a + b * m;
      if (den !== 0) { const xx = F(c - k, den); malDistrib = [xx, F(m * xx.n + k * xx.d, xx.d)]; }
    }
    const otra = despejada === 'x' ? 'y' : 'x';
    const sust = despejada === 'x'
      ? [...(a === 1 ? [] : a === -1 ? ['−'] : [num(a)]), '(', ...poly([[m, 'y', 1], [k]]), ')', b < 0 ? ' − ' : ' + ', ...(Math.abs(b) === 1 ? [] : [String(Math.abs(b))]), y, ' = ', num(c)]
      : [...poly([[a, 'x', 1]]), b < 0 ? ' − ' : ' + ', ...(Math.abs(b) === 1 ? [] : [String(Math.abs(b))]), '(', ...poly([[m, 'x', 1], [k]]), ') = ', num(c)];
    const sol0 = despejada === 'x' ? y0 : x0;
    const sol1 = despejada === 'x' ? x0 : y0;
    return crearItem({
      tipo: 'sis', nivel: 2, seed,
      instruccion: 'Resuelve el sistema por sustitución.',
      enunciado: sistema(e1Tokens, ecXY(a, b, c)),
      formato: 'par',
      respuesta: par(x0, y0),
      pasos: [
        paso(`En la 1.ª ecuación, ${despejada} ya está despejada. Sustituimos su expresión en la 2.ª:`, sust),
        paso(`Resolvemos la ecuación de primer grado en ${otra}:`, [{ v: otra }, ' = ', num(sol0)]),
        paso(`Sustituimos ${otra} = ${num(sol0)} en la expresión de ${despejada}:`, [{ v: despejada }, ' = ', num(sol1)]),
        paso('Solución:', ['(', x, ', ', y, ') = (', num(x0), ', ', num(y0), ')']),
      ],
      errores: [
        err(x0 !== y0 ? par(y0, x0) : null, MSG_ORDEN),
        err(malDistrib && par(...malDistrib), 'Al sustituir, el coeficiente multiplica a toda la expresión entre paréntesis: a(my + k) = amy + ak.'),
        err(sinSolucion(), MSG_SIN),
      ],
      datos: { forma: 'sistema', filas },
    });
  });
}

// N3: método libre, coeficientes enteros.
function n3(rng, seed) {
  return reintentar(() => {
    const x0 = int(rng, -9, 9); const y0 = int(rng, -9, 9);
    const [e1, e2] = coeficientes(rng, x0, y0, 9);
    const [a1, b1, c1] = e1; const [a2, b2, c2] = e2;
    // Evitamos que sea casi trivial (dos coeficientes 1 iguales, etc.) un poco al azar.
    if (Math.abs(a1) === 1 && Math.abs(a2) === 1 && chance(rng, 0.6)) return null;
    const det = a1 * b2 - a2 * b1;
    const signoMal = resolverSistema([a1, b1, c1], [a2, b2, -c2]);
    const reduce = (k1, k2) => [...poly([[k1 * a1 - k2 * a2, 'x', 1]]), ' = ', num(k1 * c1 - k2 * c2)];
    return crearItem({
      tipo: 'sis', nivel: 3, seed,
      instruccion: 'Resuelve el sistema por el método que prefieras.',
      enunciado: sistema(ecXY(a1, b1, c1), ecXY(a2, b2, c2)),
      formato: 'par',
      respuesta: par(x0, y0),
      pasos: [
        paso(`Por reducción: multiplicamos la 1.ª ecuación por ${numP(b2)} y la 2.ª por ${numP(b1)} para igualar los coeficientes de y.`),
        paso('Restamos las ecuaciones: desaparece la y.', reduce(b2, b1)),
        paso('Despejamos x:', [x, ' = ', ...fracTok(F(b2 * c1 - b1 * c2, det))]),
        paso(`Sustituimos x = ${num(x0)} en la 1.ª ecuación y despejamos y:`, [...poly([[b1, 'y', 1]]), ' = ', num(c1), a1 * x0 >= 0 ? ' − ' : ' + ', String(Math.abs(a1 * x0)), '   →   ', y, ' = ', num(y0)]),
        paso('Solución (compruébala en la 2.ª ecuación):', ['(', x, ', ', y, ') = (', num(x0), ', ', num(y0), ')']),
      ],
      errores: [
        err(x0 !== y0 ? par(y0, x0) : null, MSG_ORDEN),
        err(signoMal && par(...signoMal), 'Parece un error de signo al sumar o restar las ecuaciones: al restar, cambia el signo de todos los términos de la ecuación que restas, también el del término independiente.'),
        err(sinSolucion(), MSG_SIN),
      ],
      datos: { forma: 'sistema', filas: [e1, e2] },
    });
  });
}

