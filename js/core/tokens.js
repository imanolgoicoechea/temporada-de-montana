// Representación de expresiones matemáticas como lista de tokens.
// La interfaz los pinta con HTML/CSS propio (fracciones apiladas, superíndices)
// y `aVoz` los convierte en texto para la lectura en voz alta.
//
// Tipos de token:
//   'texto'                    texto literal (números, signos, palabras)
//   { v: 'x' }                 variable (se pinta en cursiva)
//   { v: 'x', e: 2 }           variable elevada a un exponente
//   { f: [...], d: [...] }     fracción con numerador y denominador (listas de tokens)
//   { br: true }               salto de línea (p. ej., entre las ecuaciones de un sistema)

import { F, toString as fstr } from './fraction.js';

export const MENOS = '−';

/** Número entero con signo menos tipográfico. */
export const num = (k) => (k < 0 ? `${MENOS}${Math.abs(k)}` : String(k));

/** Número entre paréntesis si es negativo: 2·(−3). */
export const numP = (k) => (k < 0 ? `(${num(k)})` : String(k));

export const x = { v: 'x' };
export const y = { v: 'y' };
export const v = (name, e) => (e && e !== 1 ? { v: name, e } : { v: name });
export const br = { br: true };
export const frac = (n, d) => ({ f: [].concat(n), d: [].concat(d) });

/** Una fracción (valor) como tokens: entero → texto; si no, fracción apilada. */
export function fracTok(a) {
  const q = F(a);
  if (q.d === 1) return [num(q.n)];
  const t = frac([String(Math.abs(q.n))], [String(q.d)]);
  return q.n < 0 ? [MENOS, t] : [t];
}

/** Como fracTok, pero entre paréntesis si es negativa (para sustituir). */
export function fracTokP(a) {
  const q = F(a);
  return q.n < 0 ? ['(', ...fracTok(q), ')'] : fracTok(q);
}

/**
 * Polinomio a partir de términos [coef, variable, exponente].
 * Omite coeficientes nulos, oculta el 1 delante de una variable y pone bien los signos.
 * poly([[3,'x',2],[-1,'x',1],[5]]) → 3x² − x + 5
 */
export function poly(terms) {
  const out = [];
  for (const [c, name, e] of terms) {
    if (c === 0) continue;
    const first = out.length === 0;
    const abs = Math.abs(c);
    if (first) { if (c < 0) out.push(MENOS); } else out.push(c < 0 ? ` ${MENOS} ` : ' + ');
    if (name) {
      if (abs !== 1) out.push(String(abs));
      out.push(v(name, e));
    } else out.push(String(abs));
  }
  if (out.length === 0) out.push('0');
  return out;
}

/** Texto plano (para comparar enunciados o depurar). */
export function aTexto(tokens) {
  let s = '';
  for (const t of tokens) {
    if (typeof t === 'string') s += t;
    else if (t.br) s += ' ; ';
    else if (t.f) s += `(${aTexto(t.f)})/(${aTexto(t.d)})`;
    else if (t.v) s += t.e ? `${t.v}^${t.e}` : t.v;
  }
  return s;
}

const POTENCIAS = { 2: 'al cuadrado', 3: 'al cubo' };

/** Texto para la síntesis de voz en español: «x al cuadrado menos 4 igual a 0». */
export function aVoz(tokens) {
  let s = '';
  for (const t of tokens) {
    if (typeof t === 'string') {
      s += t
        .replace(/−/g, ' menos ')
        .replace(/\+/g, ' más ')
        .replace(/=/g, ' igual a ')
        .replace(/·/g, ' por ')
        .replace(/\(/g, ' abre paréntesis ')
        .replace(/\)/g, ' cierra paréntesis ')
        .replace(/₁/g, ' sub uno ')
        .replace(/₂/g, ' sub dos ')
        .replace(/²/g, ' al cuadrado ')
        .replace(/±/g, ' más menos ')
        .replace(/√/g, ' raíz de ');
    } else if (t.br) s += '. ';
    else if (t.f) {
      const n = aVoz(t.f).trim();
      const d = aVoz(t.d).trim();
      const simple = t.f.length === 1 && typeof t.f[0] === 'string';
      s += simple ? ` ${n} entre ${d} ` : ` ${n}, todo ello entre ${d}, `;
    } else if (t.v) s += ` ${t.v} ${t.e ? POTENCIAS[t.e] || `elevado a ${t.e}` : ''} `;
  }
  return s.replace(/\s+/g, ' ').trim();
}

/** Valor como texto plano corto ("−3/4"), útil en mensajes. */
export const fs = fstr;
