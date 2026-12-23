# Metodología

**Tiempo.** Todo se calcula en UTC, en milisegundos. La zona horaria del observador (`America/Guatemala` en Guatemala) solo se aplica al mostrar.

**Elementos.** GP de CelesTrak en CSV con campos OMM. Se admiten OMM en JSON y TLE para importar. Los números NORAD son enteros de 1 a 9 dígitos.

**Propagación.** SGP4/SDP4 de Satellite.js 7.2.0. La salida TEME se gira a un marco fijo a la Tierra con GMST (IAU-82). Se desprecian el movimiento del polo y UT1−UTC.

**Observador.** Elipsoide WGS-84. La elevación es geométrica, sin refracción: cerca del horizonte un objeto real se ve cerca de medio grado más alto.

**Búsqueda de pasos.** Muestreo de 1/90 del período, menor en órbitas excéntricas y de 10 min como máximo. Los máximos locales se afinan por sección áurea y los cruces de 0° por bisección, ambos a 50 ms.

**Sol.** Fórmula de baja precisión de Vallado. **Luna**: serie abreviada de Meeus, solo para fase y altura.

**Sombra.** Se comparan los discos aparentes del Sol y de la Tierra desde el satélite: fracción tapada 0, luz; intermedia, penumbra; 1, umbra. El eje polar se escala para tratar el elipsoide como esfera. No incluye la atmósfera.

**Intervalo potencialmente visible.** Elevación ≥ mínima (10° inicial), Sol ≤ umbral (−6°, −12° o −18°) y satélite fuera de la umbra. Los tramos de menos de unos 7 s en un paso normal pueden omitirse.

**Clasificación** (criterios propios, en `js/nucleo/pasos.js`):

| Clase | Condición |
| --- | --- |
| Favorable | Hay intervalo visible, llega a 30° en él, dura 60 s o más y está a menos de 3000 km |
| Limitado | Hay intervalo visible, pero falla alguna de las anteriores |
| No iluminado | Hubo cielo oscuro sobre la elevación mínima, pero en la umbra |
| Diurno | El cielo estuvo claro mientras superaba la elevación mínima |
| Muy bajo | Nunca alcanza la elevación mínima |

**Brillo.** Desconocido. No se estiman magnitudes.

**Vigencia.** Aviso a partir de 3 días y «antiguo» a partir de 7 en LEO; 7 y 21 en el resto. Son umbrales de la aplicación, no límites físicos.
