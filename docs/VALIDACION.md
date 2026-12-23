# Validación

Realizada el 23 de diciembre de 2026. Resultados completos en [validacion-2026-12-23.txt](validacion-2026-12-23.txt).

| Comprobación | Referencia | Resultado |
| --- | --- | --- |
| SGP4/SDP4 | `tcppver.out`, Vallado y otros (2006): 33 satélites, 666 estados | Máx. 1.2 × 10⁻⁷ km |
| 987 pasos, 5 lugares, 17 satélites | Skyfield 1.55, mismos elementos | Máx. 0.65 s, 0.011° en elevación y 0.04 km |
| 202 entradas y salidas de sombra | Trazado de rayos con DE421 y WGS-84 | Mediana 0.05 s, máx. 1.2 s |
| Altura del Sol, 2026 a 2035 | DE421 | Máx. 0.008° |
| Iluminación lunar | DE421 | Máx. 0.05 puntos porcentuales |
| ISS, 33 pasos sobre la Ciudad de Guatemala en 7 días | Efeméride OEM de NASA/JSC | 2 a 9 s en hora, hasta 0.49° en elevación máxima |

Tres pasos de POLAR (12 a 15 h, órbita muy elíptica) no aparecen en el buscador de Skyfield, pero su elevación en el máximo coincide.

La efeméride de la NASA era una predicción del 18 de diciembre: la diferencia mezcla el error de ambas fuentes. Vale para la ISS en esos días y no se extiende a otros satélites.

## No comprobado

- **App Spot the Station.** La web de la NASA ya no publica tablas de pasos. Se usó en su lugar la trayectoria de NASA/JSC.
- **Observación real** de un paso.
- **Teléfonos físicos.** Se probó un teléfono emulado (390 × 844, CPU 4 veces más lenta): 60 cuadros por segundo en el mapa y de 35 a 50 con 11 137 Starlink. Los Web Workers pueden no haber sufrido esa reducción.
- **Brújula, geolocalización y notificaciones** en dispositivos reales. La matemática de orientación sí tiene pruebas.

## Repetir

    python -m pip install skyfield sgp4 numpy
    node tools/validacion/exportar.mjs salida.json
    python tools/validacion/comparar.py salida.json de421.bsp ISS.OEM_J2K_EPH.txt

`de421.bsp`: https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de421.bsp
OEM: https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt
