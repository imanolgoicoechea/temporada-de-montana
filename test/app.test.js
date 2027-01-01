// Pruebas de integración de las acciones del alumno (sin interfaz) y del service worker.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as App from '../js/app.js';
import * as Store from '../js/store.js';
import { estadoDemo, codigosDemo } from '../js/demo.js';
import { decodificarResumen } from '../js/core/codec.js';
import { sumarDias } from '../js/core/dates.js';

const raiz = new URL('..', import.meta.url).pathname;
const config = JSON.parse(readFileSync(join(raiz, 'config.json')));

/** Respuesta correcta (o incorrecta a propósito) del ejercicio actual. */
function responder(bien) {
  const it = App.itemActual();
  if (bien) return App.comprobar(it.respuesta);
  const malo = it.respuesta.formato === 'si_no'
    ? { formato: 'si_no', valor: it.respuesta.valor === 'si' ? 'no' : 'si' }
    : { formato: 'unica', valor: { n: 9999, d: 1 } };
  return App.comprobar(malo);
}

test('sesión completa: 12 ejercicios, metros, racha y resumen', () => {
  let hoy = '2026-10-19';
  App.iniciar(config, Store.memoria(), () => hoy);
  App.crearPerfil('B', 12);
  assert.equal(App.usarCodigoApertura('ubiña 1').ok, true, 'el código se normaliza (tildes, espacios, minúsculas)');
  assert.equal(App.usarCodigoApertura('UBINA-1').ok, false, 'código ya usado');
  assert.equal(App.usarCodigoApertura('XYZ').ok, false);
  App.empezarSesion(3);
  const plan = App.estado.sesion.plan;
  assert.equal(plan.length, 12);
  assert.equal(plan.filter((x) => x.repaso && x.tipo === 'alg').length, 4, 'repaso de muestra de la ruta 2');
  // 1.er ejercicio mal, reintento bien (+5); el resto bien
  const primeroEsRepaso = App.estado.sesion.actual.repaso;
  let fb = responder(false);
  assert.equal(fb.correcto, false);
  assert.equal(App.estado.sesion.fase, 'fallo');
  App.reintentar();
  fb = responder(true);
  assert.equal(fb.metros, 5);
  let fin = App.siguiente();
  for (let i = 1; i < 12; i++) {
    responder(true);
    fin = App.siguiente();
  }
  assert.ok(fin);
  const r = App.estado.ultimoResumen;
  assert.equal(r.aciertos, 11);
  assert.ok(r.metros >= 100 + 11 * 10 + 5);
  assert.equal(App.estado.prog.sesionesTotales, 1);
  // El primer ejercicio de repaso de alg decide la caja: si fue el fallado a propósito, vuelve a la 1.
  assert.equal(App.estado.leitner.alg.caja, primeroEsRepaso ? 1 : 2);
  // Segunda sesión el mismo día: el repaso de alg ya no está vencido
  App.empezarSesion(3);
  assert.equal(App.estado.sesion.plan.filter((x) => x.repaso).length, 0);
  for (let i = 0; i < 12; i++) { responder(true); App.siguiente(); }
  assert.equal(App.racha().actual, 1, 'la semana ya cuenta (2 sesiones)');
  // Código de resumen válido y sin nombre
  const d = decodificarResumen(App.codigoResumen(), hoy);
  assert.ok(d.ok);
  assert.equal(d.datos.lista, 12);
  assert.equal(d.datos.sesionesSemana, 2);
  // Una semana después, sin sesiones: la racha no se rompe hasta que acaba la semana
  hoy = sumarDias(hoy, 7);
  assert.equal(App.racha().actual, 1);
});

test('el estado de demostración llega al collado con un acierto más en ecuaciones de primer grado', () => {
  const hoy = '2026-11-18';
  App.iniciar(config, Store.memoria(), () => hoy);
  App.sustituirEstado(estadoDemo(config, hoy));
  assert.equal(App.racha().actual, 3);
  App.empezarSesion(3);
  let llegó = false;
  for (let i = 0; i < 12 && !llegó; i++) {
    const { tipo, nivel } = App.estado.sesion.actual;
    const fb = responder(true);
    if (tipo === 'ec1') {
      assert.equal(nivel, 2, 'se elige el nivel 2');
      llegó = fb.eventos.some((e) => e.tipo === 'tramo' && e.ej === 'ec1' && e.tramo === 1);
      assert.ok(llegó, 'collado al primer acierto de ec1');
    }
    App.siguiente();
  }
  assert.ok(llegó);
  assert.equal(App.estado.prog.refugiosPendientes.length, 1);
  assert.ok(App.estado.leitner.ec1, 'ec1 entra en el repaso espaciado');
  const lineas = codigosDemo(config, hoy).split('\n');
  assert.ok(lineas.length >= 24);
  assert.ok(lineas.every((l) => decodificarResumen(l, hoy).ok));
});

test('el service worker guarda en caché todos los archivos de la app', () => {
  const sw = readFileSync(join(raiz, 'sw.js'), 'utf8');
  const listar = (dir) => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? listar(p) : [p];
  });
  const archivos = [...listar(join(raiz, 'js')), ...listar(join(raiz, 'css')), ...listar(join(raiz, 'icons'))]
    .map((p) => `./${relative(raiz, p)}`);
  for (const a of [...archivos, './index.html', './config.json', './manifest.webmanifest']) {
    assert.ok(sw.includes(`'${a}'`), `falta en sw.js: ${a}`);
  }
});

test('sin dependencias externas: ningún archivo carga recursos de otros dominios', () => {
  const listar = (dir) => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? listar(p) : [p];
  });
  for (const p of [...listar(join(raiz, 'js')), join(raiz, 'index.html'), join(raiz, 'css/app.css'), join(raiz, 'sw.js')]) {
    const t = readFileSync(p, 'utf8');
    assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(t), `URL externa en ${relative(raiz, p)}`);
  }
});
