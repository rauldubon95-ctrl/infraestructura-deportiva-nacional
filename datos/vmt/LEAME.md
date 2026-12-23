# Buses y microbuses: documentos del VMT

Transcrito a mano de documentos escaneados del Viceministerio de Transporte en transparencia.gob.sv. `analisis/movilidad.py` comprueba que las sumas cuadren.
Los originales pueden traer nombres de personas: aquí solo van rutas y conteos.

## `sv_padron.csv`, por departamento
| Columnas | Fecha | Total | Documento |
|---|---|---|---|
| `autobuses_2015`, `microbuses_2015` | octubre de 2015 | 7,016 y 3,498 inscritos | [107042](https://transparencia.gob.sv/descarga_archivo.php?id=MTA3MDQy&inst=107042) |
| `autobuses_2026`, `microbuses_2026` | 16 de abril de 2026 | 6,334 y 3,176 inscritos | [655087](https://transparencia.gob.sv/descarga_archivo.php?id=NjU1MDg3&inst=655087) |
| `permisos_autobus_2026`, `permisos_microbus_2026` | enero de 2026 | 6,008 y 3,084 permisos de línea vigentes | [657330](https://transparencia.gob.sv/descarga_archivo.php?id=NjU3MzMw&inst=657330) |

Inscrito no es lo mismo que en servicio: Cuscatlán tiene 226 unidades inscritas y 417 con permiso. El padrón no aclara si incluye transporte especial; los permisos no lo incluyen.

## `sv_rutas_amss.csv`, área metropolitana de San Salvador
| Columnas | Fecha | Total | Documento |
|---|---|---|---|
| `recorrido`, `unidades_2019` | septiembre de 2019 | 217 rutas, 3,967 unidades | [356409](https://transparencia.gob.sv/descarga_archivo.php?id=MzU2NDA5&inst=356409) |
| `frecuencia_min_2026` | 17 de marzo de 2026 | 193 rutas urbanas | [657336](https://transparencia.gob.sv/descarga_archivo.php?id=NjU3MzM2&inst=657336) |

- El segundo documento dice también que circulan 3,481 unidades en el área metropolitana.
- La frecuencia son minutos entre buses según el registro técnico, no una medición. Una celda vacía significa que la ruta no está en ese listado, no que dejó de existir.
- Se quitó «Y VIC.» del final de cada recorrido y se separaron los guiones; lo demás es textual. `MB017B0SS` aparece así en el original aunque nombra lugares de Metapán: parece un error de la fuente.
- Las 217 unidades se contrastaron una a una con el texto digitalizado del documento, sin diferencias. Las frecuencias se leyeron en la imagen, porque el texto digitalizado pierde los puntos decimales.
