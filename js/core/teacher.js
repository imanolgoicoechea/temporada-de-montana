// Lógica de la vista del profesor: recoger códigos de resumen, quedarse con el más
// reciente de cada alumno, calcular avisos y la travesía del grupo (meta de clase).
// Todo se guarda solo en el dispositivo del profesor.

import { decodificarResumen, TIPOS_CODIGO } from './codec.js';
import { claveSemana, semanasEntre } from './dates.js';

export const NOMBRE_TRAMO = ['cerrado', 'base', 'collado', 'cumbre'];

/** Orden «más reciente»: semana de emisión y, dentro de ella, más sesiones. */
const masReciente = (a, b) => (a.semana !== b.semana ? (a.semana > b.semana ? a : b) : a.sesionesTotales >= b.sesionesTotales ? a : b);

/**
 * Añade los códigos pegados (uno por línea). Guarda un registro por alumno y semana
 * (historial para los avisos) y devuelve el resultado de cada línea.
 */
export function añadirCodigos(datos, texto, hoy) {
  const registros = [...datos.registros];
  const resultados = [];
  const lineas = String(texto).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const linea of lineas) {
    // Admite líneas con texto alrededor (p. ej., copiadas de la plataforma): busca el código.
    const m = linea.toUpperCase().match(/TM1[\s-]*([0-9A-Z]{4}[\s-]*){4}/);
    const r = decodificarResumen(m ? m[0] : linea, hoy);
    if (!r.ok) { resultados.push({ linea, ok: false, error: r.error }); continue; }
    const d = { ...r.datos, recibido: hoy };
    const i = registros.findIndex((x) => x.grupo === d.grupo && x.lista === d.lista && x.semana === d.semana);
    if (i >= 0) registros[i] = masReciente(registros[i], d) === d ? d : registros[i];
    else registros.push(d);
    resultados.push({ linea, ok: true, grupo: d.grupo, lista: d.lista });
  }
  return { datos: { ...datos, registros }, resultados };
}

/** Último registro de cada alumno de un grupo, ordenado por n.º de lista (no por rendimiento). */
export function ultimos(registros, grupo) {
  const porAlumno = new Map();
  for (const r of registros.filter((x) => x.grupo === grupo)) {
    const prev = porAlumno.get(r.lista);
    porAlumno.set(r.lista, prev ? masReciente(prev, r) : r);
  }
  return [...porAlumno.values()].sort((a, b) => a.lista - b.lista);
}

/** Avisos para el profesor sobre un alumno. */
export function avisos(registros, r, hoy, nombres = {}) {
  const lista = [];
  const actual = claveSemana(hoy);
  if (r.semana < actual) lista.push(`Último código de la semana ${r.semana.split('-W')[1]}: pídele uno nuevo.`);
  else if (r.sesionesSemana === 0) lista.push('Sin sesiones esta semana.');
  const hist = registros.filter((x) => x.grupo === r.grupo && x.lista === r.lista);
  for (const t of TIPOS_CODIGO) {
    if (r.tipos[t].tramo !== 1) continue; // 1 = abierto y en base
    const antiguo = hist.some((x) => x.tipos[t].tramo >= 1 && semanasEntre(x.semana, r.semana) >= 2);
    if (antiguo) lista.push(`En base en «${nombres[t] || t}» desde hace más de 2 semanas: posible refuerzo.`);
  }
  return lista;
}

/** Travesía del grupo: suma de sesiones frente a la meta del trimestre. Sin datos individuales. */
export function travesia(registros, grupo, config) {
  const meta = (config.alumnosPorGrupo || 25)
    * (config.metaTravesia?.sesionesPorAlumnoSemana || 2)
    * (config.metaTravesia?.semanasTrimestre || 12);
  const alumnos = ultimos(registros, grupo);
  const sesiones = alumnos.reduce((s, r) => s + r.sesionesTotales, 0);
  const pct = meta ? Math.min(100, (100 * sesiones) / meta) : 0;
  const hitos = (config.metaTravesia?.hitos || []).map((h) => ({ ...h, alcanzado: pct >= h.pct }));
  return { sesiones, meta, pct, hitos, alumnosConCodigo: alumnos.length };
}

/** CSV del grupo (separador «;» y BOM para que Excel en español lo abra bien). */
export function csv(registros, grupo, nombres = {}) {
  const cab = ['Grupo', 'N.º lista', 'Semana del código', 'Sesiones totales', 'Sesiones semana', 'Racha', 'Mejor semana', '% acierto', 'Metros',
    ...TIPOS_CODIGO.flatMap((t) => [`${nombres[t] || t}: tramo`, `${nombres[t] || t}: nivel dominado`])];
  const filas = ultimos(registros, grupo).map((r) => [
    r.grupo, r.lista, r.semana, r.sesionesTotales, r.sesionesSemana, r.racha, r.mejorSemana,
    r.acierto == null ? '' : r.acierto, r.metros,
    ...TIPOS_CODIGO.flatMap((t) => [NOMBRE_TRAMO[r.tipos[t].tramo], r.tipos[t].nivel]),
  ]);
  return '﻿' + [cab, ...filas].map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
}
