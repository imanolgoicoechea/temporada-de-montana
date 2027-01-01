// Códigos para mover información sin servidor.
//
// 1) Código de resumen (para el profesor): TM1-XXXX-XXXX-XXXX-XXXX (23 caracteres).
//    72 bits de datos + CRC-8, en base32 de Crockford. No lleva el nombre del alumno:
//    solo grupo y número de lista (dato seudonimizado que trata el centro).
//    El CRC detecta errores de copia, pero no impide manipular el código: el resumen
//    es formativo y no cuenta para la nota.
//
// 2) Código de progreso (copia de seguridad / cambiar de dispositivo): TP1.<base64url>
//    Estado completo en JSON comprimido (deflate-raw) + CRC-32. No incluye las
//    reflexiones del refugio, que nunca salen del dispositivo.

import { claveSemana, semanaISO } from './dates.js';
import { calcularRacha, mejorSemana, porcentajeAcierto } from './gamification.js';

export const TIPOS_CODIGO = ['ec1', 'ec2', 'sis', 'alg']; // orden fijo dentro del código
export const GRUPOS = ['A', 'B', 'C', 'D'];

const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // base32 de Crockford

// Campos del resumen y su número de bits (total 72).
const CAMPOS = [
  ['grupo', 2], ['lista', 6], ['anio4', 2], ['semana', 6],
  ['sesionesTotales', 9], ['sesionesSemana', 4], ['racha', 6], ['mejorSemana', 4],
  ['tiposEmpaquetados', 18], ['acierto5', 5], ['metrosCentenas', 10],
];
const BITS_DATOS = CAMPOS.reduce((s, [, b]) => s + b, 0); // 72
const SIN_DATOS_ACIERTO = 31;

// ---------- CRC ----------

export function crc8(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
  }
  return crc;
}

const TABLA32 = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLA32[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------- Código de resumen ----------

const cap = (v, bits) => Math.max(0, Math.min((1 << bits) - 1, Math.round(v)));

/** Datos del resumen a partir del estado del alumno. */
export function datosResumen(estado, hoy, config) {
  const prog = estado.prog;
  const sem = claveSemana(hoy);
  const r = calcularRacha(prog.semanas, hoy, {
    umbral: config.racha?.umbralSesionesSemana ?? 2,
    comodinesPorTrimestre: config.racha?.comodinesPorTrimestre ?? 1,
    trimestres: config.trimestres || [],
  });
  const abiertos = new Set(estado.abiertos.map((k) => k.split(':')[0]));
  const tipos = {};
  for (const t of TIPOS_CODIGO) {
    tipos[t] = { tramo: abiertos.has(t) ? 1 + (prog.tramo[t] || 0) : 0, nivel: prog.dominado[t] || 0 };
  }
  return {
    grupo: estado.perfil.grupo,
    lista: estado.perfil.lista,
    semana: sem,
    sesionesTotales: prog.sesionesTotales,
    sesionesSemana: prog.semanas[sem] || 0,
    racha: r.actual,
    mejorSemana: mejorSemana(prog.semanas),
    tipos,
    acierto: porcentajeAcierto(prog),
    metros: prog.metros,
  };
}

export function codificarResumen(d) {
  const g = GRUPOS.indexOf(d.grupo);
  if (g < 0) throw new Error(`Grupo no válido: ${d.grupo}`);
  if (!(d.lista >= 1 && d.lista <= 40)) throw new Error(`N.º de lista no válido: ${d.lista}`);
  const { anio, semana } = (() => {
    const [a, w] = d.semana.split('-W').map(Number);
    return { anio: a, semana: w };
  })();
  let empaquetado = 0;
  for (const t of TIPOS_CODIGO) {
    const { tramo = 0, nivel = 0 } = d.tipos[t] || {};
    empaquetado = empaquetado * 20 + (Math.min(3, tramo) * 5 + Math.min(4, nivel));
  }
  const valores = {
    grupo: g,
    lista: d.lista,
    anio4: anio % 4,
    semana,
    sesionesTotales: d.sesionesTotales,
    sesionesSemana: d.sesionesSemana,
    racha: d.racha,
    mejorSemana: d.mejorSemana,
    tiposEmpaquetados: empaquetado,
    acierto5: d.acierto == null ? SIN_DATOS_ACIERTO : Math.round(d.acierto / 5),
    metrosCentenas: Math.floor(d.metros / 100),
  };
  let v = 0n;
  for (const [campo, bits] of CAMPOS) v = (v << BigInt(bits)) | BigInt(cap(valores[campo], bits));
  const bytes = [];
  for (let i = BITS_DATOS / 8 - 1; i >= 0; i--) bytes.push(Number((v >> BigInt(8 * i)) & 0xffn));
  v = (v << 8n) | BigInt(crc8(bytes));
  let s = '';
  for (let i = 0; i < 16; i++) s = ALFABETO[Number(v & 31n)] + s, (v >>= 5n);
  return `TM1-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}`;
}

/** Normaliza lo pegado: mayúsculas, sin espacios ni guiones, O→0, I/L→1. */
function normalizar(codigo) {
  return String(codigo).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

/**
 * Lee un código de resumen. `hoy` sirve para saber el año completo (el código guarda año mod 4).
 * Devuelve { ok: true, datos } o { ok: false, error }.
 */
export function decodificarResumen(codigo, hoy) {
  const s = normalizar(codigo);
  if (!s.startsWith('TM1')) return { ok: false, error: 'No es un código de resumen (debe empezar por TM1).' };
  const cuerpo = s.slice(3);
  if (cuerpo.length !== 16) return { ok: false, error: 'Al código le faltan o le sobran caracteres.' };
  let v = 0n;
  for (const ch of cuerpo) {
    const k = ALFABETO.indexOf(ch);
    if (k < 0) return { ok: false, error: `Carácter no válido: «${ch}».` };
    v = (v << 5n) | BigInt(k);
  }
  const crc = Number(v & 0xffn);
  let datos = v >> 8n;
  const bytes = [];
  for (let i = BITS_DATOS / 8 - 1; i >= 0; i--) bytes.push(Number((datos >> BigInt(8 * i)) & 0xffn));
  if (crc8(bytes) !== crc) return { ok: false, error: 'El código no es correcto: revisa que esté bien copiado.' };
  const val = {};
  for (const [campo, bits] of [...CAMPOS].reverse()) {
    val[campo] = Number(datos & ((1n << BigInt(bits)) - 1n));
    datos >>= BigInt(bits);
  }
  const tipos = {};
  let emp = val.tiposEmpaquetados;
  for (const t of [...TIPOS_CODIGO].reverse()) {
    const x = emp % 20;
    emp = Math.floor(emp / 20);
    tipos[t] = { tramo: Math.floor(x / 5), nivel: x % 5 };
  }
  const anioHoy = semanaISO(hoy).anio;
  let anio = anioHoy - ((anioHoy - val.anio4) % 4 + 4) % 4;
  if (anio === anioHoy - 3) anio = anioHoy + 1; // por si el reloj del alumno va adelantado
  if (val.lista < 1 || val.lista > 40 || val.semana < 1 || val.semana > 53) {
    return { ok: false, error: 'El código no es correcto: revisa que esté bien copiado.' };
  }
  return {
    ok: true,
    datos: {
      grupo: GRUPOS[val.grupo],
      lista: val.lista,
      semana: `${anio}-W${String(val.semana).padStart(2, '0')}`,
      sesionesTotales: val.sesionesTotales,
      sesionesSemana: val.sesionesSemana,
      racha: val.racha,
      mejorSemana: val.mejorSemana,
      tipos,
      acierto: val.acierto5 === SIN_DATOS_ACIERTO ? null : val.acierto5 * 5,
      metros: val.metrosCentenas * 100,
    },
  };
}

// ---------- Código de progreso ----------

const aBase64url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const deBase64url = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

async function transformar(bytes, stream) {
  const r = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await r.arrayBuffer());
}

/** Estado que viaja en el código: todo menos las reflexiones del refugio. */
export function estadoExportable(estado) {
  return { ...estado, prog: { ...estado.prog, refugios: [] } };
}

export async function codificarProgreso(estado) {
  const json = new TextEncoder().encode(JSON.stringify(estadoExportable(estado)));
  let flag = 0;
  let datos = json;
  if (typeof CompressionStream !== 'undefined') {
    try { datos = await transformar(json, new CompressionStream('deflate-raw')); flag = 1; } catch { datos = json; flag = 0; }
  }
  const c = crc32(json);
  const out = new Uint8Array(1 + datos.length + 4);
  out[0] = flag;
  out.set(datos, 1);
  new DataView(out.buffer).setUint32(1 + datos.length, c);
  return `TP1.${aBase64url(out)}`;
}

export async function decodificarProgreso(codigo) {
  const s = String(codigo).trim().replace(/\s+/g, '');
  if (!s.startsWith('TP1.')) return { ok: false, error: 'No es un código de progreso (debe empezar por TP1.).' };
  try {
    const bytes = deBase64url(s.slice(4));
    if (bytes.length < 6) throw new Error('corto');
    const flag = bytes[0];
    const datos = bytes.subarray(1, bytes.length - 4);
    const c = new DataView(bytes.buffer, bytes.byteOffset).getUint32(bytes.length - 4);
    let json = datos;
    if (flag === 1) {
      if (typeof DecompressionStream === 'undefined') return { ok: false, error: 'Este navegador no puede leer códigos comprimidos.' };
      json = await transformar(datos, new DecompressionStream('deflate-raw'));
    }
    if (crc32(json) !== c) throw new Error('crc');
    const estado = JSON.parse(new TextDecoder().decode(json));
    if (!estado || estado.version !== 1 || !estado.perfil) throw new Error('version');
    return { ok: true, estado };
  } catch {
    return { ok: false, error: 'El código de progreso no es correcto o está incompleto: cópialo entero.' };
  }
}
