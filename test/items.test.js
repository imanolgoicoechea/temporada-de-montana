// Para cada tipo y nivel se generan 2000 ejercicios con semillas distintas y se
// comprueba, con aritmética exacta y de forma independiente al generador, que la
// respuesta guardada resuelve el enunciado.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS, generarItem } from '../js/items/index.js';
import { F, add, sub, mul, div, eq, cmp } from '../js/core/fraction.js';
import { iguales } from '../js/core/answer.js';
import { aTexto, aVoz } from '../js/core/tokens.js';

const N = 2000;

const evalCuad = (a, b, c, r) => add(add(mul(a, mul(r, r)), mul(b, r)), c);
const discriminante = (a, b, c) => b * b - 4 * a * c;

function verificar(item) {
  const d = item.datos;
  const R = item.respuesta;
  const sol = R.valor;
  switch (d.forma) {
    case 'x+a=b': return eq(add(sol, d.a), d.b);
    case 'ax+b=c': return eq(add(mul(d.a, sol), d.b), d.c);
    case 'a(x+b)+c=d(x+e)+f':
      return eq(add(mul(d.a, add(sol, d.b)), d.c), add(mul(d.d, add(sol, d.e)), d.f));
    case 'fracciones': {
      const t1 = div(add(sol, d.a), d.p);
      const t2 = div(add(sol, d.b), d.q);
      return d.formaB ? eq(t1, add(t2, d.c)) : eq(add(t1, mul(d.s, t2)), d.c);
    }
    case 'lineal': return eq(add(mul(d.m1, sol), d.k1), add(mul(d.m2, sol), d.k2));
    case 'recorrido': return eq(add(add(div(sol, d.p), div(sol, d.q)), d.K), sol);
    case 'cuadratica': {
      const D = discriminante(d.a, d.b, d.c);
      if (D < 0) return R.formato === 'sin_solucion';
      if (R.formato !== 'dos_raices') return false;
      const n = D === 0 ? 1 : 2;
      return new Set(sol.map((r) => `${r.n}/${r.d}`)).size === n && sol.every((r) => evalCuad(d.a, d.b, d.c, r).n === 0);
    }
    case 'x(x+p)=k':
      return sol.length === 2 && sol.every((r) => eq(mul(r, add(r, d.p)), d.k));
    case '(x+m)(x+n)=k':
      return sol.length === 2 && sol.every((r) => eq(mul(add(r, d.m), add(r, d.n)), d.k));
    case 'cuadratica-unica':
      return evalCuad(d.a, d.b, d.c, sol).n === 0 && cmp(sol, 0) > 0;
    case 'sistema-par': {
      const cumple = (e) => e[0] * d.p + e[1] * d.q === e[2];
      return sol === (cumple(d.e1) && cumple(d.e2) ? 'si' : 'no');
    }
    case 'sistema': {
      const [f1, f2] = d.filas;
      const det = sub(mul(f1[0], f2[1]), mul(f2[0], f1[1]));
      if (det.n === 0) return false;
      return d.filas.every((f) => eq(add(mul(f[0], sol[0]), mul(f[1], sol[1])), f[2]));
    }
    case 'valor': return eq(sol, d.a * d.k * d.k + d.b * d.k + d.c);
    case 'identidad': {
      const { a, b, caso, pregunta } = d;
      const coef = caso === 'suma' ? [a * a, 2 * a * b, b * b] : caso === 'resta' ? [a * a, -2 * a * b, b * b] : [a * a, 0, -b * b];
      const idx = pregunta === 'x²' ? 0 : pregunta === 'x' ? 1 : 2;
      return eq(sol, coef[idx]);
    }
    default:
      throw new Error(`Forma sin verificar: ${d.forma}`);
  }
}

function rangos(item) {
  const d = item.datos;
  const enR = (v, a, b) => v >= a && v <= b;
  if (item.tipo === 'ec1' && item.nivel <= 3 && !item.contexto) {
    if (!enR(item.respuesta.valor.n, -12, 12)) return 'solución fuera de [−12, 12]';
    if (item.nivel >= 2 && Math.abs(d.a) > 9) return '|a| > 9';
    if (d.d !== undefined && Math.abs(d.d) > 9) return '|d| > 9';
  }
  if (item.tipo === 'sis' && item.nivel === 3) {
    if (d.filas.some((f) => Math.abs(f[0]) > 9 || Math.abs(f[1]) > 9)) return 'coeficiente > 9';
    if (!item.respuesta.valor.every((q) => enR(q.n, -9, 9))) return 'solución fuera de rango';
  }
  if (item.tipo === 'ec2' && item.nivel === 3 && item.respuesta.formato === 'dos_raices' && !item.contexto) {
    if (!item.respuesta.valor.every((r) => r.d === 1 && enR(r.n, -9, 9))) return 'raíz no entera o fuera de [−9, 9]';
  }
  return null;
}

for (const [tipo, info] of Object.entries(TIPOS)) {
  for (let nivel = 1; nivel <= info.niveles; nivel++) {
    test(`${tipo} N${nivel}: ${N} ejercicios correctos y bien formados`, () => {
      let errTipicos = 0;
      for (let seed = 1; seed <= N; seed++) {
        const item = generarItem(tipo, nivel, seed * 7919);
        assert.equal(item.tipo, tipo);
        assert.equal(item.nivel, nivel);
        assert.ok(verificar(item), `respuesta incorrecta en ${item.id}: ${aTexto(item.enunciado)}`);
        const r = rangos(item);
        assert.equal(r, null, `${item.id}: ${r} (${aTexto(item.enunciado)})`);
        assert.ok(item.pasos.length >= 2 && item.pasos.length <= 7, `${item.id}: ${item.pasos.length} pasos`);
        const textos = [item.instruccion, aTexto(item.enunciado), aVoz(item.enunciado), ...item.pasos.map((p) => p.t + (p.e ? aTexto(p.e) : ''))].join(' ');
        assert.ok(!/NaN|undefined|null|\[object/.test(textos), `${item.id}: texto mal formado: ${textos}`);
        for (const e of item.erroresTipicos) {
          assert.ok(!iguales(e.respuesta, item.respuesta), `${item.id}: un error típico coincide con la respuesta`);
          assert.ok(e.mensaje && e.mensaje.length > 10);
        }
        errTipicos += item.erroresTipicos.length;
        // Reproducible: misma semilla, mismo ejercicio.
        if (seed % 200 === 0) assert.deepEqual(generarItem(tipo, nivel, seed * 7919), item);
      }
      assert.ok(errTipicos / N >= 1, `${tipo} N${nivel}: pocos errores típicos (${errTipicos / N} por ejercicio)`);
    });
  }
}

test('la respuesta no depende de la representación: 6/4 = 3/2', () => {
  assert.ok(eq(F(6, 4), F(3, 2)));
});
