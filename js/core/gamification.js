// Capa gamificada. Todo es privado: nada se compara con otros alumnos.
//
// - Tramos de dominio por tipo: base → collado → cumbre. En los tipos con tres niveles
//   (ec1, ec2, sis), collado = domina N2 y cumbre = domina N3. En general:
//   collado = domina el penúltimo nivel base; cumbre = domina el último.
//   «Domina el nivel L» = al menos 5 respuestas en L o superior y P(θ, d_L) ≥ 0,8.
//   Nunca se baja de tramo.
// - Variantes (N4): se desbloquean al llegar a cumbre en ese tipo. Son opcionales.
// - Metros de desnivel (nunca se restan): +100 por sesión completada; +10 por acierto;
//   +5 por volver a intentarlo tras un fallo; +200 al superar la mejor semana;
//   +300 por cada tramo nuevo. Nada por rapidez.
// - Racha semanal: una semana cuenta si tiene al menos `umbral` sesiones (2 = las de clase).
//   Un comodín por trimestre salva una semana floja de forma automática.

import { probabilidad, OBJETIVO } from './elo.js';
import { claveSemana, lunesDeSemana, sumarDias, semanasEntre } from './dates.js';

export const METROS = { sesion: 100, acierto: 10, reintento: 5, mejorSemana: 200, tramo: 300 };
export const TRAMOS = ['base', 'collado', 'cumbre'];
export const MIN_RESPUESTAS = 5;
export const ULTIMAS = 36;

export function progresoInicial() {
  return {
    tramo: {},          // tipo → 0 base, 1 collado, 2 cumbre
    dominado: {},       // tipo → nivel dominado más alto (0-4)
    respuestas: {},     // 'tipo:nivel' → n.º de respuestas (primer intento)
    aciertos: 0,
    intentos: 0,
    metros: 0,
    semanas: {},        // '2026-W43' → sesiones completadas esa semana
    sesionesTotales: 0,
    bonusSemana: {},    // semanas en las que ya se dio el premio de mejor semana
    avisosComodin: [],  // semanas cuyo comodín ya se ha comunicado
    ultimas: [],        // últimos aciertos (true/false), para el % del resumen
    variantes: {},      // tipo → true si la variante N4 está desbloqueada
    variantesActivas: {}, // tipo → true si el alumno ha elegido practicarla
    refugiosPendientes: [],
    refugios: [],       // reflexiones: solo en este dispositivo, nunca se exportan
  };
}

/** N.º de respuestas en el nivel L o superior. */
export function respuestasDesde(prog, tipo, L) {
  let n = 0;
  for (let k = L; k <= 4; k++) n += prog.respuestas[`${tipo}:${k}`] || 0;
  return n;
}

export function domina(elo, prog, tipo, L, dInicial) {
  return respuestasDesde(prog, tipo, L) >= MIN_RESPUESTAS && probabilidad(elo, tipo, L, dInicial) >= OBJETIVO;
}

/**
 * Registra una respuesta. intento = 1 (primera respuesta al ejercicio) o 2 (tras un fallo).
 * Solo el primer intento cuenta para el dominio, el Elo y el % de acierto.
 */
export function registrarRespuesta(prog, { tipo, nivel, acierto, intento = 1 }) {
  const p = { ...prog };
  let metros = 0;
  if (intento === 1) {
    const k = `${tipo}:${nivel}`;
    p.respuestas = { ...p.respuestas, [k]: (p.respuestas[k] || 0) + 1 };
    p.intentos += 1;
    p.ultimas = [...p.ultimas, !!acierto].slice(-ULTIMAS);
    if (acierto) { p.aciertos += 1; metros += METROS.acierto; }
  } else {
    metros += METROS.reintento; // se premia la persistencia, acierte o no
  }
  p.metros += metros;
  return { prog: p, metros };
}

/**
 * Revisa si un tipo sube de tramo o domina un nivel nuevo.
 * nivelesBase = niveles sin contar la variante (3 en ec1/ec2/sis, 2 en alg).
 * Devuelve eventos: { tipo: 'tramo', ej, tramo } y { tipo: 'variante', ej }.
 */
export function revisarTramos(prog, elo, ej, nivelesBase, dInicial, hoy) {
  const p = { ...prog };
  const eventos = [];
  let dom = p.dominado[ej] || 0;
  const maxNivel = p.variantes[ej] ? nivelesBase + 1 : nivelesBase;
  for (let L = dom + 1; L <= maxNivel; L++) {
    if (domina(elo, p, ej, L, dInicial)) dom = L;
  }
  if (dom !== (p.dominado[ej] || 0)) p.dominado = { ...p.dominado, [ej]: dom };

  const actual = p.tramo[ej] || 0;
  let nuevo = actual;
  if (dom >= nivelesBase) nuevo = 2;
  else if (dom >= nivelesBase - 1) nuevo = Math.max(nuevo, 1);
  for (let t = actual + 1; t <= nuevo; t++) {
    eventos.push({ tipo: 'tramo', ej, tramo: t });
    p.metros += METROS.tramo;
    p.refugiosPendientes = [...p.refugiosPendientes, { ej, tramo: t, fecha: hoy }];
  }
  if (nuevo !== actual) p.tramo = { ...p.tramo, [ej]: nuevo };
  if (nuevo === 2 && !p.variantes[ej] && nivelesBase >= 3) {
    p.variantes = { ...p.variantes, [ej]: true };
    eventos.push({ tipo: 'variante', ej });
  }
  return { prog: p, eventos };
}

/** Tramo de una ruta: el mínimo de sus tipos abiertos. */
export const tramoRuta = (prog, tipos) => (tipos.length ? Math.min(...tipos.map((t) => prog.tramo[t] || 0)) : 0);

/** Máximo de sesiones completadas en una semana. */
export function mejorSemana(semanas, excluir = null) {
  let max = 0;
  for (const [k, v] of Object.entries(semanas)) if (k !== excluir) max = Math.max(max, v);
  return max;
}

/** Al terminar el 12.º ejercicio. */
export function completarSesion(prog, hoy) {
  const p = { ...prog };
  const sem = claveSemana(hoy);
  const previa = mejorSemana(p.semanas);
  const n = (p.semanas[sem] || 0) + 1;
  p.semanas = { ...p.semanas, [sem]: n };
  p.sesionesTotales += 1;
  let metros = METROS.sesion;
  const eventos = [{ tipo: 'sesion', metros: METROS.sesion }];
  // Premio por superar la mejor semana: una vez por semana y solo si ya había una marca.
  if (previa >= 1 && n > previa && !p.bonusSemana[sem]) {
    metros += METROS.mejorSemana;
    p.bonusSemana = { ...p.bonusSemana, [sem]: true };
    eventos.push({ tipo: 'mejorSemana', metros: METROS.mejorSemana, sesiones: n });
  }
  p.metros += metros;
  return { prog: p, metros, eventos };
}

/**
 * Índice del trimestre al que pertenece una semana, o −1 si es de vacaciones.
 * Una semana es lectiva si tiene al menos 3 días de lunes a viernes dentro del trimestre
 * (así, una semana con solo 1-2 días de clase antes o después de vacaciones no rompe la racha).
 */
export function trimestreDeSemana(clave, trimestres) {
  const l = lunesDeSemana(clave);
  const dias = [0, 1, 2, 3, 4].map((i) => sumarDias(l, i));
  return trimestres.findIndex(([ini, fin]) => dias.filter((d) => d >= ini && d <= fin).length >= 3);
}

/**
 * Racha semanal, calculada hacia delante desde la primera semana con actividad,
 * para que el uso de los comodines respete el orden real del tiempo.
 * Las semanas de vacaciones (fuera de los trimestres) ni suman ni rompen.
 * La semana actual suma si ya llega al umbral; si no, está «en curso» y no rompe.
 */
export function calcularRacha(semanas, hoy, { umbral = 2, comodinesPorTrimestre = 1, trimestres = [] } = {}) {
  const actual = claveSemana(hoy);
  const claves = Object.keys(semanas).filter((k) => semanas[k] > 0).sort();
  const res = { actual: 0, mejor: 0, comodines: [], rotaEn: null, rachaAnterior: 0, enCurso: semanas[actual] || 0, umbral };
  if (!claves.length) return res;
  const usados = {};
  let racha = 0;
  const total = semanasEntre(claves[0], actual);
  for (let i = 0; i < total; i++) {
    const k = claveSemana(sumarDias(lunesDeSemana(claves[0]), 7 * i));
    const t = trimestreDeSemana(k, trimestres);
    const n = semanas[k] || 0;
    if (n >= umbral) {
      racha += 1;
    } else if (t === -1 && trimestres.length) {
      // vacaciones: no cuenta
    } else if (racha > 0 && (usados[t] || 0) < comodinesPorTrimestre) {
      usados[t] = (usados[t] || 0) + 1;
      res.comodines.push(k);
    } else {
      if (racha > 0) { res.rotaEn = k; res.rachaAnterior = racha; }
      racha = 0;
    }
    res.mejor = Math.max(res.mejor, racha);
  }
  if ((semanas[actual] || 0) >= umbral) racha += 1;
  res.actual = racha;
  res.mejor = Math.max(res.mejor, racha);
  res.semanaAnterior = claveSemana(sumarDias(lunesDeSemana(actual), -7));
  return res;
}

/** Porcentaje de acierto de las últimas respuestas, redondeado a 5 % (null si no hay). */
export function porcentajeAcierto(prog) {
  if (!prog.ultimas.length) return null;
  const pct = (100 * prog.ultimas.filter(Boolean).length) / prog.ultimas.length;
  return Math.round(pct / 5) * 5;
}
