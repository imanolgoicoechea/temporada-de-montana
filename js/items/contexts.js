// Problemas contextualizados: el grupo planifica una travesía de montaña.
// Topónimos asturianos (Peña Ubiña, Tuiza, puerto de la Cubilla). Los nombres de las
// personas son variados y las empresas, ficticias.

import { int, pick, intExcept } from '../core/rng.js';
import { F, lcm, toDecimalString } from '../core/fraction.js';
import { x, y, num, poly, frac, fracTok } from '../core/tokens.js';
import {
  resolverSistema, unica, par, sinSolucion, err, paso, sistema, ecXY, crearItem, reintentar,
} from './common.js';

const NOMBRES = ['Xana', 'Pelayo', 'Lucía', 'Yusuf', 'Nerea', 'Iyán', 'Wei', 'Carmen', 'Aitor', 'Fátima', 'Mateo', 'Uxía', 'Darío', 'Amina'];
const FRACCION = { 2: 'la mitad', 3: 'un tercio', 4: 'un cuarto', 5: 'un quinto', 6: 'un sexto' };
const INSTR_PROBLEMA = 'Resuelve el problema.';

const euros = (q) => {
  const s = toDecimalString(F(q));
  if (!s.includes(',')) return s;
  const [e, d] = s.split(',');
  return `${e},${d.padEnd(2, '0')}`;
};

// ---------- Primer grado ----------

/** Dos empresas de autocar: ¿con cuántas personas cuestan lo mismo? */
export function ec1Autobus(rng, seed, nivel) {
  return reintentar(() => {
    const n = int(rng, 12, 40);
    const pa = int(rng, 5, 12);
    const pb = int(rng, 2, pa - 2);
    const FA = 10 * int(rng, 6, 20);
    const FB = FA + (pa - pb) * n;
    if (FB > 600) return null;
    return crearItem({
      tipo: 'ec1', nivel, seed, instruccion: INSTR_PROBLEMA, contexto: true,
      enunciado: [`Para llegar al puerto de la Cubilla, el grupo compara dos empresas de autocares. Autocares Lena cobra ${FA} € fijos más ${pa} € por persona. Autocares Pajares cobra ${FB} € fijos más ${pb} € por persona. ¿Con cuántas personas cuestan lo mismo las dos empresas?`],
      formato: 'unica', etiquetas: ['Personas'],
      respuesta: unica(n),
      pasos: [
        paso('Llamamos x al número de personas. El precio de cada empresa es:', [`Lena: ${FA} + ${pa}`, x, `   ·   Pajares: ${FB} + ${pb}`, x]),
        paso('Planteamos la ecuación (mismo precio):', [...poly([[FA], [pa, 'x', 1]]), ' = ', ...poly([[FB], [pb, 'x', 1]])]),
        paso('Agrupamos:', [...poly([[pa - pb, 'x', 1]]), ' = ', num(FB - FA)]),
        paso('Despejamos:', [x, ` = ${n}`, ' personas']),
      ],
      errores: [
        err(unica(F(FB + FA, pa - pb)), 'Revisa el signo al pasar los números de un miembro a otro.'),
        err(unica(F(FB - FA, pa + pb)), `Al pasar ${pb}x al otro miembro cambia de signo: queda ${pa}x − ${pb}x.`),
      ],
      datos: { forma: 'lineal', m1: pa, k1: FA, m2: pb, k2: FB },
    });
  });
}

/** Fracciones del recorrido (ecuación con denominadores). */
export function ec1Recorrido(rng, seed, nivel) {
  return reintentar(() => {
    const p = pick(rng, [2, 3, 4, 5, 6]);
    const q = intExcept(rng, 2, 6, [p]);
    if (1 / p + 1 / q >= 1) return null;
    const m = lcm(p, q);
    const total = m * int(rng, 1, 4);
    const K = total - total / p - total / q;
    if (K <= 0 || total > 30) return null;
    const A = m - m / p - m / q;
    return crearItem({
      tipo: 'ec1', nivel, seed, instruccion: INSTR_PROBLEMA, contexto: true,
      enunciado: [`En la ruta desde Tuiza hasta la Peña Ubiña, ${FRACCION[p]} del recorrido es por pista, ${FRACCION[q]} por sendero y los últimos ${K} km por la cresta. ¿Cuántos kilómetros tiene la ruta?`],
      formato: 'unica', etiquetas: ['Kilómetros'],
      respuesta: unica(total),
      pasos: [
        paso('Llamamos x a la longitud total. Las tres partes suman el total:', [frac([x], String(p)), ' + ', frac([x], String(q)), ` + ${K} = `, x]),
        paso(`Multiplicamos todos los términos por m.c.m.(${p}, ${q}) = ${m}:`, [...poly([[m / p, 'x', 1], [m / q, 'x', 1], [m * K]]), ' = ', ...poly([[m, 'x', 1]])]),
        paso('Agrupamos las x:', [...poly([[A, 'x', 1]]), ' = ', String(m * K)]),
        paso('Despejamos:', [x, ` = ${total}`, ' km']),
      ],
      errores: [
        err(unica(F(K, A)), 'Hay que multiplicar por el m.c.m. todos los términos, también los kilómetros de la cresta.'),
        err(unica(K), `Los ${K} km son solo el último tramo: la incógnita es la longitud total.`),
      ],
      datos: { forma: 'recorrido', p, q, K },
    });
  });
}

// ---------- Segundo grado ----------

/** Parcela rectangular de acampada: se descarta la solución negativa. */
export function ec2Parcela(rng, seed, nivel) {
  const w = int(rng, 3, 15);
  const k = int(rng, 2, 8);
  const A = w * (w + k);
  return crearItem({
    tipo: 'ec2', nivel, seed, instruccion: INSTR_PROBLEMA, contexto: true,
    enunciado: [`En la zona de acampada del albergue nos asignan una parcela rectangular de ${A} m². El largo mide ${k} m más que el ancho. ¿Cuánto mide el ancho?`],
    formato: 'unica', etiquetas: ['Ancho (m)'],
    respuesta: unica(w),
    pasos: [
      paso('Llamamos x al ancho; el largo es x + ' + k + '. El área es ancho por largo:', [x, '(', ...poly([[1, 'x', 1], [k]]), `) = ${A}`]),
      paso('Desarrollamos e igualamos a cero:', [...poly([[1, 'x', 2], [k, 'x', 1], [-A]]), ' = 0']),
      paso(`Con la fórmula: Δ = ${k}² + 4·${A} = ${k * k + 4 * A}, √Δ = ${2 * w + k}.`, ['x₁ = ', String(w), ',   x₂ = ', num(-(w + k))]),
      paso('Una longitud no puede ser negativa: descartamos x₂.', [x, ` = ${w}`, ' m']),
    ],
    errores: [
      err(unica(-(w + k)), 'Esa solución de la ecuación es negativa, y una longitud no puede ser negativa: descártala.'),
      err(unica(w + k), 'Esa es la medida del largo; la pregunta es el ancho.'),
    ],
    datos: { forma: 'cuadratica-unica', a: 1, b: k, c: -A },
  });
}

/** Cada participante envía una foto a cada uno de los demás: x(x − 1) = N. */
export function ec2Tarjetas(rng, seed, nivel) {
  const n = int(rng, 8, 30);
  const N = n * (n - 1);
  return crearItem({
    tipo: 'ec2', nivel, seed, instruccion: INSTR_PROBLEMA, contexto: true,
    enunciado: [`Al volver de la travesía, cada participante envía una foto por mensaje a cada uno de los demás participantes. En total se envían ${N} fotos. ¿Cuántas personas fueron a la travesía?`],
    formato: 'unica', etiquetas: ['Personas'],
    respuesta: unica(n),
    pasos: [
      paso('Llamamos x al número de personas. Cada una envía x − 1 fotos (a todos menos a sí misma):', [x, '(', ...poly([[1, 'x', 1], [-1]]), `) = ${N}`]),
      paso('Desarrollamos e igualamos a cero:', [...poly([[1, 'x', 2], [-1, 'x', 1], [-N]]), ' = 0']),
      paso(`Con la fórmula: Δ = 1 + 4·${N} = ${1 + 4 * N}, √Δ = ${2 * n - 1}.`, ['x₁ = ', String(n), ',   x₂ = ', num(-(n - 1))]),
      paso('El número de personas no puede ser negativo:', [x, ` = ${n}`, ' personas']),
    ],
    errores: [
      err(unica(-(n - 1)), 'Esa solución es negativa y no tiene sentido como número de personas: descártala.'),
      err(unica(n - 1), 'Esas son las fotos que envía cada persona; se pregunta cuántas personas hay.'),
    ],
    datos: { forma: 'cuadratica-unica', a: 1, b: -1, c: -N },
  });
}

// ---------- Sistemas ----------

const PLANTILLAS_SIS = [albergue, avituallamiento, subidaBajada, entradas, grupos];

export function sisContexto(rng, seed, nivel) {
  return reintentar(() => pick(rng, PLANTILLAS_SIS)(rng, seed, nivel));
}

function itemSistema({ seed, nivel, texto, etiquetas, filas, incognitas, sistemaTokens, sol }) {
  const [a, b] = sol;
  const resuelta = resolverSistema(...filas);
  if (!resuelta) return null;
  const mismo = a.n === b.n && a.d === b.d;
  return crearItem({
    tipo: 'sis', nivel, seed, instruccion: INSTR_PROBLEMA, contexto: true,
    enunciado: [texto],
    formato: 'par', etiquetas,
    respuesta: par(a, b),
    pasos: [
      paso(`Llamamos x ${incognitas[0]} e y ${incognitas[1]}.`),
      paso('Planteamos el sistema:', sistemaTokens),
      paso('Lo resolvemos (por sustitución, igualación o reducción):', [x, ' = ', ...fracTok(a), ',   ', y, ' = ', ...fracTok(b)]),
      paso('Comprobamos que la solución cumple las dos condiciones del enunciado y tiene sentido.'),
    ],
    errores: [
      err(mismo ? null : par(b, a), 'Revisa el orden: has escrito cada valor en la casilla del otro.'),
      err(sinSolucion(), 'El problema sí tiene solución: plantea las dos ecuaciones y resuelve el sistema.'),
    ],
    datos: { forma: 'sistema', filas },
  });
}

function albergue(rng, seed, nivel) {
  const h4 = int(rng, 2, 8);
  const h6 = int(rng, 2, 8);
  const H = h4 + h6;
  const P = 4 * h4 + 6 * h6;
  return itemSistema({
    seed, nivel,
    texto: `El albergue de Tuiza tiene habitaciones de 4 y de 6 plazas: ${H} habitaciones y ${P} plazas en total. ¿Cuántas habitaciones hay de cada tipo?`,
    etiquetas: ['Hab. de 4 plazas', 'Hab. de 6 plazas'],
    incognitas: ['al número de habitaciones de 4 plazas', 'al de habitaciones de 6 plazas'],
    filas: [[1, 1, H], [4, 6, P]],
    sistemaTokens: sistema(ecXY(1, 1, H), ecXY(4, 6, P)),
    sol: [F(h4), F(h6)],
  });
}

function avituallamiento(rng, seed, nivel) {
  const bo = F(int(rng, 4, 9), 2); // 2 € a 4,50 €
  const zu = F(int(rng, 1, 3), 2); // 0,50 € a 1,50 €
  const n1 = int(rng, 1, 5); const m1 = int(rng, 1, 5);
  const n2 = int(rng, 1, 5); const m2 = int(rng, 1, 5);
  if (n1 * m2 - n2 * m1 === 0) return null;
  const t1 = F(n1 * bo.n * zu.d + m1 * zu.n * bo.d, bo.d * zu.d);
  const t2 = F(n2 * bo.n * zu.d + m2 * zu.n * bo.d, bo.d * zu.d);
  const [p1, p2] = [pick(rng, NOMBRES), pick(rng, NOMBRES)];
  if (p1 === p2) return null;
  const pl = (k, s, p) => `${k} ${k === 1 ? s : p}`;
  return itemSistema({
    seed, nivel,
    texto: `Para el avituallamiento, ${p1} compra ${pl(n1, 'bocadillo', 'bocadillos')} y ${pl(m1, 'zumo', 'zumos')} por ${euros(t1)} €. ${p2} compra ${pl(n2, 'bocadillo', 'bocadillos')} y ${pl(m2, 'zumo', 'zumos')} por ${euros(t2)} €. ¿Cuánto cuesta un bocadillo? ¿Y un zumo?`,
    etiquetas: ['Bocadillo (€)', 'Zumo (€)'],
    incognitas: ['al precio de un bocadillo', 'al de un zumo'],
    filas: [[n1, m1, t1], [n2, m2, t2]],
    sistemaTokens: sistema(
      [...poly([[n1, 'x', 1], [m1, 'y', 1]]), ' = ', euros(t1)],
      [...poly([[n2, 'x', 1], [m2, 'y', 1]]), ' = ', euros(t2)],
    ),
    sol: [bo, zu],
  });
}

function subidaBajada(rng, seed, nivel) {
  const vs = pick(rng, [2, 3]);
  const vb = 2 * vs;
  const i = int(rng, 1, 4);
  const j = int(rng, 1, 3);
  const s = vs * i;
  const b = vb * j;
  return itemSistema({
    seed, nivel,
    texto: `En la travesía subimos a ${vs} km/h y bajamos a ${vb} km/h. En total recorremos ${s + b} km en ${i + j} horas de marcha. ¿Cuántos kilómetros son de subida y cuántos de bajada?`,
    etiquetas: ['km de subida', 'km de bajada'],
    incognitas: ['a los kilómetros de subida', 'a los de bajada'],
    filas: [[1, 1, s + b], [F(1, vs), F(1, vb), i + j]],
    sistemaTokens: sistema(ecXY(1, 1, s + b), [frac([x], String(vs)), ' + ', frac([y], String(vb)), ` = ${i + j}`]),
    sol: [F(s), F(b)],
  });
}

function entradas(rng, seed, nivel) {
  const pj = int(rng, 3, 8);
  const pa = int(rng, pj + 2, 14);
  const n1 = int(rng, 18, 28); const m1 = int(rng, 2, 4);
  const n2 = int(rng, 18, 28); const m2 = int(rng, 2, 4);
  if (n1 * m2 - n2 * m1 === 0) return null;
  const t1 = n1 * pj + m1 * pa;
  const t2 = n2 * pj + m2 * pa;
  return itemSistema({
    seed, nivel,
    texto: `Si llueve, el plan B es visitar un ecomuseo minero. 3.º A (${n1} alumnos y ${m1} profesores) pagaría ${t1} € y 3.º B (${n2} alumnos y ${m2} profesores), ${t2} €. ¿Cuánto cuesta la entrada de alumno? ¿Y la de profesor?`,
    etiquetas: ['Entrada alumno (€)', 'Entrada profesor (€)'],
    incognitas: ['al precio de la entrada de alumno', 'al de la entrada de profesor'],
    filas: [[n1, m1, t1], [n2, m2, t2]],
    sistemaTokens: sistema(ecXY(n1, m1, t1), ecXY(n2, m2, t2)),
    sol: [F(pj), F(pa)],
  });
}

function grupos(rng, seed, nivel) {
  const a = int(rng, 12, 25);
  const b = int(rng, 10, a - 1);
  return itemSistema({
    seed, nivel,
    texto: `Entre 3.º A y 3.º B se apuntan ${a + b} personas a la travesía. De 3.º A se apuntan ${a - b} más que de 3.º B. ¿Cuántas personas se apuntan de cada grupo?`,
    etiquetas: ['De 3.º A', 'De 3.º B'],
    incognitas: ['a las personas de 3.º A', 'a las de 3.º B'],
    filas: [[1, 1, a + b], [1, -1, a - b]],
    sistemaTokens: sistema(ecXY(1, 1, a + b), [x, ' = ', y, ` + ${a - b}`]),
    sol: [F(a), F(b)],
  });
}

