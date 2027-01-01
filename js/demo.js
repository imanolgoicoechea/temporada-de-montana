// Datos de demostración para enseñar la app (no se usan en el aula).
// - estadoDemo: alumno de 3.º B, n.º 12, con tres semanas de historial y a punto de llegar
//   al collado en ecuaciones de primer grado. Se construye relativo a la fecha de hoy.
// - codigosDemo: códigos de resumen de sus compañeros, para la vista del profesor.

import * as Store from './store.js';
import { mulberry32, int } from './core/rng.js';
import { claveSemana, sumarDias, lunesDeSemana } from './core/dates.js';
import { trimestreDeSemana } from './core/gamification.js';
import { codificarResumen } from './core/codec.js';

/** Las últimas `n` semanas lectivas anteriores a la actual. */
function semanasLectivas(hoy, trimestres, n) {
  const out = [];
  let l = lunesDeSemana(claveSemana(hoy));
  for (let i = 0; i < 60 && out.length < n; i++) {
    l = sumarDias(l, -7);
    const k = claveSemana(l);
    if (!trimestres.length || trimestreDeSemana(k, trimestres) >= 0) out.push(k);
  }
  return out.reverse();
}

export function estadoDemo(config, hoy) {
  const semanas = semanasLectivas(hoy, config.trimestres || [], 3);
  const inicio = lunesDeSemana(semanas[0] || claveSemana(hoy));
  const e = Store.estadoInicial(config, { grupo: 'B', lista: 12 }, inicio);
  const p = e.prog;
  p.semanas = Object.fromEntries([...semanas.map((k) => [k, 2]), [claveSemana(hoy), 1]]);
  p.sesionesTotales = 7;
  p.respuestas = { 'ec1:1': 40, 'ec1:2': 4, 'alg:1': 12, 'alg:2': 12 };
  p.intentos = 68;
  p.aciertos = 55;
  p.metros = 7 * 100 + 55 * 10 + 6 * 5 + 200;
  p.bonusSemana = semanas[1] ? { [semanas[1]]: true } : {};
  const rng = mulberry32(12);
  p.ultimas = Array.from({ length: 36 }, () => rng() < 0.8);
  e.elo = {
    theta: { ec1: 0.86, alg: 0.7 }, // un acierto más en N2 → collado
    n: { ec1: 44, alg: 44 },
    d: {},
  };
  e.leitner = { alg: { caja: 2, proxima: hoy } };
  return e;
}

/** Códigos de resumen de los compañeros del grupo (todos menos `excluir`). */
export function codigosDemo(config, hoy, grupo = 'B', excluir = 12) {
  const rng = mulberry32(2026);
  const sem = claveSemana(hoy);
  const antiguas = semanasLectivas(hoy, config.trimestres || [], 3);
  const lineas = [];
  const total = config.alumnosPorGrupo || 25;
  for (let lista = 1; lista <= total; lista++) {
    if (lista === excluir) continue;
    const sesiones = int(rng, 3, 10);
    const u = rng();
    const ec1 = u < 0.2 ? 1 : u < 0.7 ? 2 : 3; // base, collado o cumbre (+1 = abierto)
    const ec2 = rng() < 0.6 ? int(rng, 1, 2) : 0;
    const datos = {
      grupo, lista, semana: sem,
      sesionesTotales: sesiones,
      sesionesSemana: rng() < 0.15 ? 0 : int(rng, 1, 3),
      racha: int(rng, 0, 3),
      mejorSemana: int(rng, 2, 4),
      tipos: {
        ec1: { tramo: ec1, nivel: ec1 === 1 ? int(rng, 0, 1) : ec1 === 2 ? 2 : 3 },
        ec2: { tramo: ec2, nivel: ec2 === 2 ? 2 : 0 },
        sis: { tramo: 0, nivel: 0 },
        alg: { tramo: 2, nivel: 1 },
      },
      acierto: 5 * int(rng, 14, 18),
      metros: 100 * int(rng, 8, 30),
    };
    lineas.push(codificarResumen(datos));
    // Algunos alumnos con un código antiguo: si siguen en base, aparece el aviso de refuerzo.
    if (ec1 === 1 && antiguas[0]) {
      lineas.push(codificarResumen({
        ...datos, semana: antiguas[0], sesionesTotales: Math.max(0, sesiones - 4), sesionesSemana: 2,
        tipos: { ...datos.tipos, ec2: { tramo: 0, nivel: 0 } }, // el 2.º grado se abrió después
      }));
    }
  }
  return lineas.join('\n');
}
