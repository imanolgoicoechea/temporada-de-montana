import { test } from 'node:test';
import assert from 'node:assert/strict';
import { F, add, sub, mul, div, eq, sqrtExact, toString, toDecimalString } from '../js/core/fraction.js';
import { parseNumero, leerRespuesta, iguales, corregir } from '../js/core/answer.js';
import { mulberry32, int } from '../js/core/rng.js';
import { poly, aTexto, aVoz, frac, x } from '../js/core/tokens.js';

test('fracciones: normalización y operaciones', () => {
  assert.deepEqual(F(6, -4), { n: -3, d: 2 });
  assert.deepEqual(F(0, -5), { n: 0, d: 1 });
  assert.ok(eq(add(F(1, 2), F(1, 3)), F(5, 6)));
  assert.ok(eq(sub(1, F(1, 4)), F(3, 4)));
  assert.ok(eq(mul(F(2, 3), F(9, 4)), F(3, 2)));
  assert.ok(eq(div(F(1, 2), F(-1, 4)), F(-2)));
  assert.throws(() => div(1, 0));
  assert.deepEqual(sqrtExact(F(9, 4)), { n: 3, d: 2 });
  assert.equal(sqrtExact(F(2)), null);
  assert.equal(toString(F(-3, 4)), '−3/4');
  assert.equal(toDecimalString(F(5, 2)), '2,5');
  assert.equal(toDecimalString(F(1, 3)), null);
});

test('parseNumero: enteros, fracciones y decimales', () => {
  assert.deepEqual(parseNumero('−3'), F(-3));
  assert.deepEqual(parseNumero(' +7 '), F(7));
  assert.deepEqual(parseNumero('6/4'), F(3, 2));
  assert.deepEqual(parseNumero('-6/-4'), F(3, 2));
  assert.deepEqual(parseNumero('2,5'), F(5, 2));
  assert.deepEqual(parseNumero('-0.25'), F(-1, 4));
  assert.deepEqual(parseNumero(',5'), F(1, 2));
  for (const malo of ['', 'abc', '3/0', '2,,5', '1/2/3', '--3', 'x']) {
    assert.equal(parseNumero(malo), null, malo);
  }
});

test('leerRespuesta y corregir', () => {
  const item = {
    respuesta: { formato: 'dos_raices', valor: [F(3), F(-3)] },
    erroresTipicos: [{ respuesta: { formato: 'dos_raices', valor: [F(3)] }, mensaje: 'Falta la raíz negativa' }],
  };
  const r1 = leerRespuesta('dos_raices', { campos: ['-3', '3'] });
  assert.ok(corregir(item, r1.respuesta).correcto);
  const r2 = leerRespuesta('dos_raices', { campos: ['3', ''] });
  assert.equal(corregir(item, r2.respuesta).mensaje, 'Falta la raíz negativa');
  const r3 = leerRespuesta('dos_raices', { campos: ['3', '6/2'] });
  assert.equal(corregir(item, r3.respuesta).correcto, false);
  assert.equal(leerRespuesta('unica', { campos: ['dos'] }).ok, false);
  assert.ok(iguales({ formato: 'sin_solucion' }, leerRespuesta('par', { campos: [], sinSolucion: true }).respuesta));
  assert.ok(iguales(
    { formato: 'par', valor: [F(1, 2), F(-2)] },
    leerRespuesta('par', { campos: ['0,5', '−4/2'] }).respuesta,
  ));
  // La raíz doble se acepta escrita una vez o dos veces.
  const doble = { respuesta: { formato: 'dos_raices', valor: [F(2)] } };
  assert.ok(corregir(doble, leerRespuesta('dos_raices', { campos: ['2', '2'] }).respuesta).correcto);
  assert.ok(corregir(doble, leerRespuesta('dos_raices', { campos: ['2', ''], doble: true }).respuesta).correcto);
});

test('rng reproducible', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 100; i++) assert.equal(int(a, -5, 5), int(b, -5, 5));
});

test('tokens: polinomios y voz', () => {
  assert.equal(aTexto(poly([[3, 'x', 2], [-1, 'x', 1], [5]])), '3x^2 − x + 5');
  assert.equal(aTexto(poly([[-1, 'x', 2], [0, 'x', 1], [-4]])), '−x^2 − 4');
  assert.equal(aVoz([...poly([[1, 'x', 2], [-4]]), ' = 0']), 'x al cuadrado menos 4 igual a 0');
  assert.equal(aVoz([frac([x, ' + 1'], '3')]), 'x más 1, todo ello entre 3,');
});
