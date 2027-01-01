// Aritmética racional exacta con enteros de JavaScript.
// Una fracción es un objeto plano { n, d } con d > 0 y mcd(|n|, d) = 1.
// Al ser objetos planos, se pueden guardar en JSON sin conversión.

export function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

/** Crea una fracción normalizada (signo en el numerador, reducida). */
export function F(n, d = 1) {
  if (typeof n === 'object' && n !== null) return F(n.n, n.d);
  if (!Number.isInteger(n) || !Number.isInteger(d)) {
    throw new TypeError(`F: se esperaban enteros (${n}, ${d})`);
  }
  if (d === 0) throw new RangeError('F: denominador 0');
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  // `+ 0` evita el −0 de JavaScript en el numerador.
  return { n: n / g + 0, d: d / g };
}

const toF = (x) => (typeof x === 'number' ? F(x) : x);

export const add = (a, b) => { a = toF(a); b = toF(b); return F(a.n * b.d + b.n * a.d, a.d * b.d); };
export const sub = (a, b) => { a = toF(a); b = toF(b); return F(a.n * b.d - b.n * a.d, a.d * b.d); };
export const mul = (a, b) => { a = toF(a); b = toF(b); return F(a.n * b.n, a.d * b.d); };
export const div = (a, b) => {
  a = toF(a); b = toF(b);
  if (b.n === 0) throw new RangeError('div: división entre 0');
  return F(a.n * b.d, a.d * b.n);
};
export const neg = (a) => { a = toF(a); return F(-a.n, a.d); };
export const eq = (a, b) => { a = toF(a); b = toF(b); return a.n === b.n && a.d === b.d; };
export const cmp = (a, b) => { a = toF(a); b = toF(b); return Math.sign(a.n * b.d - b.n * a.d); };
export const isInt = (a) => toF(a).d === 1;
export const isZero = (a) => toF(a).n === 0;
export const toNumber = (a) => { a = toF(a); return a.n / a.d; };

/** Raíz cuadrada exacta si la fracción es un cuadrado perfecto; si no, null. */
export function sqrtExact(a) {
  a = toF(a);
  if (a.n < 0) return null;
  const rn = Math.round(Math.sqrt(a.n));
  const rd = Math.round(Math.sqrt(a.d));
  return rn * rn === a.n && rd * rd === a.d ? F(rn, rd) : null;
}

/** Texto para mostrar: "−3/4", "5". Usa el signo menos tipográfico. */
export function toString(a) {
  a = toF(a);
  const s = a.n < 0 ? '−' : '';
  const n = Math.abs(a.n);
  return a.d === 1 ? `${s}${n}` : `${s}${n}/${a.d}`;
}

/** Expresión decimal exacta si existe (denominador 2^a·5^b), con coma. */
export function toDecimalString(a) {
  a = toF(a);
  let d = a.d;
  let k = 0;
  while (d % 2 === 0) { d /= 2; k++; }
  let k5 = 0;
  while (d % 5 === 0) { d /= 5; k5++; }
  if (d !== 1) return null;
  const digits = Math.max(k, k5);
  const s = (Math.abs(a.n) / a.d).toFixed(digits).replace('.', ',');
  return (a.n < 0 ? '−' : '') + s;
}
