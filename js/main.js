// Arranque: carga la configuración, el estado guardado y gestiona las vistas por hash.

import * as App from './app.js';
import * as Store from './store.js';
import { h } from './ui/dom.js';
import { vistaInicio } from './ui/inicio.js';
import { vistaMapa } from './ui/mapa.js';
import { vistaRuta } from './ui/ruta.js';
import { vistaSesion } from './ui/sesion.js';
import { vistaFin } from './ui/fin.js';
import { vistaRefugio } from './ui/refugio.js';
import { vistaProgreso } from './ui/progreso.js';
import { vistaAjustes, aplicarAjustes } from './ui/ajustes.js';
import { vistaProfesor } from './ui/profesor.js';
import { estadoDemo } from './demo.js';

const main = document.getElementById('vista');
const SIN_NAV = new Set(['inicio', 'sesion', 'fin', 'refugio', 'profesor']);
const SIN_PERFIL = new Set(['inicio', 'profesor', 'demo']);
const TITULOS = {
  inicio: 'Bienvenida', mapa: 'Tu temporada', ruta: 'Ruta', sesion: 'Sesión', fin: 'Sesión completada',
  refugio: 'Refugio', progreso: 'Mi progreso', ajustes: 'Ajustes', profesor: 'Vista del profesor',
};

function almacen() {
  try {
    const k = '__prueba__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return Store.memoria(); // p. ej., navegación privada con almacenamiento bloqueado
  }
}

const nav = (hash) => {
  if (location.hash === hash) render({ cambio: true });
  else location.hash = hash;
};

function rutaActual() {
  const partes = (location.hash || '#/').replace(/^#\/?/, '').split('/');
  return { nombre: partes[0] || '', param: partes[1] };
}

let ultimaRuta = '';

function render(opts = {}) {
  const { nombre, param } = rutaActual();
  if (nombre === 'demo') {
    // Estado de demostración: #/demo
    if (!App.hayPerfil() || window.confirm('Se sustituirá el progreso de este dispositivo por el de demostración (3.º B, n.º 12). ¿Seguir?')) {
      App.sustituirEstado(estadoDemo(App.cfg(), App.hoy()));
      aplicarAjustes(App.estado.ajustes);
    }
    location.replace('#/mapa');
    return;
  }
  if (!App.hayPerfil() && !SIN_PERFIL.has(nombre)) { location.replace('#/inicio'); return; }
  if (App.hayPerfil() && (nombre === '' || nombre === 'inicio')) { location.replace('#/mapa'); return; }
  if (!TITULOS[nombre]) { location.replace('#/mapa'); return; }

  const redibujar = (o = {}) => render(o);
  let vista;
  switch (nombre) {
    case 'inicio': vista = vistaInicio(nav); break;
    case 'mapa': vista = vistaMapa(nav); break;
    case 'ruta': vista = vistaRuta(param, nav, redibujar); break;
    case 'sesion': vista = vistaSesion(nav, redibujar); break;
    case 'fin': vista = vistaFin(nav); break;
    case 'refugio': vista = vistaRefugio(nav); break;
    case 'progreso': vista = vistaProgreso(nav, redibujar); break;
    case 'ajustes': vista = vistaAjustes(nav, redibujar); break;
    case 'profesor': vista = vistaProfesor(nav, redibujar); break;
    default: vista = h('p', {}, 'Página no encontrada.');
  }
  // Una vista puede haber redirigido (p. ej., sesión ya terminada).
  if (rutaActual().nombre !== nombre) return;

  const cambio = opts.cambio || location.hash !== ultimaRuta;
  ultimaRuta = location.hash;
  main.replaceChildren(vista);
  main.classList.toggle('ancho', nombre === 'sesion' || nombre === 'profesor');
  document.body.classList.toggle('sin-nav', SIN_NAV.has(nombre));
  document.title = `${TITULOS[nombre]} · Temporada de montaña`;
  for (const a of document.querySelectorAll('.nav a')) {
    const activo = a.dataset.ruta === nombre || (nombre === 'ruta' && a.dataset.ruta === 'mapa');
    if (activo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (cambio || opts.arriba) window.scrollTo(0, 0);
  const objetivo = opts.enfocar ? main.querySelector(opts.enfocar) : null;
  if (objetivo) objetivo.focus({ preventScroll: !opts.enfocarConScroll && !cambio });
  else if (cambio) (main.querySelector('h1') || main).focus?.({ preventScroll: true });
}

async function arrancar() {
  let config;
  try {
    const r = await fetch('config.json', { cache: 'no-cache' });
    config = await r.json();
  } catch {
    main.replaceChildren(h('p', {}, 'No se ha podido cargar la configuración. Recarga la página.'));
    return;
  }
  App.iniciar(config, almacen());
  if (App.estado) aplicarAjustes(App.estado.ajustes);
  // Los h1 reciben el foco al cambiar de vista (lectores de pantalla).
  new MutationObserver(() => main.querySelectorAll('h1:not([tabindex])').forEach((x) => x.setAttribute('tabindex', '-1')))
    .observe(main, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => render());
  render({ cambio: true });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sin modo sin conexión: la app funciona igual */ });
  }
}

arrancar();
