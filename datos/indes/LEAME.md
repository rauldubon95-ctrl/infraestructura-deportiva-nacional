# Instalaciones del INDES

Transcrito del memorando DI-M-189-2019 del Instituto Nacional de los Deportes (12 de noviembre de 2019), documento
[332552](https://transparencia.gob.sv/descarga_archivo.php?id=MzMyNTUy&inst=332552) de transparencia.gob.sv. Es un escaneo: se leyó y se comparó renglón por renglón con la imagen.
El original trae nombres de personas; aquí solo van las instalaciones.

## `instalaciones.csv`
| Columna | Qué trae |
|---|---|
| `numero` | zona y renglón en la lista: SS San Salvador, OC occidente, PC zona paracentral y central, OR oriente |
| `nombre`, `direccion`, `tiene` | lo que dice el documento, con ortografía corregida |
| `departamento`, `distrito` | según la dirección |
| `lat`, `lng` | **no vienen en el documento**: se buscaron en OpenStreetMap y Overture Maps |
| `ubicacion` | `exacta`, `probable` o vacía si no se pudo ubicar |
| `como` | con qué se identificó cada punto |

Son 37 instalaciones y 35 están ubicadas, tres de ellas como «probable»: Cara Sucia, béisbol de La Unión y Pasaquina.

## Sin ubicar
- **SS-10, Estadio Azteca de Ilopango.** No aparece en los mapas abiertos y la dirección no alcanza.
- **OC-4, «Texistepeque».** El documento se contradice: ese distrito es de Santa Ana y la dirección es de Armenia, Sonsonate. Por eso no lleva departamento.

## Límites
- Es una lista de 2019. No dice en qué estado está cada una, y pudo haber cambios.
- No trae ninguna en Morazán. Eso no prueba que no haya: puede ser una omisión del documento.
- No es el inventario de todo lo público: faltan las canchas municipales y escolares.
- Ocho puntos no tienen un espacio deportivo dibujado a menos de 60 m en OpenStreetMap: SS-1, SS-2, OC-1, OC-5, PC-1, PC-11, OR-2 y OR-4. Conviene verificarlos en campo.

Para corregir un punto, cambie el CSV y corra `python analisis/publicar_capas.py analisis/datos` y `python analisis/traslado.py analisis/datos`.
