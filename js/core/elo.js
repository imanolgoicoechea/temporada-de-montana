// Dificultad adaptativa con un modelo tipo Elo (Klinkenberg et al., 2011; Pelánek, 2016).
//
// - Habilidad del alumno θ por tipo de ejercicio (ec1, ec2, sis, alg).
// - Dificultad d por (tipo, nivel), con valor inicial en config.json.
// - P(acierto) = 1 / (1 + e^−(θ − d)).
// - Tras cada respuesta (r = 1 acierto, 0 fallo):
//     θ ← θ + K·(r − P),  K = max(0,15; 0,6 / (1 + 0,1·n)),  n = respuestas de ese tipo
//     d ← d − 0,05·(r − P), acotada a ±0,5 de su valor inicial (deriva controlada).
// - Se elige el nivel abierto con P estimada más cercana a OBJETIVO_SELECCION (empate → el más alto).
//   Se usa 0,75 y no 0,80 porque, con solo 3-4 niveles y una θ que fluctúa, la estimación
//   tiende a quedarse corta (cuando θ baja, se eligen ítems fáciles que la corrigen despacio).
//   En simulación, con 0,75 el acierto real queda en el 77-83 % (≈ 80 %); con 0,80 subía al 83-87 %.
//   Ver test/engine.test.js. Es configurable en config.json («objetivoSeleccion»).
// - El dominio de un nivel sí usa P ≥ 0,80 (OBJETIVO).

export const OBJETIVO = 0.8;
export const OBJETIVO_SELECCION = 0.75;
export const K_MIN = 0.15;
export const ETA_D = 0.05;
export const DERIVA_MAX = 0.5;

export const DIFICULTAD_POR_DEFECTO = { N1: -1.5, N2: -0.5, N3: 0.5, N4: 1.5 };

export const prob = (theta, d) => 1 / (1 + Math.exp(-(theta - d)));
export const kFactor = (n) => Math.max(K_MIN, 0.6 / (1 + 0.1 * n));

export function estadoInicial() {
  return { theta: {}, n: {}, d: {} };
}

const dIni = (nivel, dInicial) => (dInicial || DIFICULTAD_POR_DEFECTO)[`N${nivel}`];

/** Dificultad actual de (tipo, nivel) en este dispositivo. */
export function dificultad(estado, tipo, nivel, dInicial) {
  const k = `${tipo}:${nivel}`;
  return k in estado.d ? estado.d[k] : dIni(nivel, dInicial);
}

export const habilidad = (estado, tipo) => estado.theta[tipo] ?? 0;
export const respuestas = (estado, tipo) => estado.n[tipo] ?? 0;

/** Probabilidad estimada de acertar un ejercicio de ese tipo y nivel. */
export const probabilidad = (estado, tipo, nivel, dInicial) =>
  prob(habilidad(estado, tipo), dificultad(estado, tipo, nivel, dInicial));

/** Actualiza el estado tras una respuesta. No modifica el original. */
export function actualizar(estado, tipo, nivel, acierto, dInicial) {
  const theta = habilidad(estado, tipo);
  const n = respuestas(estado, tipo);
  const d = dificultad(estado, tipo, nivel, dInicial);
  const p = prob(theta, d);
  const r = acierto ? 1 : 0;
  const d0 = dIni(nivel, dInicial);
  const dNueva = Math.min(d0 + DERIVA_MAX, Math.max(d0 - DERIVA_MAX, d - ETA_D * (r - p)));
  return {
    theta: { ...estado.theta, [tipo]: theta + kFactor(n) * (r - p) },
    n: { ...estado.n, [tipo]: n + 1 },
    d: { ...estado.d, [`${tipo}:${nivel}`]: dNueva },
  };
}

/** Entre los niveles disponibles, el que da P más cercana al objetivo (empate → el más alto). */
export function elegirNivel(estado, tipo, niveles, dInicial, objetivo = OBJETIVO_SELECCION) {
  if (!niveles.length) throw new Error(`elegirNivel: no hay niveles abiertos de ${tipo}`);
  let mejor = null;
  let mejorDist = Infinity;
  for (const nivel of [...niveles].sort((a, b) => a - b)) {
    const dist = Math.abs(probabilidad(estado, tipo, nivel, dInicial) - objetivo);
    if (dist <= mejorDist + 1e-12) { mejor = nivel; mejorDist = dist; }
  }
  return mejor;
}
