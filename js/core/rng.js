// Generador pseudoaleatorio con semilla (mulberry32).
// Con la misma semilla se obtiene el mismo ejercicio: así se puede retomar
// una sesión y los tests son reproducibles.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Semilla nueva (no reproducible) para el uso normal de la app. */
export const nuevaSemilla = () => Math.floor(Math.random() * 2 ** 32) >>> 0;

/** Entero uniforme en [a, b]. */
export const int = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

/** Entero no nulo en [a, b]. */
export function intNZ(rng, a, b) {
  let x;
  do x = int(rng, a, b); while (x === 0);
  return x;
}

/** Entero en [a, b] que no esté en la lista `excluir`. */
export function intExcept(rng, a, b, excluir) {
  let x;
  do x = int(rng, a, b); while (excluir.includes(x));
  return x;
}

export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
export const chance = (rng, p) => rng() < p;
export const sign = (rng) => (rng() < 0.5 ? -1 : 1);

export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
