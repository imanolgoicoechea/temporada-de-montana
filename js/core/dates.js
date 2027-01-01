// Fechas como texto 'AAAA-MM-DD' (día local del alumno).
// La lógica nunca llama a Date.now(): recibe la fecha «hoy» como parámetro,
// así los tests pueden simular el paso de los días.

const DIA = 86400000;

/** Fecha local de un objeto Date → 'AAAA-MM-DD'. */
export function fechaLocal(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 'AAAA-MM-DD' → milisegundos UTC a medianoche (sin problemas de horario de verano). */
export const aUTC = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

const deUTC = (ms) => new Date(ms).toISOString().slice(0, 10);

export const sumarDias = (s, n) => deUTC(aUTC(s) + n * DIA);
export const diasEntre = (a, b) => Math.round((aUTC(b) - aUTC(a)) / DIA);

/** Semana ISO 8601 (lunes a domingo) → { anio, semana }. */
export function semanaISO(s) {
  const t = new Date(aUTC(s));
  const dia = t.getUTCDay() || 7; // lunes = 1 … domingo = 7
  t.setUTCDate(t.getUTCDate() + 4 - dia); // jueves de esa semana
  const anio = t.getUTCFullYear();
  const inicio = Date.UTC(anio, 0, 1);
  const semana = Math.ceil(((t - inicio) / DIA + 1) / 7);
  return { anio, semana };
}

/** Clave de semana: '2026-W43'. */
export function claveSemana(s) {
  const { anio, semana } = semanaISO(s);
  return `${anio}-W${String(semana).padStart(2, '0')}`;
}

/** Lunes de la semana de una fecha. */
export function lunes(s) {
  const dia = new Date(aUTC(s)).getUTCDay() || 7;
  return sumarDias(s, 1 - dia);
}

/** Lunes de una clave de semana ISO. */
export function lunesDeSemana(clave) {
  const [a, w] = clave.split('-W').map(Number);
  // El 4 de enero siempre está en la semana 1.
  const l1 = lunes(`${a}-01-04`);
  return sumarDias(l1, (w - 1) * 7);
}

/** Número de semanas entre dos claves (b − a). */
export const semanasEntre = (a, b) => Math.round(diasEntre(lunesDeSemana(a), lunesDeSemana(b)) / 7);

/** Fecha corta en español: «18 oct.» */
export function fechaCorta(s) {
  const meses = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'];
  const [, m, d] = s.split('-').map(Number);
  return `${d} ${meses[m - 1]}`;
}
