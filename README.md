# Temporada de montaña

Aplicación web instalable (PWA) para practicar Matemáticas de 3.º de ESO en sesiones cortas, con dificultad adaptativa, repaso espaciado e intercalado y una capa de juego privada (sin clasificaciones). Cada bloque del curso es una ruta de montaña de Asturias.

**App:** https://imanolgoicoechea.github.io/temporada-de-montana/ · **Demostración:** añade `#/demo` al final del enlace.

Esta versión incluye la ruta 3 (Peña Ubiña: ecuaciones de 1.º y 2.º grado y sistemas) y una ruta de repaso de muestra (ruta 2, Picu Pienzu: expresiones algebraicas). El mapa muestra las nueve rutas del curso.

- HTML + CSS + JavaScript en módulos ES. Sin framework, sin compilación y sin dependencias.
- Sin servidor, sin cuentas, sin cookies ni analítica. Ninguna petición de red salvo los archivos de la propia app.
- Funciona sin conexión tras la primera carga, en Chromebook, Android, iOS (Safari ≥ 16.4) y ordenador.

Guía de uso para alumnado y profesorado: [`docs/GUIA.md`](docs/GUIA.md).

## Qué hace

- **Ejercicios generados** a partir de la solución (resultado siempre exacto), con respuesta escrita (enteros, fracciones, decimales, «no tiene solución»), resolución paso a paso y detección de errores habituales con una explicación específica.
- **Dificultad adaptativa** con un modelo tipo Elo: elige en cada ejercicio el nivel que deja el acierto en torno al 80 %.
- **Repaso espaciado** (cajas de Leitner, intervalos de 1, 3, 7, 14 y 28 días) e intercalado: cada sesión de 12 ejercicios mezcla la ruta actual con repasos, sin más de dos seguidos del mismo tipo.
- **Progreso privado:** tramos de dominio (base, collado, cumbre), metros de desnivel por constancia y persistencia, racha semanal con comodín, refugios para reflexionar. Nadie se compara con nadie.
- **Vista del profesor:** el alumnado copia un código corto (grupo + n.º de lista, sin nombre) y el profesor lo pega para ver el progreso del grupo, con avisos y exportación a CSV. La meta común del grupo se proyecta sin datos individuales.
- **Accesibilidad:** tamaño de letra, alto contraste, interlineado amplio, modo oscuro, lectura en voz alta y uso completo con teclado.

## Probarlo en local

Los módulos ES y el service worker necesitan un servidor (no basta con abrir `index.html`):

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

Tests de la lógica (Node ≥ 20): `npm test` (equivale a `node --test test/*.test.js`).

## Publicarlo en GitHub Pages

1. En *Settings → Pages*, elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
2. La app queda en `https://<usuario>.github.io/<repositorio>/`. Todas las rutas son relativas, así que funciona en esa subcarpeta.
3. Cada vez que publiques cambios, sube la constante `VERSION` de `sw.js` para que los dispositivos descarguen la versión nueva (la verán en la siguiente carga).

## Editar `config.json`

| Clave | Para qué sirve |
|---|---|
| `grupos`, `alumnosPorGrupo` | Grupos de 3.º y tamaño usado para la meta de clase. |
| `trimestres` | Fechas de inicio y fin. Las semanas con menos de 3 días lectivos no cuentan ni rompen la racha. |
| `sesion.ejercicios`, `sesion.proporcionRepaso` | 12 ejercicios por sesión; un tercio de repaso si hay repasos vencidos. |
| `racha` | Umbral de sesiones por semana (2) y comodines por trimestre (1). |
| `metaTravesia` | Sesiones por alumno y semana, semanas del trimestre e hitos de la travesía. En `recompensa` se escribe lo que el grupo elija en cada hito. |
| `objetivoSeleccion` | Probabilidad objetivo para elegir el nivel (0,75). Con 0,80 el acierto real en simulación subía al 83-87 %; con 0,75 queda en torno al 80 %. |
| `dificultadInicial` | Dificultad inicial de cada nivel en el modelo Elo. |
| `rutas` | Las 9 rutas del curso. Solo las que tienen `activa: true` y tipos de ejercicio se pueden practicar. |
| `inicial` | Niveles abiertos al empezar y estado del repaso de muestra. |
| `aperturas` | Códigos que el profesor da en clase y niveles que abre cada uno. Se comparan sin tildes, espacios ni mayúsculas. |

## Estructura

```
index.html, manifest.webmanifest, sw.js, config.json
css/app.css
js/main.js          arranque y vistas por hash
js/app.js           acciones del alumno (une lógica y persistencia)
js/store.js         localStorage («temporada.v1»; el profesor usa «temporada.profesor.v1»)
js/demo.js          datos de demostración (#/demo)
js/core/            lógica pura y probada: fracciones, respuestas, Elo, Leitner, sesiones,
                    gamificación, códigos, vista del profesor, fechas
js/items/           generadores de ejercicios (ec1, ec2, sis, alg) y problemas contextualizados
js/ui/              vistas: inicio, mapa, ruta, sesión (con teclado), fin, refugio, progreso, ajustes, profesor
test/               node --test
```

## Demostración

- Abre `#/demo`: carga a 3.º B, n.º 12, con tres semanas de racha y a un acierto del collado en ecuaciones de primer grado. El historial se calcula respecto a la fecha del día.
- Recorrido sugerido: ruta Peña Ubiña → código `UBINA-1` → sesión con un error habitual y su explicación → acierto en 1.er grado y llegada al collado → refugio → *Mi progreso*, copiar el código para el profesor → *Ajustes → Vista del profesor* → *Cargar datos de ejemplo* + pegar el código → *Proyectar la travesía*.

## Limitaciones conocidas

- El código de resumen detecta errores de copia, pero no impide manipularlo: es formativo y no debe contar para la nota.
- Los códigos de apertura están en `config.json`, que cualquiera puede leer.
- La lectura en voz alta depende de las voces en español instaladas en el dispositivo.
- La meta de clase usa las sesiones totales de cada código; habría que contar solo las del trimestre.
- Sin servidor no hay copia central del progreso: si se borran los datos del navegador sin haber guardado el código de progreso, se pierde.
