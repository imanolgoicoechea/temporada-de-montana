import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  codificarResumen, decodificarResumen, codificarProgreso, decodificarProgreso, datosResumen, crc8,
} from '../js/core/codec.js';
import { añadirCodigos, ultimos, avisos, travesia, csv } from '../js/core/teacher.js';
import * as Store from '../js/store.js';
import { mulberry32, int } from '../js/core/rng.js';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const ALF = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function datosAleatorios(rng) {
  const tipos = {};
  for (const t of ['ec1', 'ec2', 'sis', 'alg']) tipos[t] = { tramo: int(rng, 0, 3), nivel: int(rng, 0, 4) };
  return {
    grupo: 'ABCD'[int(rng, 0, 3)],
    lista: int(rng, 1, 40),
    semana: `2026-W${String(int(rng, 1, 52)).padStart(2, '0')}`,
    sesionesTotales: int(rng, 0, 511),
    sesionesSemana: int(rng, 0, 15),
    racha: int(rng, 0, 63),
    mejorSemana: int(rng, 0, 15),
    tipos,
    acierto: rng() < 0.1 ? null : 5 * int(rng, 0, 20),
    metros: 100 * int(rng, 0, 1023),
  };
}

test('código de resumen: ≤ 25 caracteres e ida y vuelta sin pérdidas', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 3000; i++) {
    const d = datosAleatorios(rng);
    const c = codificarResumen(d);
    assert.ok(c.length <= 25, c);
    assert.match(c, /^TM1-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    const r = decodificarResumen(c, '2026-11-15');
    assert.ok(r.ok, r.error);
    assert.deepEqual(r.datos, d);
  }
});

test('código de resumen: el CRC detecta cualquier carácter cambiado', () => {
  const rng = mulberry32(11);
  for (let i = 0; i < 200; i++) {
    const c = codificarResumen(datosAleatorios(rng));
    const cuerpo = c.slice(4).replace(/-/g, '');
    for (let p = 0; p < cuerpo.length; p++) {
      for (const ch of ALF) {
        if (ch === cuerpo[p]) continue;
        const malo = cuerpo.slice(0, p) + ch + cuerpo.slice(p + 1);
        assert.equal(decodificarResumen(`TM1${malo}`, '2026-11-15').ok, false, `${c} → ${malo}`);
      }
    }
  }
});

test('código de resumen: tolera minúsculas, espacios, O/0 e I/L/1', () => {
  const d = datosAleatorios(mulberry32(3));
  const c = codificarResumen(d);
  const sucio = ` ${c.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l')} `;
  assert.deepEqual(decodificarResumen(sucio, '2026-11-15').datos, d);
  assert.equal(decodificarResumen('hola', '2026-11-15').ok, false);
  assert.equal(crc8([0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39]), 0xf4); // valor de referencia CRC-8/SMBUS
});

test('código de resumen: año correcto al cambiar de curso', () => {
  const d = { ...datosAleatorios(mulberry32(5)), semana: '2026-W51' };
  assert.equal(decodificarResumen(codificarResumen(d), '2027-01-12').datos.semana, '2026-W51');
});

test('datos del resumen a partir de un estado (sin nombre)', () => {
  const e = Store.estadoInicial(config, { grupo: 'B', lista: 12 }, '2026-10-19');
  const d = datosResumen(e, '2026-10-19', config);
  assert.equal(d.grupo, 'B');
  assert.equal(d.lista, 12);
  assert.equal(d.tipos.ec1.tramo, 1, 'ec1 abierto y en base');
  assert.equal(d.tipos.ec2.tramo, 0, 'ec2 aún cerrado');
  assert.equal(d.tipos.alg.tramo, 2, 'alg en collado (repaso de muestra)');
  assert.ok(!('nombre' in d));
  assert.ok(decodificarResumen(codificarResumen(d), '2026-10-19').ok);
});

test('código de progreso: ida y vuelta del estado completo (sin reflexiones)', async () => {
  const e = Store.estadoInicial(config, { grupo: 'C', lista: 3 }, '2026-10-19');
  e.prog.metros = 1234;
  e.prog.semanas = { '2026-W43': 2 };
  e.prog.refugios = [{ fecha: '2026-10-19', texto: 'privado' }];
  const c = await codificarProgreso(e);
  assert.ok(c.startsWith('TP1.'));
  const r = await decodificarProgreso(c);
  assert.ok(r.ok, r.error);
  assert.deepEqual(r.estado, { ...e, prog: { ...e.prog, refugios: [] } });
  // Un carácter cambiado o el código cortado → error
  const mid = Math.floor(c.length / 2);
  const malo = c.slice(0, mid) + (c[mid] === 'A' ? 'B' : 'A') + c.slice(mid + 1);
  assert.equal((await decodificarProgreso(malo)).ok, false);
  assert.equal((await decodificarProgreso(c.slice(0, -5))).ok, false);
});

test('vista del profesor: el más reciente por alumno, avisos, travesía y CSV', () => {
  const base = { grupo: 'B', lista: 12, sesionesSemana: 2, racha: 1, mejorSemana: 2, acierto: 80, metros: 500 };
  const tipos = (t1) => ({ ec1: { tramo: t1, nivel: 0 }, ec2: { tramo: 0, nivel: 0 }, sis: { tramo: 0, nivel: 0 }, alg: { tramo: 2, nivel: 1 } });
  const c1 = codificarResumen({ ...base, semana: '2026-W43', sesionesTotales: 2, tipos: tipos(1) });
  const c2 = codificarResumen({ ...base, semana: '2026-W46', sesionesTotales: 8, tipos: tipos(1), sesionesSemana: 0 });
  const c3 = codificarResumen({ ...base, lista: 3, semana: '2026-W46', sesionesTotales: 6, tipos: tipos(2) });
  let datos = { version: 1, registros: [] };
  let res;
  ({ datos, resultados: res } = añadirCodigos(datos, `${c2}\nbasura\nCódigo: ${c1}\n${c3}`, '2026-11-12'));
  assert.deepEqual(res.map((r) => r.ok), [true, false, true, true]);
  const u = ultimos(datos.registros, 'B');
  assert.deepEqual(u.map((r) => r.lista), [3, 12], 'ordenados por n.º de lista');
  assert.equal(u[1].sesionesTotales, 8, 'el más reciente');
  const av = avisos(datos.registros, u[1], '2026-11-12', { ec1: '1.er grado' });
  assert.ok(av.some((a) => a.includes('Sin sesiones')));
  assert.ok(av.some((a) => a.includes('1.er grado')));
  const tr = travesia(datos.registros, 'B', config);
  assert.equal(tr.sesiones, 14);
  assert.equal(tr.meta, 600);
  assert.ok(!JSON.stringify(tr).includes('lista'), 'la travesía no lleva datos individuales');
  const texto = csv(datos.registros, 'B');
  assert.ok(texto.startsWith('﻿"Grupo"'));
  assert.equal(texto.split('\r\n').length, 3);
});
