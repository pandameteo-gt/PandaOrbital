# Meteorología

El módulo empieza desconectado y muestra «Datos meteorológicos no disponibles». La persona puede conectar Open-Meteo (CC BY 4.0, uso no comercial). La meteorología nunca cambia la clasificación astronómica.

## Conectar productos WRF propios

Publica un JSON en el mismo sitio y pon su ruta en `WRF_URL`, en `js/meteo.js`. Las horas van en milisegundos UTC y los datos ausentes en `null`:

    { "fuente": "WRF MeteoPanda", "enlace": null, "emitido": 1798046400000,
      "horas": [{ "t": 1798050000000, "total": 40, "baja": 10, "media": 20, "alta": 30, "humedad": 70, "lluvia": 0, "viento": 12 }] }

Unidades: nubosidad y humedad en %, lluvia en mm, viento en km/h. Este formato es para un solo punto: para todo el país habrá que elegir el punto de malla más cercano dentro de `pronostico(lugar)`. También hay que ajustar la mención «CC BY 4.0» de la vista de pasos a la licencia de tus datos.
