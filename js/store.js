// Persistencia en localStorage. Todo el estado del alumno vive en una sola clave
// de este navegador: no se envía a ningún servidor.
// El almacenamiento se inyecta para poder probarlo en Node.

import * as Elo from './core/elo.js';
import { progresoInicial } from './core/gamification.js';
import { entrar } from './core/scheduler.js';

export const CLAVE = 'temporada.v1';
export const CLAVE_PROFESOR = 'temporada.profesor.v1';
export const VERSION = 1;

export function ajustesIniciales() {
  return { letra: 1, contraste: false, interlineado: false, voz: true };
}

/** Estado de un alumno nuevo (perfil = { grupo, lista }). */
export function estadoInicial(config, perfil, hoy) {
  const estado = {
    version: VERSION,
    perfil: { ...perfil, creado: hoy },
    abiertos: [...(config.inicial?.abiertos || ['ec1:1', 'ec1:2', 'ec1:3'])],
    codigosUsados: [],
    elo: Elo.estadoInicial(),
    leitner: {},
    prog: progresoInicial(),
    sesion: null,
    ajustes: ajustesIniciales(),
  };
  // Repaso de muestra (ruta 2): como si se hubiera trabajado antes en el curso.
  for (const [tipo, m] of Object.entries(config.inicial?.repasoMuestra || {})) {
    estado.elo.theta[tipo] = m.theta ?? 0;
    estado.elo.n[tipo] = 20;
    estado.prog.tramo[tipo] = m.tramo ?? 1;
    estado.prog.dominado[tipo] = m.dominado ?? 0;
    estado.leitner = entrar(estado.leitner, tipo, hoy);
    estado.leitner[tipo].proxima = hoy; // primer repaso disponible desde el primer día
  }
  return estado;
}

/** Migra estados guardados con versiones anteriores (de momento solo hay la 1). */
export function migrar(estado) {
  if (!estado || typeof estado !== 'object') return null;
  if (estado.version === VERSION) {
    estado.ajustes = { ...ajustesIniciales(), ...(estado.ajustes || {}) };
    estado.prog = { ...progresoInicial(), ...(estado.prog || {}) };
    return estado;
  }
  return null; // versión desconocida: mejor empezar de cero que romper la app
}

export function cargar(storage) {
  try {
    const txt = storage.getItem(CLAVE);
    return txt ? migrar(JSON.parse(txt)) : null;
  } catch {
    return null;
  }
}

export function guardar(storage, estado) {
  try {
    storage.setItem(CLAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

export function borrar(storage) {
  try { storage.removeItem(CLAVE); } catch { /* nada que borrar */ }
}

// ----- Datos del profesor (otra clave: cerrar sesión del alumno no los borra) -----

export function cargarProfesor(storage) {
  try {
    const txt = storage.getItem(CLAVE_PROFESOR);
    const d = txt ? JSON.parse(txt) : null;
    return d && d.version === VERSION ? d : { version: VERSION, registros: [] };
  } catch {
    return { version: VERSION, registros: [] };
  }
}

export function guardarProfesor(storage, datos) {
  try { storage.setItem(CLAVE_PROFESOR, JSON.stringify(datos)); return true; } catch { return false; }
}

export function borrarProfesor(storage) {
  try { storage.removeItem(CLAVE_PROFESOR); } catch { /* nada */ }
}

/** Almacenamiento en memoria (tests, o si el navegador bloquea localStorage). */
export function memoria() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
