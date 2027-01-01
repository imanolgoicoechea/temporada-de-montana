// Repaso de la ruta 2 (Picu Pienzu): expresiones algebraicas (tipo `alg`).
// Solo dos niveles: valor numérico e identidades notables.

import { int, intNZ, intExcept, pick } from '../core/rng.js';
import { x, num, numP, poly } from '../core/tokens.js';
import { unica, err, paso, crearItem } from './common.js';

export function generar(nivel, rng, seed) {
  switch (nivel) {
    case 1: return n1(rng, seed);
    case 2: return n2(rng, seed);
    default: throw new Error(`alg: nivel ${nivel}`);
  }
}

// N1: valor numérico de un polinomio de grado 2.
function n1(rng, seed) {
  const a = intNZ(rng, -5, 5);
  const b = int(rng, -9, 9);
  const c = int(rng, -9, 9);
  const k = intExcept(rng, -4, 4, [0, 1]);
  const valor = a * k * k + b * k + c;
  const P = poly([[a, 'x', 2], [b, 'x', 1], [c]]);
  const terminos = [`${num(a)}·${numP(k)}²`];
  if (b) terminos.push(`${num(b)}·${numP(k)}`);
  if (c) terminos.push(num(c));
  return crearItem({
    tipo: 'alg', nivel: 1, seed,
    instruccion: `Calcula el valor numérico de P(x) para x = ${num(k)}.`,
    enunciado: ['P(', x, ') = ', ...P],
    formato: 'unica', etiquetas: [`P(${num(k)})`],
    respuesta: unica(valor),
    pasos: [
      paso('Sustituimos x por su valor, siempre entre paréntesis:', [terminos.join(' + ').replace(/\+ −/g, '− ')]),
      paso('Primero las potencias, después los productos y por último las sumas:', [`${num(a * k * k)}`, b ? ` ${b * k < 0 ? '−' : '+'} ${Math.abs(b * k)}` : '', c ? ` ${c < 0 ? '−' : '+'} ${Math.abs(c)}` : '']),
      paso('Resultado:', [`P(${num(k)}) = ${num(valor)}`]),
    ],
    errores: [
      err(k < 0 ? unica(-a * k * k + b * k + c) : null, `${numP(k)}² = ${k * k}: el cuadrado de un número negativo es positivo. Pon paréntesis al sustituir.`),
      err(b ? unica(a * k * k - b * k + c) : null, `Revisa el signo del término en x: ${num(b)}·${numP(k)} = ${num(b * k)}.`),
      err(unica(a * 2 * k + b * k + c), `x² no es 2x: ${numP(k)}² = ${numP(k)}·${numP(k)}.`),
    ],
    datos: { forma: 'valor', a, b, c, k },
  });
}

// N2: coeficiente de un término tras desarrollar una identidad notable.
function n2(rng, seed) {
  const a = int(rng, 1, 5);
  const b = int(rng, 1, 9);
  const caso = pick(rng, ['suma', 'resta', 'sumaDif']);
  const ax = poly([[a, 'x', 1]]);
  let expr; let desarrollo; let pregunta; let correcta; let errores;
  if (caso === 'suma' || caso === 'resta') {
    const s = caso === 'suma' ? 1 : -1;
    expr = ['(', ...ax, s > 0 ? ' + ' : ' − ', String(b), ')²'];
    desarrollo = poly([[a * a, 'x', 2], [2 * a * b * s, 'x', 1], [b * b]]);
    const queX2 = pick(rng, [false, false, true]);
    if (queX2 && a > 1) {
      pregunta = 'x²';
      correcta = a * a;
      errores = [err(unica(a), `(${a}x)² = ${a * a}x²: el coeficiente también se eleva al cuadrado.`), err(unica(2 * a), `(${a}x)² = ${a}x·${a}x = ${a * a}x², no ${2 * a}x².`)];
    } else {
      pregunta = 'x';
      correcta = 2 * a * b * s;
      errores = [
        err(unica(a * b * s), `Te falta multiplicar por 2: el doble producto es 2·${a}x·${b}.`),
        err(unica(0), `(a ${s > 0 ? '+' : '−'} b)² no es a² + b²: falta el doble producto ${s > 0 ? '+' : '−'}2ab.`),
        err(unica(-2 * a * b * s), s > 0 ? 'En el cuadrado de una suma, el doble producto es positivo.' : 'En el cuadrado de una diferencia, el doble producto es negativo: (a − b)² = a² − 2ab + b².'),
      ];
    }
  } else {
    expr = ['(', ...ax, ' + ', String(b), ')(', ...ax, ' − ', String(b), ')'];
    desarrollo = poly([[a * a, 'x', 2], [-b * b]]);
    pregunta = 'término independiente';
    correcta = -b * b;
    errores = [
      err(unica(b * b), 'Suma por diferencia: (a + b)(a − b) = a² − b². El término independiente es negativo.'),
      err(unica(-2 * b), `${b}² = ${b}·${b} = ${b * b}, no ${2 * b}.`),
    ];
  }
  const texto = pregunta === 'término independiente' ? 'el término independiente' : `el coeficiente de ${pregunta}`;
  return crearItem({
    tipo: 'alg', nivel: 2, seed,
    instruccion: `Desarrolla la expresión y escribe ${texto}.`,
    enunciado: expr,
    formato: 'unica', etiquetas: ['Coeficiente'],
    respuesta: unica(correcta),
    pasos: [
      paso(caso === 'sumaDif' ? 'Suma por diferencia: (a + b)(a − b) = a² − b².' : caso === 'suma' ? 'Cuadrado de una suma: (a + b)² = a² + 2ab + b².' : 'Cuadrado de una diferencia: (a − b)² = a² − 2ab + b².'),
      paso('Desarrollamos:', [...expr, ' = ', ...desarrollo]),
      paso(`Por tanto, ${texto} es ${num(correcta)}.`),
    ],
    errores,
    datos: { forma: 'identidad', caso, a, b, pregunta },
  });
}
