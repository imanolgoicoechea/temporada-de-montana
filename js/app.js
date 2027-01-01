// Estado de la aplicación y acciones del alumno. Une la lógica pura (core/) con
// la persistencia (store.js). La interfaz (ui/) solo llama a estas funciones.

import * as Store from './store.js';
import * as Elo from './core/elo.js';
import * as Leitner from './core/scheduler.js';
import * as G from './core/gamification.js';
import { componerSesion, generarDistinto } from './core/session.js';
import { corregir } from './core/answer.js';
import { mulberry32, nuevaSemilla } from './core/rng.js';
import { fechaLocal, claveSemana } from './core/dates.js';
import { TIPOS, generarItem } from './items/index.js';
import { datosResumen, codificarResumen, codificarProgreso } from './core/codec.js';

let config = null;
let storage = null;
let reloj = () => fechaLocal();
export let estado = null;
let cacheItem = null; // { clave, item }

export function iniciar(cfg, almacen, fnHoy) {
  config = cfg;
  storage = almacen;
  if (fnHoy) reloj = fnHoy;
  estado = Store.cargar(storage);
  return estado;
}

export const hoy = () => reloj();
export const cfg = () => config;
export const guardar = () => Store.guardar(storage, estado);
export const hayPerfil = () => !!estado?.perfil;

export function crearPerfil(grupo, lista) {
  estado = Store.estadoInicial(config, { grupo, lista }, hoy());
  guardar();
}

export function sustituirEstado(nuevo) {
  estado = Store.migrar(nuevo);
  cacheItem = null;
  guardar();
}

export function cerrarSesionDispositivo() {
  Store.borrar(storage);
  estado = null;
  cacheItem = null;
}

export function cambiarAjuste(clave, valor) {
  estado.ajustes = { ...estado.ajustes, [clave]: valor };
  guardar();
}

export function cambiarPerfil(grupo, lista) {
  estado.perfil = { ...estado.perfil, grupo, lista };
  guardar();
}

// ---------- Rutas, tipos y niveles ----------

export const rutas = () => config.rutas;
export const ruta = (id) => config.rutas.find((r) => r.id === Number(id));
export const nivelesBase = (tipo) => (TIPOS[tipo].niveles >= 4 ? 3 : TIPOS[tipo].niveles);

/** Niveles abiertos de un tipo (la variante N4, solo si está desbloqueada y el alumno la ha activado). */
export function nivelesAbiertos(tipo) {
  const niv = estado.abiertos.filter((k) => k.startsWith(`${tipo}:`)).map((k) => Number(k.split(':')[1]));
  if (estado.prog.variantes[tipo] && estado.prog.variantesActivas[tipo]) niv.push(nivelesBase(tipo) + 1);
  return [...new Set(niv)].sort((a, b) => a - b);
}

export const tipoAbierto = (tipo) => estado.abiertos.some((k) => k.startsWith(`${tipo}:`));
export const tiposAbiertosRuta = (r) => r.tipos.filter(tipoAbierto);
export const tramoDeRuta = (r) => G.tramoRuta(estado.prog, tiposAbiertosRuta(r));

export function rutaCompleta(r) {
  return r.tipos.length > 0 && r.tipos.every((t) => {
    for (let n = 1; n <= nivelesBase(t); n++) if (!estado.abiertos.includes(`${t}:${n}`)) return false;
    return (estado.prog.tramo[t] || 0) === 2;
  });
}

export function alternarVariante(tipo) {
  const act = !estado.prog.variantesActivas[tipo];
  estado.prog = { ...estado.prog, variantesActivas: { ...estado.prog.variantesActivas, [tipo]: act } };
  guardar();
  return act;
}

// ---------- Códigos de apertura ----------

const normalizarCodigo = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export function usarCodigoApertura(texto) {
  const clave = normalizarCodigo(texto);
  if (!clave) return { ok: false, mensaje: 'Escribe el código que te ha dado tu profe.' };
  const entrada = Object.entries(config.aperturas || {}).find(([k]) => normalizarCodigo(k) === clave);
  if (!entrada) return { ok: false, mensaje: 'Ese código no existe. Revisa que esté bien escrito.' };
  const [nombre, niveles] = entrada;
  const nuevos = niveles.filter((k) => !estado.abiertos.includes(k));
  if (!nuevos.length) return { ok: false, mensaje: `El código ${nombre} ya estaba usado: esos ejercicios ya están abiertos.` };
  estado.abiertos = [...estado.abiertos, ...nuevos];
  estado.codigosUsados = [...estado.codigosUsados, nombre];
  guardar();
  const porTipo = {};
  for (const k of nuevos) { const [t, n] = k.split(':'); (porTipo[t] ||= []).push(n); }
  const desc = Object.entries(porTipo).map(([t, ns]) => `${TIPOS[t].nombre} (nivel${ns.length > 1 ? 'es' : ''} ${ns.join(', ').replace(/, (\d)$/, ' y $1')})`).join('; ');
  return { ok: true, mensaje: `Abierto: ${desc}.` };
}

// ---------- Sesiones ----------

const nSesion = () => config.sesion?.ejercicios ?? 12;
const dIni = () => config.dificultadInicial;

export function empezarSesion(rutaId) {
  const r = ruta(rutaId);
  const tipos = tiposAbiertosRuta(r);
  if (!tipos.length) throw new Error('No hay ejercicios abiertos en esta ruta');
  const rng = mulberry32(nuevaSemilla());
  const plan = componerSesion({
    tiposRuta: tipos,
    vencidos: Leitner.vencidos(estado.leitner, hoy()),
    n: nSesion(),
    proporcionRepaso: config.sesion?.proporcionRepaso ?? 1 / 3,
    rng,
  });
  estado.sesion = {
    rutaId: r.id, plan, idx: 0, fecha: hoy(), resultados: [], eventos: [],
    metrosInicio: estado.prog.metros, actual: null, intento: 1, fase: 'responder', feedback: null,
  };
  prepararEjercicio(null);
  guardar();
}

function prepararEjercicio(anterior) {
  const s = estado.sesion;
  const hueco = s.plan[s.idx];
  const niveles = nivelesAbiertos(hueco.tipo);
  const nivel = Elo.elegirNivel(estado.elo, hueco.tipo, niveles, dIni(), config.objetivoSeleccion);
  const item = generarDistinto((seed) => generarItem(hueco.tipo, nivel, seed), anterior, nuevaSemilla);
  s.actual = { tipo: hueco.tipo, nivel, seed: item.seed, repaso: hueco.repaso };
  s.intento = 1;
  s.fase = 'responder';
  s.feedback = null;
  cacheItem = { clave: `${hueco.tipo}-${nivel}-${item.seed}`, item };
}

/** Ejercicio actual (se regenera con su semilla si se ha recargado la página). */
export function itemActual() {
  const a = estado.sesion?.actual;
  if (!a) return null;
  const clave = `${a.tipo}-${a.nivel}-${a.seed}`;
  if (cacheItem?.clave !== clave) cacheItem = { clave, item: generarItem(a.tipo, a.nivel, a.seed) };
  return cacheItem.item;
}

export function comprobar(respuesta) {
  const s = estado.sesion;
  const item = itemActual();
  const { tipo, nivel, repaso } = s.actual;
  const res = corregir(item, respuesta);
  const metrosAntes = estado.prog.metros;
  let eventos = [];
  if (s.intento === 1) {
    estado.elo = Elo.actualizar(estado.elo, tipo, nivel, res.correcto, dIni());
    ({ prog: estado.prog } = G.registrarRespuesta(estado.prog, { tipo, nivel, acierto: res.correcto, intento: 1 }));
    if (repaso || (estado.prog.tramo[tipo] || 0) === 2) {
      estado.leitner = Leitner.repasar(estado.leitner, tipo, res.correcto, hoy());
    }
    ({ prog: estado.prog, eventos } = G.revisarTramos(estado.prog, estado.elo, tipo, nivelesBase(tipo), dIni(), hoy()));
    for (const e of eventos) {
      if (e.tipo === 'tramo' && e.tramo >= 1) estado.leitner = Leitner.entrar(estado.leitner, tipo, hoy());
    }
    s.resultados.push({ tipo, nivel, acierto: res.correcto, repaso });
    s.eventos.push(...eventos);
  } else {
    ({ prog: estado.prog } = G.registrarRespuesta(estado.prog, { tipo, nivel, acierto: res.correcto, intento: 2 }));
  }
  s.feedback = {
    correcto: res.correcto,
    mensaje: res.mensaje,
    errorTipico: !!res.errorTipico,
    intento: s.intento,
    metros: estado.prog.metros - metrosAntes,
    eventos,
    verPasos: !res.correcto && s.intento === 2,
  };
  s.fase = res.correcto || s.intento === 2 ? 'corregido' : 'fallo';
  guardar();
  return s.feedback;
}

export function reintentar() {
  const s = estado.sesion;
  s.intento = 2;
  s.fase = 'responder';
  s.feedback = { ...s.feedback, oculto: true };
  guardar();
}

export function verSolucion() {
  const s = estado.sesion;
  s.fase = 'corregido';
  s.feedback = { ...s.feedback, verPasos: true };
  guardar();
}

/** Pasa al siguiente ejercicio. Devuelve true si la sesión ha terminado. */
export function siguiente() {
  const s = estado.sesion;
  const anterior = itemActual();
  s.idx += 1;
  if (s.idx >= s.plan.length) {
    terminarSesion();
    return true;
  }
  prepararEjercicio(anterior);
  guardar();
  return false;
}

function terminarSesion() {
  const s = estado.sesion;
  const r = ruta(s.rutaId);
  const { prog, eventos } = G.completarSesion(estado.prog, hoy());
  estado.prog = prog;
  const todos = [...s.eventos, ...eventos];
  estado.prog.rutasCompletadas ||= {};
  if (rutaCompleta(r) && !estado.prog.rutasCompletadas[r.id]) {
    estado.prog.rutasCompletadas = { ...estado.prog.rutasCompletadas, [r.id]: hoy() };
    estado.prog.refugiosPendientes = [...estado.prog.refugiosPendientes, { ruta: r.id, final: true, fecha: hoy() }];
    todos.push({ tipo: 'rutaCompleta', ruta: r.id });
  }
  estado.ultimoResumen = {
    rutaId: s.rutaId,
    aciertos: s.resultados.filter((x) => x.acierto).length,
    total: s.resultados.length,
    metros: estado.prog.metros - s.metrosInicio,
    eventos: todos,
    semana: estado.prog.semanas[claveSemana(hoy())] || 0,
  };
  estado.sesion = null;
  cacheItem = null;
  guardar();
}

export function descartarResumen() {
  estado.ultimoResumen = null;
  guardar();
}

// ---------- Racha y avisos ----------

export function racha() {
  return G.calcularRacha(estado.prog.semanas, hoy(), {
    umbral: config.racha?.umbralSesionesSemana ?? 2,
    comodinesPorTrimestre: config.racha?.comodinesPorTrimestre ?? 1,
    trimestres: config.trimestres || [],
  });
}

/** Mensajes que se muestran una sola vez (comodín usado, racha cortada). */
export function avisosTemporada() {
  const r = racha();
  const avisos = [];
  const prog = estado.prog;
  prog.avisosRacha ||= [];
  if (r.comodines.includes(r.semanaAnterior) && !prog.avisosComodin.includes(r.semanaAnterior)) {
    avisos.push({ tipo: 'verde', texto: 'La semana pasada usamos tu comodín del trimestre: la racha sigue en pie.' });
    prog.avisosComodin = [...prog.avisosComodin, r.semanaAnterior];
  }
  if (r.rotaEn === r.semanaAnterior && !prog.avisosRacha.includes(r.semanaAnterior)) {
    avisos.push({
      tipo: '',
      texto: `Tu racha de ${r.rachaAnterior} ${r.rachaAnterior === 1 ? 'semana' : 'semanas'} se ha cortado. Tu mejor marca (${r.mejor}) sigue ahí, y con ${r.umbral} sesiones esta semana empiezas otra.`,
    });
    prog.avisosRacha = [...prog.avisosRacha, r.semanaAnterior];
  }
  if (avisos.length) guardar();
  return avisos;
}

// ---------- Refugio ----------

export function guardarRefugio(respuestas) {
  const pend = estado.prog.refugiosPendientes;
  estado.prog = {
    ...estado.prog,
    refugios: [...estado.prog.refugios, { fecha: hoy(), hitos: pend, ...respuestas }],
    refugiosPendientes: [],
  };
  guardar();
}

// ---------- Códigos ----------

export const codigoResumen = () => codificarResumen(datosResumen(estado, hoy(), config));
export const codigoProgreso = () => codificarProgreso(estado);
