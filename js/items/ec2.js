// Ecuaciones de segundo grado (tipo `ec2`).
// Se construyen desde las raíces: a(x − r1)(x − r2) = 0, desarrollado.

import { int, intNZ, intExcept, pick, chance } from '../core/rng.js';
import { sqrtExact, neg, add, div, mul, sub, F, gcd } from '../core/fraction.js';
import { x, num, numP, poly, frac, fracTok } from '../core/tokens.js';
import { raices, sinSolucion, err, paso, crearItem, reintentar } from './common.js';
import { ec2Parcela, ec2Tarjetas } from './contexts.js';

const INSTR = 'Resuelve la ecuación.';

export function generar(nivel, rng, seed) {
  switch (nivel) {
    case 1: return n1(rng, seed);
    case 2: return n2(rng, seed);
    case 3: return chance(rng, 0.15) ? ec2Parcela(rng, seed, 3) : n3(rng, seed);
    case 4: {
      const r = rng();
      if (r < 0.15) return ec2Tarjetas(rng, seed, 4);
      if (r < 0.25) return ec2Parcela(rng, seed, 4);
      return n4(rng, seed);
    }
    default: throw new Error(`ec2: nivel ${nivel}`);
  }
}

/** Raíces racionales de ax² + bx + c = 0 por la fórmula; null si Δ no es cuadrado perfecto. */
export function raicesFormula(a, b, c, { den = null, signoB = 1, disc = null } = {}) {
  const D = disc ?? b * b - 4 * a * c;
  if (D < 0) return null;
  const s = sqrtExact(F(D));
  if (!s) return null;
  const dd = den ?? 2 * a;
  const mb = F(-signoB * b);
  return [div(add(mb, s), dd), div(sub(mb, s), dd)];
}

/** Pasos de la fórmula general para ax² + bx + c = 0. */
function pasosFormula(a, b, c) {
  const D = b * b - 4 * a * c;
  const pasos = [
    paso(`Identificamos los coeficientes: a = ${num(a)}, b = ${num(b)}, c = ${num(c)}.`),
    paso('Calculamos el discriminante:', ['Δ = ', numP(b), '² − 4·', numP(a), '·', numP(c), ' = ', num(D)]),
  ];
  if (D < 0) {
    pasos.push(paso('El discriminante es negativo: no hay ningún número real cuya raíz cuadrada sea negativa. La ecuación no tiene solución real.'));
    return pasos;
  }
  const s = Math.round(Math.sqrt(D));
  pasos.push(paso('Aplicamos la fórmula:', [x, ' = ', frac([num(-b), ' ± ', D === 0 ? '0' : `√${D}`], [num(2 * a)]), ' = ', frac([num(-b), ' ± ', String(s)], [num(2 * a)])]));
  if (D === 0) {
    pasos.push(paso('Como Δ = 0, hay una única solución (solución doble):', [x, ' = ', ...fracTok(F(-b, 2 * a))]));
  } else {
    pasos.push(paso('Obtenemos las dos soluciones:', ['x₁ = ', ...fracTok(F(-b + s, 2 * a)), ',   x₂ = ', ...fracTok(F(-b - s, 2 * a))]));
  }
  return pasos;
}

/** Respuesta y errores típicos comunes para una ecuación ax² + bx + c = 0. */
function respuestaYErroresFormula(a, b, c) {
  const D = b * b - 4 * a * c;
  if (D < 0) {
    const falsas = raicesFormula(a, b, c, { disc: b * b + 4 * a * c });
    return {
      respuesta: sinSolucion(),
      errores: [falsas && err(raices(...falsas), 'Revisa el discriminante: es b² − 4ac. Aquí sale negativo, así que la ecuación no tiene solución real.')],
    };
  }
  const [r1, r2] = raicesFormula(a, b, c);
  const res = raices(r1, r2);
  const errores = [];
  const signo = raicesFormula(a, b, c, { signoB: -1 });
  if (signo) errores.push(err(raices(...signo), 'Cuidado con el signo de −b en la fórmula: si b es negativo, −b es positivo.'));
  if (a !== 1) {
    const mal2 = raicesFormula(a, b, c, { den: 2 });
    if (mal2) errores.push(err(raices(...mal2), 'En la fórmula se divide entre 2a, no solo entre 2.'));
  }
  const discMal = raicesFormula(a, b, c, { disc: b * b + 4 * a * c });
  if (discMal) errores.push(err(raices(...discMal), 'Revisa el discriminante: es b² − 4ac. Fíjate en los signos de a y de c.'));
  if (D > 0) {
    const msg = 'Si el discriminante es positivo, la ecuación tiene dos soluciones distintas: te falta una.';
    errores.push(err(raices(r1), msg), err(raices(r2), msg));
  }
  errores.push(err(sinSolucion(), `El discriminante vale ${num(D)}, que no es negativo: la ecuación sí tiene solución.`));
  return { respuesta: res, errores };
}

// N1: ax² = c (incluye casos sin solución real y raíces fraccionarias).
function n1(rng, seed) {
  return reintentar(() => {
    const sin = chance(rng, 0.2);
    let a; let r;
    if (!sin && chance(rng, 0.2)) {
      // Raíz fraccionaria: 4x² = 9 → x = ±3/2
      const q = pick(rng, [2, 3]);
      const p = intExcept(rng, 1, 7, [q, 2 * q, 3 * q]);
      if (gcd(p, q) !== 1) return null;
      a = q * q * (chance(rng, 0.3) ? -1 : 1);
      r = F(p, q);
    } else {
      a = intNZ(rng, -6, 6);
      r = F(int(rng, 1, 10));
    }
    const r2 = mul(r, r);
    let c = mul(a, r2);
    if (sin) c = neg(c);
    if (c.d !== 1 || Math.abs(c.n) > 200) return null;
    const cn = c.n;
    const forma0 = chance(rng, 0.6);
    const enunciado = forma0 ? [...poly([[a, 'x', 2]]), ' = ', num(cn)] : [...poly([[a, 'x', 2], [-cn]]), ' = 0'];
    const cociente = F(cn, a);
    const pasos = [];
    if (!forma0) pasos.push(paso('Pasamos el término independiente al otro miembro:', [...poly([[a, 'x', 2]]), ' = ', num(cn)]));
    pasos.push(paso('Despejamos x²:', [{ v: 'x', e: 2 }, ' = ', frac([num(cn)], [num(a)]), ' = ', ...fracTok(cociente)]));
    let respuesta; let errores;
    if (sin) {
      pasos.push(paso('Ningún número real al cuadrado da un resultado negativo: la ecuación no tiene solución real.'));
      respuesta = sinSolucion();
      const msg = 'Un número al cuadrado nunca es negativo: esta ecuación no tiene solución real.';
      errores = [err(raices(r, neg(r)), msg), err(raices(r), msg), err(raices(neg(r)), msg)];
    } else {
      pasos.push(paso('Hacemos la raíz cuadrada. Hay dos soluciones, una positiva y otra negativa:', [x, ' = ±', ...fracTok(r)]));
      respuesta = raices(r, neg(r));
      errores = [
        err(raices(r), 'Te falta la solución negativa: si x² = 9, x puede valer 3 o −3.'),
        err(raices(cociente, neg(cociente)), 'Has despejado x², pero falta hacer la raíz cuadrada.'),
        err(raices(cociente), 'Has despejado x², pero falta hacer la raíz cuadrada (y hay dos soluciones).'),
        err(sinSolucion(), 'x² es igual a un número positivo, así que sí hay solución: dos, una positiva y otra negativa.'),
      ];
    }
    return crearItem({
      tipo: 'ec2', nivel: 1, seed, instruccion: INSTR, enunciado, formato: 'dos_raices',
      respuesta, pasos, errores,
      datos: { forma: 'cuadratica', a, b: 0, c: -cn },
    });
  });
}

// N2: ax² + bx = 0 (incompleta: factor común).
function n2(rng, seed) {
  return reintentar(() => {
    let a = intNZ(rng, -9, 9);
    let s = F(intNZ(rng, -9, 9));
    if (chance(rng, 0.2)) {
      // raíz fraccionaria: a múltiplo del denominador
      const q = pick(rng, [2, 3]);
      const p = intNZ(rng, -7, 7);
      if (gcd(p, q) !== 1) return null;
      s = F(p, q);
      a = q * pick(rng, [1, 2, -1]);
    }
    const bq = mul(-a, s);
    if (bq.d !== 1 || Math.abs(bq.n) > 40) return null;
    const b = bq.n;
    const forma0 = chance(rng, 0.7);
    const enunciado = forma0 ? [...poly([[a, 'x', 2], [b, 'x', 1]]), ' = 0'] : [...poly([[a, 'x', 2]]), ' = ', ...poly([[-b, 'x', 1]])];
    const pasos = [];
    if (!forma0) pasos.push(paso('Igualamos a cero:', [...poly([[a, 'x', 2], [b, 'x', 1]]), ' = 0']));
    pasos.push(
      paso('Sacamos factor común x:', [x, '(', ...poly([[a, 'x', 1], [b]]), ') = 0']),
      paso('Si un producto vale 0, uno de los factores vale 0:', [x, ' = 0   o   ', ...poly([[a, 'x', 1], [b]]), ' = 0']),
      paso('Resolvemos la segunda:', ['x₁ = 0,   x₂ = ', ...fracTok(s)]),
    );
    return crearItem({
      tipo: 'ec2', nivel: 2, seed, instruccion: INSTR, enunciado, formato: 'dos_raices',
      respuesta: raices(0, s),
      pasos,
      errores: [
        err(raices(s), 'Si divides entre x pierdes la solución x = 0. Saca factor común en lugar de dividir.'),
        err(raices(0, neg(s)), 'Revisa el signo al despejar x en el segundo factor.'),
        err(raices(neg(s)), 'Te falta x = 0 y revisa el signo de la otra solución.'),
        err(raices(0), 'Hay otra solución: la del factor que queda dentro del paréntesis.'),
        err(sinSolucion(), 'Al sacar factor común, x = 0 siempre es solución de ax² + bx = 0.'),
      ],
      datos: { forma: 'cuadratica', a, b, c: 0 },
    });
  });
}

// N3: completas con raíces enteras (también con raíz doble o sin solución).
function n3(rng, seed) {
  return reintentar(() => {
    const u = rng();
    let a; let b; let c;
    if (u < 0.8) {
      a = pick(rng, [1, 1, 1, 1, -1, 2, 3]);
      const r1 = int(rng, -9, 9);
      const r2 = intExcept(rng, -9, 9, [r1]);
      b = -a * (r1 + r2);
      c = a * r1 * r2;
      if (c === 0 && b === 0) return null;
    } else if (u < 0.9) {
      a = pick(rng, [1, 1, 2]);
      const r = intNZ(rng, -7, 7);
      b = -2 * a * r;
      c = a * r * r;
    } else {
      a = 1;
      b = int(rng, -8, 8);
      c = Math.floor((b * b) / 4) + int(rng, 1, 8);
    }
    if (c === 0 || b === 0 || Math.abs(b) > 30 || Math.abs(c) > 90) return null; // las incompletas ya están en N1-N2
    const { respuesta, errores } = respuestaYErroresFormula(a, b, c);
    return crearItem({
      tipo: 'ec2', nivel: 3, seed, instruccion: INSTR,
      enunciado: [...poly([[a, 'x', 2], [b, 'x', 1], [c]]), ' = 0'],
      formato: 'dos_raices', respuesta, pasos: pasosFormula(a, b, c), errores,
      datos: { forma: 'cuadratica', a, b, c },
    });
  });
}

// N4: hay que desarrollar o reordenar antes de aplicar la fórmula, o las raíces son fraccionarias.
function n4(rng, seed) {
  return reintentar(() => {
    const variante = int(rng, 0, 2);
    if (variante === 2) {
      // (q1x − p1)(q2x − p2) desarrollado: raíces p1/q1 y p2/q2
      const q1 = pick(rng, [2, 3]);
      const p1 = intNZ(rng, -7, 7);
      if (gcd(p1, q1) !== 1) return null;
      const q2 = pick(rng, [1, 1, 2]);
      const p2 = intNZ(rng, -6, 6);
      if (q2 === 2 && gcd(p2, 2) !== 1) return null;
      const a = q1 * q2;
      const b = -(q1 * p2 + q2 * p1);
      const c = p1 * p2;
      if (b === 0 || Math.abs(b) > 30) return null;
      const { respuesta, errores } = respuestaYErroresFormula(a, b, c);
      return crearItem({
        tipo: 'ec2', nivel: 4, seed, instruccion: INSTR,
        enunciado: [...poly([[a, 'x', 2], [b, 'x', 1], [c]]), ' = 0'],
        formato: 'dos_raices', respuesta, pasos: pasosFormula(a, b, c), errores,
        datos: { forma: 'cuadratica', a, b, c },
      });
    }
    const r1 = int(rng, -8, 8);
    const r2 = intExcept(rng, -8, 8, [r1]);
    const S = r1 + r2;
    const P = r1 * r2;
    let enunciado; let pasoDesarrollo; let k; let raicesErrorProducto; let m; let n;
    if (variante === 0) {
      // x(x + p) = k  con p = −S, k = −P
      const p = -S;
      k = -P;
      if (p === 0 || k === 0) return null;
      enunciado = [x, '(', ...poly([[1, 'x', 1], [p]]), ') = ', num(k)];
      pasoDesarrollo = paso('Desarrollamos el producto:', [...poly([[1, 'x', 2], [p, 'x', 1]]), ' = ', num(k)]);
      raicesErrorProducto = [k, k - p];
    } else {
      // (x + m)(x + n) = k con m + n = −S y m·n − k = P
      m = intNZ(rng, -6, 6);
      n = -S - m;
      k = m * n - P;
      if (n === 0 || k === 0 || m === n) return null;
      enunciado = ['(', ...poly([[1, 'x', 1], [m]]), ')(', ...poly([[1, 'x', 1], [n]]), ') = ', num(k)];
      pasoDesarrollo = paso('Desarrollamos el producto:', [...poly([[1, 'x', 2], [m, 'x', 1], [n, 'x', 1], [m * n]]), ' = ', num(k)]);
      raicesErrorProducto = [k - m, k - n];
    }
    const a = 1;
    const b = -S;
    const c = P;
    if (b === 0 && c === 0) return null;
    const { respuesta, errores } = respuestaYErroresFormula(a, b, c);
    errores.unshift(err(raices(...raicesErrorProducto), `Que un producto valga ${num(k)} no significa que cada factor valga ${num(k)}. Eso solo funciona cuando el producto es 0: desarrolla e iguala a cero.`));
    if (variante === 0) errores.unshift(err(raices(0, S), 'Antes de sacar factor común o aplicar la fórmula, la ecuación tiene que estar igualada a cero.'));
    else errores.unshift(err(raices(-m, -n), 'Antes de usar «producto igual a cero», la ecuación tiene que estar igualada a cero.'));
    return crearItem({
      tipo: 'ec2', nivel: 4, seed, instruccion: INSTR, enunciado, formato: 'dos_raices',
      respuesta,
      pasos: [pasoDesarrollo, paso('Igualamos a cero:', [...poly([[a, 'x', 2], [b, 'x', 1], [c]]), ' = 0']), ...pasosFormula(a, b, c)],
      errores,
      datos: variante === 0 ? { forma: 'x(x+p)=k', p: -S, k } : { forma: '(x+m)(x+n)=k', m, n, k },
    });
  });
}
