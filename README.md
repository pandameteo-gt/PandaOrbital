# PandaOrbital

Rastreador de satélites y calculador de pasos potencialmente visibles desde Guatemala y el mundo.
Parte del ecosistema **MeteoPanda**, junto a [CosmoPanda](https://pandameteo-gt.github.io/CosmoPanda/) y [Cosmo Explorer](https://pandameteo-gt.github.io/PandaInterplanetario/).

Dirección prevista: https://pandameteo-gt.github.io/PandaOrbital/

## Qué hace

- **Pasos**: próximos pasos a 24 horas, 3 o 7 días, con aparición, máximo, desaparición, intervalo potencialmente visible, iluminación, carta del cielo animada, calendario ICS y cuenta regresiva.
- **Mapa**: posición, órbita anterior y siguiente, huella, día y noche, control del tiempo, seguimiento y vista 3D.
- **Aprende**: diez temas con sus fuentes.
- **Fuentes**: vigencia del catálogo, método, precisión medida, límites y licencias.

Funciona como sitio estático: sin servidor propio, claves, cookies ni analítica.

## Usar en tu equipo

Requiere Node.js 24 o posterior. No hace falta instalar dependencias para ejecutar ni probar.

    npm run servir     # http://localhost:8123/
    npm test           # pruebas automáticas

Solo para mantenimiento:

    npm install && npm run vendor   # regenera js/vendor y data/geo/mundo.json
    npm run catalogos               # actualiza CelesTrak (omite lo descargado hace menos de 3 h)

## Publicar en GitHub Pages

1. Crea el repositorio público `PandaOrbital` y sube la rama `main`.
2. En *Settings > Pages > Source* elige **GitHub Actions**.
3. Ejecuta *Actualizar datos y publicar* desde *Actions*.

El flujo se repite cada 4 horas. Los datos nuevos van en la publicación, no en el historial de Git.
GitHub desactiva los flujos programados de repositorios públicos tras 60 días sin actividad: si ocurre, reactívalo en *Actions*. La aplicación avisa cuando el catálogo tiene más de 24 horas.

### Si CelesTrak devuelve un error

El actualizador se detiene al primer error, no reintenta y conserva la última descarga válida. El flujo termina en rojo para avisarte.
Los errores 5xx o de red esperan al ciclo siguiente. Los 3xx y 4xx bloquean las consultas hasta que alguien los revise: corrige la causa y ejecuta el flujo a mano marcando *reanudar*.

## Estructura

| Ruta | Contenido |
| --- | --- |
| `js/nucleo/` | Motor científico, sin dependencias de la interfaz |
| `js/obrero.js` | Web Worker de pasos y posiciones |
| `js/vistas/` | Interfaz |
| `data/orbital/` | CSV de CelesTrak sin modificar y su manifiesto |
| `tools/` | Actualización, empaquetado y validación |
| `docs/` | [Metodología](docs/METODOLOGIA.md), [validación](docs/VALIDACION.md) y [meteorología](docs/METEOROLOGIA.md) |

## Créditos

**PandaOrbital, MeteoPanda.** Desarrollado por Joel Ixcamparij. Guatemala, 2026.
Proyecto independiente de divulgación científica y astronómica. Licencias de terceros en [LICENSES.txt](LICENSES.txt).
