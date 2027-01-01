// Catálogo de tipos de ejercicio y punto único de generación.

import { mulberry32 } from '../core/rng.js';
import * as ec1 from './ec1.js';
import * as ec2 from './ec2.js';
import * as sis from './sis.js';
import * as alg from './alg.js';

export const TIPOS = {
  ec1: { id: 'ec1', nombre: 'Ecuaciones de primer grado', corto: '1.er grado', niveles: 4, gen: ec1.generar },
  ec2: { id: 'ec2', nombre: 'Ecuaciones de segundo grado', corto: '2.º grado', niveles: 4, gen: ec2.generar },
  sis: { id: 'sis', nombre: 'Sistemas de ecuaciones', corto: 'Sistemas', niveles: 4, gen: sis.generar },
  alg: { id: 'alg', nombre: 'Expresiones algebraicas', corto: 'Expresiones', niveles: 2, gen: alg.generar },
};

/** Descripción breve de cada nivel (se muestra al alumno en la ruta). */
export const NIVELES = {
  ec1: ['x + a = b', 'ax + b = c', 'con paréntesis', 'con denominadores'],
  ec2: ['ax² = c', 'ax² + bx = 0', 'completas', 'desarrollar antes o raíces fraccionarias'],
  sis: ['¿es solución?', 'por sustitución', 'método libre', 'problemas con enunciado'],
  alg: ['valor numérico', 'identidades notables'],
};

/** Genera el ejercicio de un tipo y nivel. Con la misma semilla, el mismo ejercicio. */
export function generarItem(tipo, nivel, seed) {
  const t = TIPOS[tipo];
  if (!t) throw new Error(`Tipo desconocido: ${tipo}`);
  return t.gen(nivel, mulberry32(seed), seed);
}
