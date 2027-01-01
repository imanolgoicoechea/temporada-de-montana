// Utilidades de interfaz: creación de nodos, matemáticas, avisos, portapapeles y voz.

/**
 * Crea un elemento. props: class, text, on: { evento: fn }, y cualquier atributo.
 * Los hijos pueden ser nodos, textos, arrays o null (se ignoran).
 */
export function h(tag, props = {}, ...hijos) {
  const svg = ['svg', 'path', 'circle', 'g', 'text', 'rect', 'line', 'polyline', 'polygon', 'a', 'title', 'tspan', 'ellipse'].includes(tag) && props.svg;
  const el = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false || k === 'svg') continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'value' && !svg) el.value = v;
    else if (k === 'checked' && !svg) el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  añadir(el, hijos);
  return el;
}

function añadir(el, hijos) {
  for (const c of hijos.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Atajo para SVG. */
export const s = (tag, props = {}, ...hijos) => h(tag, { ...props, svg: true }, ...hijos);

/** Pinta una lista de tokens matemáticos (ver js/core/tokens.js). */
export function mate(tokens) {
  const frag = document.createDocumentFragment();
  for (const t of tokens || []) {
    if (typeof t === 'string') frag.append(document.createTextNode(t));
    else if (t.br) frag.append(document.createElement('br'));
    else if (t.f) {
      frag.append(h('span', { class: 'frac' }, h('span', { class: 'num' }, mate(t.f)), h('span', { class: 'den' }, mate(t.d))));
    } else if (t.v !== undefined) {
      frag.append(h('var', {}, t.v));
      if (t.e) frag.append(h('sup', {}, String(t.e)));
    }
  }
  return frag;
}

let temporizadorToast = null;
export function toast(msg, ms = 3500) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { el.textContent = ''; }, ms);
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Alternativa para navegadores sin permiso de portapapeles
    const ta = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' });
    ta.value = texto;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/** Lectura en voz alta (es-ES) si el navegador la ofrece. */
export function hablar(texto) {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = 'es-ES';
  const voz = window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('es-es'))
    || window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('es'));
  if (voz) u.voice = voz;
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
  return true;
}

export const vozDisponible = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Icono de altavoz para el botón de escuchar. */
export function iconoVoz() {
  return s('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' },
    s('path', { d: 'M4 9v6h4l5 4V5L8 9z' }), s('path', { d: 'M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12' }));
}

/** Tres marcas de sendero que indican el tramo (base, collado, cumbre). */
export function marcasTramo(tramo, abierto = true) {
  const n = abierto ? tramo + 1 : 0; // base = 1 marca, collado = 2, cumbre = 3
  return h('span', { class: 'tramos', 'aria-hidden': 'true' },
    [0, 1, 2].map((i) => h('span', { class: i < n ? 'marca' : 'marca vacia' })));
}

/** Formato de números con separador de miles (es-ES). */
export const fmt = (n) => new Intl.NumberFormat('es-ES').format(n);
