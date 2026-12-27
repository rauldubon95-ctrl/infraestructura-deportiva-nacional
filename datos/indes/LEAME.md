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

## `deportes.csv`
Los deportes que aparecen con nombre propio en las tablas de presupuesto de federaciones y asociaciones de tres memorias de labores: 2014-2019 (documento 319425, página 111 del archivo), 2020-2021 (452258, páginas 84 y 85) y
2021-2022 (512513, páginas 110 y 111). Las columnas `memoria_…` dicen en cuáles aparece.

- `donde` (cancha, gimnasio, piscina…) es **una clasificación nuestra**, según dónde se practica normalmente cada deporte. El INDES no la da.
- `etiquetas` son las de OpenStreetMap que se cuentan como ese deporte. Vacía: el mapa no lo distingue.
- Las piscinas se cuentan aparte. «De 25 metros» son las que miden 24.5 o más en su lado mayor, con medio metro de holgura por cómo se dibujan (supuesto). No quiere decir que sean deportivas.
- `adaptado`: el INDES lo lista entre las asociaciones de personas con discapacidad.
- El fútbol solo aparece con renglón propio en 2014-2019. No se sabe por qué falta en las otras dos.
- Quedan fuera las entidades de varios deportes (Comité Olímpico, Comité Paralímpico, Olimpiadas Especiales, asociaciones de personas sordas, con discapacidad intelectual o con parálisis cerebral) y tres siglas cuyo
  significado no se encontró: ADUSAL, ASDEPORTE y ADBRUJOS.
- Esas tablas traen montos. Aquí no se transcribieron.

## `historia.csv`
Hechos con fecha, detalle, fuente y enlace. Solo entra lo que se leyó en el documento o la nota citada. No es una historia completa.

Tras cambiar cualquiera de los dos, corra `python analisis/deportes.py analisis/datos`.
