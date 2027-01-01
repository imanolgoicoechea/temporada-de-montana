import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Elo from '../js/core/elo.js';
import { entrar, repasar, vencidos, INTERVALOS } from '../js/core/scheduler.js';
import { componerSesion, generarDistinto } from '../js/core/session.js';
import {
  progresoInicial, registrarRespuesta, revisarTramos, completarSesion, calcularRacha,
  porcentajeAcierto, tramoRuta, METROS,
} from '../js/core/gamification.js';
import { claveSemana, semanaISO, sumarDias, lunesDeSemana, semanasEntre } from '../js/core/dates.js';
import { mulberry32 } from '../js/core/rng.js';
import { generarItem } from '../js/items/index.js';
import * as Store from '../js/store.js';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url)));
const D0 = config.dificultadInicial;

// ---------- Fechas ----------
test('semanas ISO', () => {
  assert.deepEqual(semanaISO('2026-10-18'), { anio: 2026, semana: 42 }); // domingo
  assert.deepEqual(semanaISO('2026-10-19'), { anio: 2026, semana: 43 }); // lunes
  assert.deepEqual(semanaISO('2027-01-01'), { anio: 2026, semana: 53 });
  assert.equal(claveSemana('2021-01-03'), '2020-W53');
  assert.equal(lunesDeSemana('2026-W43'), '2026-10-19');
  assert.equal(semanasEntre('2026-W50', '2027-W02'), 5);
});

// ---------- Elo: alumno simulado ----------
function simular(habilidad, items, seed) {
  const rng = mulberry32(seed);
  let est = Elo.estadoInicial();
  const res = [];
  for (let i = 0; i < items; i++) {
    const nivel = Elo.elegirNivel(est, 'ec1', [1, 2, 3], D0);
    const acierta = rng() < Elo.prob(habilidad, D0[`N${nivel}`]);
    res.push(acierta);
    est = Elo.actualizar(est, 'ec1', nivel, acierta, D0);
  }
  return res;
}

test('Elo: con un alumno simulado, el acierto converge a 75-85 % tras 40 ítems', () => {
  // Habilidades que los niveles N1-N3 pueden cubrir (para habilidades extremas, el
  // límite lo ponen el nivel más fácil o el más difícil disponible).
  for (const h of [0, 0.5, 1, 1.5, 2]) {
    let ac = 0; let tot = 0;
    for (let s = 1; s <= 300; s++) {
      const r = simular(h, 120, s * 31 + Math.round(h * 100));
      const tramo = r.slice(40);
      ac += tramo.filter(Boolean).length; tot += tramo.length;
    }
    const tasa = ac / tot;
    assert.ok(tasa >= 0.75 && tasa <= 0.85, `habilidad ${h}: acierto ${tasa.toFixed(3)}`);
  }
});

test('Elo: un alumno por debajo del N1 practica casi siempre el N1', () => {
  const rng = mulberry32(5);
  let est = Elo.estadoInicial();
  let n1 = 0;
  for (let i = 0; i < 200; i++) {
    const nivel = Elo.elegirNivel(est, 'ec1', [1, 2, 3], D0);
    if (i >= 40 && nivel === 1) n1++;
    est = Elo.actualizar(est, 'ec1', nivel, rng() < Elo.prob(-1, D0[`N${nivel}`]), D0);
  }
  assert.ok(n1 / 160 > 0.95);
});

test('Elo: K decrece con n y la dificultad deriva como mucho ±0,5', () => {
  assert.equal(Elo.kFactor(0), 0.6);
  assert.equal(Elo.kFactor(100), 0.15);
  let est = Elo.estadoInicial();
  for (let i = 0; i < 500; i++) est = Elo.actualizar(est, 'ec2', 2, false, D0);
  assert.ok(Math.abs(Elo.dificultad(est, 'ec2', 2, D0) - (D0.N2 + 0.5)) < 1e-9);
  // Empate → nivel más alto
  assert.equal(Elo.elegirNivel({ theta: { x: 0 }, n: {}, d: { 'x:1': -1.386, 'x:2': -1.386 } }, 'x', [1, 2], D0), 2);
});

// ---------- Leitner ----------
test('Leitner: intervalos 1, 3, 7, 14, 28 y vuelta a la caja 1', () => {
  let L = entrar({}, 'ec1', '2026-10-01');
  assert.deepEqual(L.ec1, { caja: 1, proxima: '2026-10-02' });
  assert.equal(repasar(L, 'ec1', true, '2026-10-01'), L, 'no vencido → no cambia');
  let hoy = '2026-10-02';
  for (const [i, dias] of INTERVALOS.slice(1).entries()) {
    L = repasar(L, 'ec1', true, hoy);
    assert.equal(L.ec1.caja, i + 2);
    assert.equal(L.ec1.proxima, sumarDias(hoy, dias));
    hoy = L.ec1.proxima;
  }
  L = repasar(L, 'ec1', true, hoy);
  assert.equal(L.ec1.caja, 5, 'la caja 5 es la última');
  L = repasar(L, 'ec1', false, L.ec1.proxima);
  assert.equal(L.ec1.caja, 1);
  const V = { a: { caja: 2, proxima: '2026-10-05' }, b: { caja: 1, proxima: '2026-10-01' }, c: { caja: 3, proxima: '2026-11-01' } };
  assert.deepEqual(vencidos(V, '2026-10-10'), ['b', 'a']);
});

// ---------- Sesiones ----------
test('sesiones: 12 ejercicios, ~4 de repaso, nunca 3 seguidos del mismo tipo', () => {
  for (let s = 1; s <= 500; s++) {
    const rng = mulberry32(s);
    const seq = componerSesion({ tiposRuta: ['ec1', 'ec2', 'sis'], vencidos: ['alg', 'ec1'], n: 12, proporcionRepaso: 0.33, rng });
    assert.equal(seq.length, 12);
    assert.equal(seq.filter((h) => h.repaso).length, 4);
    for (let i = 2; i < 12; i++) assert.ok(!(seq[i].tipo === seq[i - 1].tipo && seq[i].tipo === seq[i - 2].tipo), `seed ${s}`);
  }
  // Al empezar: solo ec1 y el repaso de muestra
  for (let s = 1; s <= 200; s++) {
    const seq = componerSesion({ tiposRuta: ['ec1'], vencidos: ['alg'], rng: mulberry32(s) });
    assert.equal(seq.filter((h) => h.tipo === 'alg').length, 4);
    for (let i = 2; i < 12; i++) assert.ok(!(seq[i].tipo === seq[i - 1].tipo && seq[i].tipo === seq[i - 2].tipo));
  }
  // Sin repasos: todo de la ruta
  const seq = componerSesion({ tiposRuta: ['ec1', 'ec2'], vencidos: [], rng: mulberry32(1) });
  assert.equal(seq.filter((h) => h.repaso).length, 0);
});

test('no se repiten ejercicios iguales seguidos', () => {
  let semilla = 0;
  let anterior = null;
  for (let i = 0; i < 3000; i++) {
    const it = generarDistinto((s) => generarItem('ec1', 1, s), anterior, () => ++semilla % 37);
    if (anterior) assert.notEqual(JSON.stringify(it.enunciado), JSON.stringify(anterior.enunciado));
    anterior = it;
  }
});

// ---------- Gamificación ----------
test('metros: acierto, reintento, sesión, mejor semana; nunca se restan', () => {
  let p = progresoInicial();
  ({ prog: p } = registrarRespuesta(p, { tipo: 'ec1', nivel: 1, acierto: false }));
  assert.equal(p.metros, 0);
  ({ prog: p } = registrarRespuesta(p, { tipo: 'ec1', nivel: 1, acierto: false, intento: 2 }));
  assert.equal(p.metros, METROS.reintento);
  ({ prog: p } = registrarRespuesta(p, { tipo: 'ec1', nivel: 1, acierto: true }));
  assert.equal(p.metros, METROS.reintento + METROS.acierto);
  assert.equal(p.respuestas['ec1:1'], 2, 'los reintentos no cuentan como respuesta');
  let m = p.metros;
  // Semana 1: 2 sesiones (la 1.ª no da premio de mejor semana: no había marca)
  let ev;
  ({ prog: p, eventos: ev } = completarSesion(p, '2026-10-05'));
  assert.equal(ev.length, 1);
  ({ prog: p, eventos: ev } = completarSesion(p, '2026-10-06'));
  assert.ok(ev.some((e) => e.tipo === 'mejorSemana'));
  m += 2 * METROS.sesion + METROS.mejorSemana;
  assert.equal(p.metros, m);
  // Semana 2: la 3.ª sesión supera la marca (2) → premio una sola vez
  ({ prog: p } = completarSesion(p, '2026-10-12'));
  ({ prog: p } = completarSesion(p, '2026-10-13'));
  ({ prog: p, eventos: ev } = completarSesion(p, '2026-10-14'));
  assert.ok(ev.some((e) => e.tipo === 'mejorSemana'));
  ({ prog: p, eventos: ev } = completarSesion(p, '2026-10-15'));
  assert.ok(!ev.some((e) => e.tipo === 'mejorSemana'));
  assert.equal(p.sesionesTotales, 6);
});

test('tramos: base → collado → cumbre, desbloqueo de variante, nunca se baja', () => {
  let p = progresoInicial();
  let elo = Elo.estadoInicial();
  for (let i = 0; i < 6; i++) {
    ({ prog: p } = registrarRespuesta(p, { tipo: 'ec1', nivel: 2, acierto: true }));
    elo = Elo.actualizar(elo, 'ec1', 2, true, D0);
  }
  let ev;
  ({ prog: p, eventos: ev } = revisarTramos(p, elo, 'ec1', 3, D0, '2026-10-20'));
  assert.equal(p.tramo.ec1, 1, 'collado');
  assert.equal(ev.filter((e) => e.tipo === 'tramo').length, 1);
  for (let i = 0; i < 25; i++) {
    ({ prog: p } = registrarRespuesta(p, { tipo: 'ec1', nivel: 3, acierto: true }));
    elo = Elo.actualizar(elo, 'ec1', 3, true, D0);
  }
  ({ prog: p, eventos: ev } = revisarTramos(p, elo, 'ec1', 3, D0, '2026-10-21'));
  assert.equal(p.tramo.ec1, 2, 'cumbre');
  assert.ok(p.variantes.ec1);
  assert.ok(ev.some((e) => e.tipo === 'variante'));
  assert.equal(p.refugiosPendientes.length, 2);
  // Muchos fallos después: no se baja de tramo
  for (let i = 0; i < 30; i++) elo = Elo.actualizar(elo, 'ec1', 3, false, D0);
  ({ prog: p } = revisarTramos(p, elo, 'ec1', 3, D0, '2026-10-22'));
  assert.equal(p.tramo.ec1, 2);
  assert.equal(tramoRuta({ tramo: { ec1: 2, ec2: 0 } }, ['ec1', 'ec2']), 0);
});

test('racha semanal con umbral 2, comodín por trimestre y vacaciones', () => {
  const opts = { umbral: 2, comodinesPorTrimestre: 1, trimestres: config.trimestres };
  const sem = (fecha) => claveSemana(fecha);
  const S = {};
  // 4 semanas seguidas con 2 sesiones (sept-oct 2026)
  for (const f of ['2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']) S[sem(f)] = 2;
  let r = calcularRacha(S, '2026-10-12', opts);
  assert.equal(r.actual, 4);
  // Semana del 12-oct con 1 sesión: aún en curso, no rompe
  S[sem('2026-10-12')] = 1;
  r = calcularRacha(S, '2026-10-14', opts);
  assert.equal(r.actual, 4);
  // Pasa la semana floja → se usa el comodín y la racha sigue
  S[sem('2026-10-19')] = 2;
  r = calcularRacha(S, '2026-10-21', opts);
  assert.deepEqual(r.comodines, [sem('2026-10-12')]);
  assert.equal(r.actual, 5);
  // Segunda semana floja en el mismo trimestre → se rompe
  S[sem('2026-11-02')] = 2;
  r = calcularRacha(S, '2026-11-04', opts); // la semana del 26-oct no tiene sesiones
  assert.equal(r.actual, 1);
  assert.equal(r.rotaEn, sem('2026-10-26'));
  assert.equal(r.rachaAnterior, 5);
  assert.equal(r.mejor, 5);
  // Las vacaciones de Navidad no rompen la racha
  const N = {};
  for (const f of ['2026-12-07', '2026-12-14', '2026-12-21', '2027-01-11']) N[sem(f)] = 2;
  r = calcularRacha(N, '2027-01-12', opts);
  assert.equal(r.actual, 4);
  assert.deepEqual(r.comodines, []);
});

test('porcentaje de acierto redondeado a 5 %', () => {
  const p = progresoInicial();
  assert.equal(porcentajeAcierto(p), null);
  p.ultimas = [true, true, false];
  assert.equal(porcentajeAcierto(p), 65);
});

// ---------- Store ----------
test('store: estado inicial, guardar, cargar y borrar', () => {
  const st = Store.memoria();
  const e = Store.estadoInicial(config, { grupo: 'B', lista: 12 }, '2026-10-18');
  assert.ok(e.abiertos.includes('ec1:1') && !e.abiertos.includes('ec2:1'));
  assert.equal(e.leitner.alg.proxima, '2026-10-18', 'repaso de muestra disponible desde el primer día');
  assert.ok(Store.guardar(st, e));
  assert.deepEqual(Store.cargar(st), e);
  Store.borrar(st);
  assert.equal(Store.cargar(st), null);
  st.setItem(Store.CLAVE, '{roto');
  assert.equal(Store.cargar(st), null);
});
