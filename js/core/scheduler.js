// Repaso espaciado tipo Leitner.
// Cada tipo de ejercicio tiene una caja (1-5) y una fecha de próximo repaso.
// Intervalos: 1, 3, 7, 14 y 28 días. Acierto en un repaso → sube de caja;
// fallo → vuelve a la caja 1. Un tipo entra en el sistema al llegar a «collado».
//
// Solo cuenta el primer ejercicio de repaso de cada tipo mientras esté vencido:
// en cuanto se mueve la caja, la fecha pasa al futuro y los demás ejercicios
// de ese tipo en la misma sesión ya no la mueven (sí cuentan para el Elo).

import { sumarDias } from './dates.js';

export const INTERVALOS = [1, 3, 7, 14, 28];

export const enRepaso = (leitner, tipo) => !!leitner[tipo];
export const estaVencido = (leitner, tipo, hoy) => !!leitner[tipo] && leitner[tipo].proxima <= hoy;

/** Mete un tipo en el sistema de repaso (caja 1, primer repaso mañana). */
export function entrar(leitner, tipo, hoy) {
  if (leitner[tipo]) return leitner;
  return { ...leitner, [tipo]: { caja: 1, proxima: sumarDias(hoy, INTERVALOS[0]) } };
}

/** Registra un ejercicio de repaso. Solo mueve la caja si el tipo estaba vencido. */
export function repasar(leitner, tipo, acierto, hoy) {
  if (!estaVencido(leitner, tipo, hoy)) return leitner;
  const caja = acierto ? Math.min(5, leitner[tipo].caja + 1) : 1;
  return { ...leitner, [tipo]: { caja, proxima: sumarDias(hoy, INTERVALOS[caja - 1]) } };
}

/** Tipos con repaso pendiente, primero los más atrasados. */
export function vencidos(leitner, hoy) {
  return Object.entries(leitner)
    .filter(([, e]) => e.proxima <= hoy)
    .sort((a, b) => (a[1].proxima < b[1].proxima ? -1 : a[1].proxima > b[1].proxima ? 1 : a[0] < b[0] ? -1 : 1))
    .map(([t]) => t);
}
