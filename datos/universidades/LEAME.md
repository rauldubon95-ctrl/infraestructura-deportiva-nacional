# Universidades e institutos superiores

## De dónde sale
- **La lista de sedes y los estudiantes**: matrícula de educación superior por institución y centro regional, 2018, de la Dirección Nacional de Educación Superior del Ministerio de Educación
  (documento [396935](https://transparencia.gob.sv/descarga_archivo.php?id=Mzk2OTM1&inst=396935) de transparencia.gob.sv). La suma de las filas da 190,519, igual al total del documento.
- **Los nombres** se compararon con la lista de instituciones de la misma dirección (documento [432193](https://transparencia.gob.sv/descarga_archivo.php?id=NDMyMTkz&inst=432193)).
- **La ubicación no viene en esos documentos.** Se buscó cada nombre en OpenStreetMap y Overture Maps.

Es la lista más reciente que se encontró con detalle por sede. No se sabe qué instituciones abrieron o cerraron después de 2018. Hay una lista de instituciones autorizadas de abril de 2021 en el sitio del
Ministerio (`enlaces.mined.gob.sv/descarga/instituciones2021.pdf`) que no se pudo leer: el 27 de diciembre de 2026 el servidor cortaba la conexión. Hay que probar desde otra red o bajarla a mano.

## `sedes.csv`
| Columna | Qué trae |
|---|---|
| `id` | siglas y, si hay varias sedes, el lugar |
| `institucion`, `tipo`, `publica`, `departamento` | como en la lista oficial, con ortografía corregida |
| `matricula_2018` | estudiantes. Vacía en dos sedes que no están en la lista oficial y aparecen en el mapa abierto: UNICAES en Metapán y UDB en Antiguo Cuscatlán |
| `campus` | identificadores de los contornos en Overture Maps, separados por `;` |
| `lat`, `lng` | solo cuando no hay contorno |
| `ubicacion` | `campus` (contorno), `punto`, `probable` o vacía si no se pudo ubicar |
| `como` | con qué se identificó |

Son 64 sedes de 41 instituciones: 39 con contorno, 11 con un punto, 4 con ubicación probable y 10 sin ubicar.

Las piscinas y los edificios con nombre deportivo no van aquí: los busca `universidades.py` dentro de cada contorno. Que estén dibujados no dice si hoy funcionan.

## `por_verificar.csv`
Instalaciones que menciona una nota de prensa o un punto de Overture Places y que nadie ha dibujado. **No se cuentan en ninguna cifra.**

Para corregir algo, cambie el CSV y corra `python analisis/universidades.py analisis/datos`.
