// Ecuaciones de primer grado (tipo `ec1`).
// Todos los ejercicios se construyen desde la solución: primero se elige x
// y después se calculan los coeficientes, para que el resultado sea exacto.

import { int, intNZ, intExcept, pick, chance } from '../core/rng.js';
import { lcm } from '../core/fraction.js';
import { x, num, poly, frac } from '../core/tokens.js';
import {
  F, resolverLineal, unica, err, paso, igualA, crearItem, reintentar,
} from './common.js';
import { ec1Autobus, ec1Recorrido } from './contexts.js';

const INSTR = 'Resuelve la ecuación.';
const MSG_SIGNO = 'Cuidado con el signo: lo que está sumando en un miembro pasa restando al otro, y al revés.';

export function generar(nivel, rng, seed) {
  switch (nivel) {
    case 1: return n1(rng, seed);
    case 2: return n2(rng, seed);
    case 3: return chance(rng, 0.25) ? ec1Autobus(rng, seed, 3) : n3(rng, seed);
    case 4: return chance(rng, 0.25) ? ec1Recorrido(rng, seed, 4) : n4(rng, seed);
    default: throw new Error(`ec1: nivel ${nivel}`);
  }
}

// N1: x + a = b
function n1(rng, seed) {
  const sol = int(rng, -12, 12);
  const a = intNZ(rng, -12, 12);
  const b = sol + a;
  const delante = a > 0 && chance(rng, 0.3); // forma «a + x = b»
  const enunciado = delante ? [String(a), ' + ', x, ' = ', num(b)] : [...poly([[1, 'x', 1], [a]]), ' = ', num(b)];
  const verbo = a > 0 ? 'está sumando, pasa restando' : 'está restando, pasa sumando';
  return crearItem({
    tipo: 'ec1', nivel: 1, seed, instruccion: INSTR, enunciado, formato: 'unica',
    respuesta: unica(sol),
    pasos: [
      paso(`El ${num(Math.abs(a))} ${verbo} al otro miembro:`, [x, ' = ', num(b), a > 0 ? ' − ' : ' + ', String(Math.abs(a))]),
      paso('Operamos:', igualA('x', sol)),
    ],
    errores: [err(unica(b + a), MSG_SIGNO)],
    datos: { forma: 'x+a=b', a, b },
  });
}

// N2: ax + b = c
function n2(rng, seed) {
  const sol = int(rng, -12, 12);
  const a = intExcept(rng, -9, 9, [0, 1]);
  const b = intNZ(rng, -15, 15);
  const c = a * sol + b;
  const izq = poly([[a, 'x', 1], [b]]);
  const forma = int(rng, 0, 2);
  const enunciado =
    forma === 0 ? [...izq, ' = ', num(c)]
      : forma === 1 ? [num(c), ' = ', ...izq]
        : [...poly([[b], [a, 'x', 1]]), ' = ', num(c)];
  const k = c - b;
  return crearItem({
    tipo: 'ec1', nivel: 2, seed, instruccion: INSTR, enunciado, formato: 'unica',
    respuesta: unica(sol),
    pasos: [
      paso(`Pasamos el ${num(b)} al otro miembro cambiando de signo:`, [...poly([[a, 'x', 1]]), ' = ', num(c), b > 0 ? ' − ' : ' + ', String(Math.abs(b))]),
      paso('Operamos:', [...poly([[a, 'x', 1]]), ' = ', num(k)]),
      paso(`El ${num(a)} está multiplicando a x: pasa dividiendo.`, [x, ' = ', frac([num(k)], [num(a)])]),
      paso('Simplificamos:', igualA('x', F(k, a))),
    ],
    errores: [
      err(unica(F(c + b, a)), MSG_SIGNO),
      err(unica(k - a), `El ${num(a)} multiplica a x, así que pasa al otro miembro dividiendo, no restando.`),
      err(unica(F(k, -a)), 'Revisa el signo al dividir: el número pasa dividiendo con su mismo signo.'),
      err(unica(k * a), 'Si un número multiplica a x, pasa dividiendo (no multiplicando).'),
    ],
    datos: { forma: 'ax+b=c', a, b, c },
  });
}

// N3: a(x + b) + c = d(x + e) + f, con paréntesis en ambos miembros.
function n3(rng, seed) {
  return reintentar(() => {
    const sol = int(rng, -10, 10);
    const a = pick(rng, [-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]);
    const d = intExcept(rng, -6, 6, [0, 1, -1, a]);
    const b = intNZ(rng, -9, 9);
    const e = intNZ(rng, -9, 9);
    const c = chance(rng, 0.5) ? intNZ(rng, -12, 12) : 0;
    const f = a * (sol + b) + c - d * (sol + e);
    if (Math.abs(f) > 30) return null;

    const lado = (k, h, extra) => [
      ...(k === -1 ? ['−'] : k === 1 ? [] : [num(k)]),
      '(', ...poly([[1, 'x', 1], [h]]), ')',
      ...(extra ? [extra > 0 ? ' + ' : ' − ', String(Math.abs(extra))] : []),
    ];
    const enunciado = [...lado(a, b, c), ' = ', ...lado(d, e, f)];
    const K1 = a * b + c;
    const K2 = d * e + f;
    const m = a - d;
    const K = K2 - K1;
    const sinParIzq = c ? [[a, 'x', 1], [a * b], [c]] : [[a, 'x', 1], [a * b]];
    const sinParDer = f ? [[d, 'x', 1], [d * e], [f]] : [[d, 'x', 1], [d * e]];
    return crearItem({
      tipo: 'ec1', nivel: 3, seed, instruccion: INSTR, enunciado, formato: 'unica',
      respuesta: unica(sol),
      pasos: [
        paso('Quitamos los paréntesis (propiedad distributiva):', [...poly(sinParIzq), ' = ', ...poly(sinParDer)]),
        paso('Reducimos cada miembro:', [...poly([[a, 'x', 1], [K1]]), ' = ', ...poly([[d, 'x', 1], [K2]])]),
        paso('Pasamos las x a un miembro y los números al otro:', [...poly([[a, 'x', 1], [-d, 'x', 1]]), ' = ', ...poly([[K2], [-K1]])]),
        paso('Operamos:', [...poly([[m, 'x', 1]]), ' = ', num(K)]),
        paso('Despejamos x:', igualA('x', F(K, m))),
      ],
      errores: [
        err(unica(resolverLineal(a, b + c, d, e + f)), 'Al quitar un paréntesis hay que multiplicar el número de fuera por todos los términos de dentro.'),
        err(unica(F(K2 + K1, m)), MSG_SIGNO),
        err(a + d !== 0 ? unica(F(K, a + d)) : null, `Al pasar ${num(d)}x al primer miembro cambia de signo: queda ${num(a)}x − (${num(d)}x).`),
      ],
      datos: { forma: 'a(x+b)+c=d(x+e)+f', a, b, c, d, e, f },
    });
  });
}

// N4: ecuaciones con denominadores (hay que multiplicar por el m.c.m.).
function n4(rng, seed) {
  return reintentar(() => {
    const sol = int(rng, -12, 12);
    const p = pick(rng, [2, 3, 4, 5, 6]);
    const q = intExcept(rng, 2, 6, [p]);
    const a = int(rng, -9, 9);
    const b = intNZ(rng, -9, 9);
    const formaB = chance(rng, 0.4); // (x+a)/p = (x+b)/q + c
    const s = formaB ? -1 : (chance(rng, 0.5) ? 1 : -1);
    // c = (x+a)/p + s(x+b)/q tiene que ser entero.
    const cq = F((sol + a) * q + s * (sol + b) * p, p * q);
    if (cq.d !== 1) return null;
    const c = cq.n;
    if (formaB && c === 0) return null;
    const m = lcm(p, q);
    const mp = m / p;
    const mq = m / q;
    const A = mp + s * mq; // coeficiente de x tras multiplicar por m
    if (A === 0) return null;

    const n1t = poly([[1, 'x', 1], [a]]);
    const n2t = poly([[1, 'x', 1], [b]]);
    const enunciado = formaB
      ? [frac(n1t, String(p)), ' = ', frac(n2t, String(q)), c > 0 ? ' + ' : ' − ', String(Math.abs(c))]
      : [frac(n1t, String(p)), s > 0 ? ' + ' : ' − ', frac(n2t, String(q)), ' = ', num(c)];

    const k = m * c - mp * a - s * mq * b;
    const paren = (coef, t) => [...(coef === 1 ? [] : [String(coef)]), '(', ...t, ')'];
    const pasos = formaB
      ? [
        paso(`Multiplicamos todos los términos por m.c.m.(${p}, ${q}) = ${m}:`, [...paren(mp, n1t), ' = ', ...paren(mq, n2t), c > 0 ? ' + ' : ' − ', String(Math.abs(m * c))]),
        paso('Quitamos paréntesis:', [...poly([[mp, 'x', 1], [mp * a]]), ' = ', ...poly([[mq, 'x', 1], [mq * b], [m * c]])]),
        paso('Agrupamos:', [...poly([[A, 'x', 1]]), ' = ', num(k)]),
        A !== 1 ? paso('Despejamos x:', igualA('x', F(k, A))) : null,
      ].filter(Boolean)
      : [
        paso(`Multiplicamos todos los términos por m.c.m.(${p}, ${q}) = ${m}:`, [...paren(mp, n1t), s > 0 ? ' + ' : ' − ', ...paren(mq, n2t), ' = ', num(m * c)]),
        paso('Quitamos paréntesis (cuidado con el signo delante del paréntesis):', [...poly([[mp, 'x', 1], [mp * a], [s * mq, 'x', 1], [s * mq * b]]), ' = ', num(m * c)]),
        paso('Agrupamos:', [...poly([[A, 'x', 1]]), ' = ', num(k)]),
        A !== 1 ? paso('Despejamos x:', igualA('x', F(k, A))) : null,
      ].filter(Boolean);

    return crearItem({
      tipo: 'ec1', nivel: 4, seed, instruccion: INSTR, enunciado, formato: 'unica',
      respuesta: unica(sol),
      pasos,
      errores: [
        // No multiplicar por el m.c.m. el término sin denominador.
        err(unica(F(c - mp * a - s * mq * b, A)), 'Hay que multiplicar por el m.c.m. todos los términos, también los que no tienen denominador.'),
        // Signo menos delante de la fracción aplicado solo al primer término del numerador.
        err(s < 0 && !formaB ? unica(F(m * c - mp * a + s * mq * b, A)) : null, `El signo menos delante de una fracción afecta a todo el numerador: −(x ${b > 0 ? '+' : '−'} ${Math.abs(b)}) = −x ${b > 0 ? '−' : '+'} ${Math.abs(b)}.`),
        err(mp - s * mq !== 0 ? unica(F(k, mp - s * mq)) : null, 'Revisa los signos al agrupar los términos en x.'),
      ],
      datos: { forma: 'fracciones', p, q, a, b, s, c, formaB },
    });
  });
}

