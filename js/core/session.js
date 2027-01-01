// Composición de sesiones: 12 ejercicios (≈ 15 min, sin cronómetro).
// Unos 8 de la ruta actual, intercalando los tipos abiertos (nunca más de 2
// seguidos del mismo tipo), y unos 4 de repaso de los tipos vencidos (primero
// los más atrasados). Si no hay repasos pendientes, todos son de la ruta actual.
// El nivel de cada ejercicio NO se decide aquí: se elige con el Elo justo antes
// de mostrarlo, para que la sesión se adapte sobre la marcha.

import { shuffle } from './rng.js';
import { aTexto } from './tokens.js';

/** Reparte `n` huecos entre los tipos, por turnos. */
function repartir(tipos, n) {
  const cuenta = {};
  for (let i = 0; i < n; i++) {
    const t = tipos[i % tipos.length];
    cuenta[t] = (cuenta[t] || 0) + 1;
  }
  return cuenta;
}

const maxRacha = (seq) => {
  let max = 0; let run = 0;
  seq.forEach((s, i) => { run = i > 0 && seq[i - 1].tipo === s.tipo ? run + 1 : 1; max = Math.max(max, run); });
  return max;
};

/**
 * @param {object} p
 * @param {string[]} p.tiposRuta  tipos abiertos de la ruta actual (al menos uno)
 * @param {string[]} p.vencidos   tipos con repaso vencido, del más al menos atrasado
 * @param {number}   p.n          ejercicios por sesión (12)
 * @param {number}   p.proporcionRepaso  fracción de repaso (≈ 0,33)
 * @param {function} p.rng
 * @returns {{tipo: string, repaso: boolean}[]}
 */
export function componerSesion({ tiposRuta, vencidos = [], n = 12, proporcionRepaso = 1 / 3, rng }) {
  if (!tiposRuta.length) throw new Error('componerSesion: la ruta no tiene tipos abiertos');
  const nRep = vencidos.length ? Math.round(n * proporcionRepaso) : 0;
  const huecos = [];
  for (const [tipo, k] of Object.entries(repartir(vencidos, nRep))) for (let i = 0; i < k; i++) huecos.push({ tipo, repaso: true });
  // Los ejercicios de la ruta empiezan el reparto por el último tipo abierto (el contenido nuevo).
  const orden = [...tiposRuta].reverse();
  for (const [tipo, k] of Object.entries(repartir(orden, n - nRep))) for (let i = 0; i < k; i++) huecos.push({ tipo, repaso: false });

  // Orden aleatorio que respete «no más de 2 seguidos del mismo tipo».
  let mejor = null;
  for (let intento = 0; intento < 300; intento++) {
    const seq = colocar(huecos, rng);
    if (!seq) continue;
    if (maxRacha(seq) <= 2) return seq;
    if (!mejor || maxRacha(seq) < maxRacha(mejor)) mejor = seq;
  }
  // Si es imposible (p. ej., un único tipo abierto y sin repasos), se acepta la mejor encontrada.
  return mejor || shuffle(rng, huecos);
}

/** Colocación voraz al azar evitando tres seguidos; null si se atasca. */
function colocar(huecos, rng) {
  const resto = shuffle(rng, huecos);
  const seq = [];
  while (resto.length) {
    const prohibido = seq.length >= 2 && seq.at(-1).tipo === seq.at(-2).tipo ? seq.at(-1).tipo : null;
    // Prioriza el tipo con más huecos pendientes para no quedarse sin separadores al final.
    const pendientes = {};
    for (const h of resto) pendientes[h.tipo] = (pendientes[h.tipo] || 0) + 1;
    const candidatos = resto.map((h, i) => i).filter((i) => resto[i].tipo !== prohibido);
    if (!candidatos.length) {
      seq.push(...resto);
      return seq;
    }
    const maxPend = Math.max(...candidatos.map((i) => pendientes[resto[i].tipo]));
    const fuertes = candidatos.filter((i) => pendientes[resto[i].tipo] === maxPend);
    const pool = rng() < 0.6 ? fuertes : candidatos;
    const idx = pool[Math.floor(rng() * pool.length)];
    seq.push(resto.splice(idx, 1)[0]);
  }
  return seq;
}

/**
 * Genera un ejercicio distinto del anterior (para que no se repita uno igual seguido).
 * `generar(seed)` crea el ejercicio; `semilla()` da semillas nuevas.
 */
export function generarDistinto(generar, anterior, semilla, max = 20) {
  const huella = (it) => it.instruccion + '|' + aTexto(it.enunciado);
  let item = generar(semilla());
  for (let i = 0; anterior && i < max && huella(item) === huella(anterior); i++) item = generar(semilla());
  return item;
}
