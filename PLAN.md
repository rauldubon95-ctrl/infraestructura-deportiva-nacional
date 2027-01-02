# ONID · Plan de trabajo al 2 de enero de 2027

Inventario y análisis territorial de infraestructura deportiva. País piloto: El Salvador.
**Este archivo manda.** Cada sesión empieza leyéndolo y termina actualizando la bitácora.
El método está en [`METODOLOGIA.md`](./METODOLOGIA.md).

## Qué debe poder hacer
1. **Recibir** aportes de personas que practican deporte: dónde está la cancha, cómo está, para qué se usa.
2. **Procesar** esos aportes: el equipo revisa, mide en campo con QGIS/QField y valida.
3. **Analizar**: distancias, presión de población, capacidad y vacíos por deporte y por territorio.
4. **Entregar** mapas y datos (GeoJSON, KML, CSV) a instituciones con suscripción aprobada.
5. **Cambiar de país** sin reescribir el sistema.

## Quién entra y qué ve
| Perfil | Entra | Hace | No puede |
|---|---|---|---|
| Público | sin cuenta | ve el mapa, las distancias y las descargas hechas con datos abiertos; cuenta dónde practica y cuánta gente llega | ver el inventario levantado ni los aportes |
| Colaborador (practica deporte) | cuenta propia, sin nombre ni correo | aporta, sigue sus aportes y dice qué deporte le hace falta | ver el inventario ni aportes ajenos |
| Institución | solicita, el equipo aprueba y entrega un enlace; entra con una clave, que comparten quienes trabajan ahí | consulta el análisis de su territorio y descarga sus tablas; de los aportes ve promedios por lugar | ver otro territorio, aportes uno por uno, datos personales; editar |
| Analista | lo nombra un admin | procesa, mide, valida | borrar, administrar cuentas |
| Admin | — | cuentas, organizaciones, suscripciones | — |

## Calendario
| Día | Entregable | Se da por hecho cuando |
|---|---|---|
| 22 dic ✅ | Base PostGIS, permisos, exportación, QGIS/QField, extracción de datos abiertos | pruebas locales en verde |
| 22 dic ✅ | Web nueva en la raíz: mapa, comparación de lugares, medición, descargas, departamentos y método | probada en navegador a 390 px y escritorio |
| 23 dic ✅ | Territorio genérico multi-país; límites provisionales. Población: Censo 2024 por distrito, usada como base | 262 de 262 coinciden con el tabulado oficial; cada límite marcado como provisional |
| 23 dic ✅ | Adelantado: una sola regla de conteo en todo el sitio, sin doble dibujo ni piezas sueltas; estadios reclasificados; instalaciones del INDES de su lista de 2019 | mapa, cifras y análisis dan 2,076 espacios y 102 estadios |
| 24 dic ✅ | Lo que falta de la oferta: nivel de cada espacio, escuelas y universidades | cada espacio con nivel o marcado «sin clasificar» |
| 23 dic ✅ | Adelantado: red vial, distancias por calle, trazado de rutas, vista multicapa y zonas donde actuar | servidor y Python coinciden en 90 de 90 rutas; calle contra línea recta en todo el país |
| 25 dic ✅ | Distancias por calle a los niveles municipal y nacional; esta rama y `main` unidas | servidor y Python coinciden en 180 de 180 trayectos; se dice cuánto dependen de la clasificación |
| 23 dic ✅ | Adelantado: presión de población a nivel comunitario, formulario permanente de aportes, acceso con contraseña y vista institucional simulada | probado de punta a punta en local; tabla creada en producción |
| 23 dic ✅ | Adelantado: solicitud de acceso de instituciones, con lista para aprobar, rechazar o borrar | una solicitud se envía, se aprueba y se borra de punta a punta |
| 26 dic ✅ | 12 espacios que se contaban dos veces, fuera. Presión en los niveles municipal y nacional, sobre la red vial | calculada de 12 formas; se dice qué conclusión resiste |
| 27 dic ✅ | Nota metodológica con resultados, límites y referencias; resultados del modelo en la página | `analisis/todo.py` rehace las cifras y `analisis/comprobar_nota.py` las compara con la nota; lo que no sale de un archivo se lista |
| 27 dic ✅ | A pedido del responsable: universidades del país y sus instalaciones, deportes e historia según el INDES, registro más exacto y página de propósito | cada cifra con su fuente; formulario probado con y sin la migración `0007` |
| 28 dic ✅ | Cuenta del colaborador, para quien quiera seguir sus aportes: registro, perfil deportivo, consentimiento | de punta a punta en navegador, con y sin la migración `0008` |
| 29 dic ✅ | Flujo institucional 1: aprobar una solicitud crea la cuenta de la institución, con un enlace que se entrega a mano | una solicitud aprobada termina en una cuenta que puede entrar |
| 30 dic ✅ | Flujo institucional 2: la vista simulada pasa a cuentas reales, limitada a su territorio | una institución de prueba ve solo lo suyo |
| 31 dic ✅ | Seguridad: revisión de permisos, cabeceras, límites de uso, dependencias, respaldo (hecho el 1 de enero) | lista de ataques y su resultado en [`SEGURIDAD.md`](./SEGURIDAD.md); permisos heredados de la base en producción revisados, sin cambiarlos |
| 1 ene ✅ | Integración y prueba completa; segundo país de demostración: Honduras | mismo comando, otro país; El Salvador da exactamente lo mismo que antes |
| 2 ene ✅ | Cierre: informe, guía de puesta en producción, decisiones para publicar | [`CIERRE.md`](./CIERRE.md) y [`PRODUCCION.md`](./PRODUCCION.md); el orden de la guía se ensayó en una copia local |

Si un día se atrasa, se recorta alcance del siguiente y se anota; no se salta la verificación.

## Reglas de trabajo
- Rama del trabajo diario: `claude/beautiful-lamport-2sd8ka`. Al empezar, traer también `main`: puede haber avanzado desde otra sesión. No fusionar a `main` ni abrir PR sin que se pida.
- **No tocar producción** sin autorización para esa acción: ni Supabase, ni Vercel, ni crear cuentas o gastos. Todo se prueba en local.
- El repositorio es **público**: aquí no van precios, estrategia comercial, datos personales ni claves.
- Nada inventado: los supuestos se rotulan como supuestos y los datos de prueba llevan «FICTICIO» o «PRUEBA».
- Los datos descargados no se versionan; se regeneran con `analisis/obtener_datos.py`. La excepción es `public/datos/`, que la página necesita y que
  se genera con `analisis/publicar_capas.py`. Ahí solo va lo derivado de datos abiertos, nunca el inventario propio.
  Lo mismo vale para `datos/analisis/`, que genera `analisis/todo.py` y solo entrega el servidor a quien tiene sesión.
- Las bases del censo traen un registro por persona: no se copian al repositorio. En `datos/censo/` solo hay conteos por distrito.

## Seguridad: qué se promete y qué no
Ningún sitio puede garantizar que jamás será vulnerado. Lo que sí se puede es que un fallo en la web no abra los datos:
- Los permisos viven en la base (RLS), no en la página. Todas las reglas de la base tienen prueba: se aflojaron las 455, una por una, y las pruebas detectaron las 455 (`supabase/pruebas/aflojar.py`).
- Sin SQL armado con texto del usuario; las capas exportables son una lista cerrada.
- Nadie se sube de rol solo; toda cuenta nace como colaborador.
- Datos de contacto en tabla aparte, fuera de toda capa y descarga.
- Descargas registradas: quién, qué y cuándo.
- Qué se atacó, qué pasó y qué sigue sin cubrirse: [`SEGURIDAD.md`](./SEGURIDAD.md).
- Pendiente: segundo factor para el equipo, respaldo automático, alertas y una auditoría externa.

## Datos y licencias
| Fuente | Uso | Condición |
|---|---|---|
| Overture `base`, `divisions` y `transportation` (derivan de OpenStreetMap) | canchas, límites, lugares, calles y paradas de bus | ODbL: atribuir y compartir igual una base derivada que se publique. **No se mezcla** con el inventario propio |
| Overture `places` | universidades, gimnasios y lugares deportivos por verificar | según su documentación no contiene OSM |
| Overture `buildings` (OpenStreetMap, Google y Microsoft) | cuántos edificios hay en cada celda, para ubicar mejor a la población | ODbL: atribuir. Solo se guarda el conteo, en local |
| EOxCloudless 2016 (Sentinel-2), de EOX | imagen satelital de fondo | CC BY 4.0: atribuir. La de 2017 no cubre Centroamérica y las siguientes no permiten uso comercial |
| HRSL (Meta/CIESIN) | población en cuadrícula | CC BY según HDX: atribuir |
| Censo 2024 (BCR) | población por distrito, hogares con vehículo, lugar de trabajo | bases públicas; los archivos no indican licencia: se atribuye y conviene confirmarla con el BCR |
| HDX `cod-ps-slv` (UNFPA y DIGESTYC) | solo contraste. **No es el censo**: es una proyección desde el de 2007 | CC BY-IGO: atribuir. Trae 8 distritos homónimos mal ubicados |
| VMT, por transparencia.gob.sv | rutas del área metropolitana (unidades 2019, frecuencia 2026), inscritos y permisos por departamento | documentos públicos: citar. **Sin dato**: recorridos en mapa, velocidades, unidades por ruta después de 2019 y rutas fuera del área metropolitana |
| OPAMSS, geoportal | calles a 20 km/h en hora pico y ejes con rutas de bus, solo área metropolitana | no indica licencia ni fecha: los trazos **no se copian**; la página los muestra desde su servidor. Conviene pedir permiso escrito |
| HDX `cod-ps-hnd` (INE de Honduras) | población de la demostración con Honduras | CC BY-IGO: atribuir. Es una proyección. No se versiona ni se publica |
| HDX `cod-ab-slv` | **solo contraste interno** | HDX lo publica como CC BY-IGO, pero viene de GADM, que prohíbe uso comercial y redistribución sin permiso. No entra al producto |
| Google Maps | solo un enlace para mirar un lugar, sin clave | sus términos restringen guardar y reutilizar su contenido, y no permiten calcar sus imágenes. Para añadir canchas se usa el editor de OpenStreetMap |

## Decisiones pendientes del responsable
En orden y con una recomendación para cada una: [`CIERRE.md`](./CIERRE.md#decisiones-para-publicar). Aquí está el detalle.
Los cambios manuales (repositorio, licencia, CNR, planes de pago) los hace el responsable; las sesiones no los tocan.

1. ¿Hacer privado el repositorio? Hoy es público y sin licencia: cualquiera lo lee, aunque sin licencia nadie recibe permiso de reutilizarlo. Antes, ver en `CIERRE.md` la condición de Vercel sobre quién firma los cambios.
2. Licencia del código, una vez decidido lo anterior.
3. ✅ 22 dic: Supabase reactivado y `academias` respaldada. Falta decidir cuándo se aplica el esquema nuevo.
4. **Revisar con alguien de derecho los dos avisos de datos**, el de `/solicitar` (nombre y correo) y el de `/cuenta` (perfil sin nombre). Mientras tanto, la cuenta es solo para mayores de 18: es un supuesto prudente, no lo que dice la ley, porque el texto
   del Decreto 144 de 2024 no se pudo leer desde la sesión. El aviso de `/solicitar` tiene que decir que el correo pasa por un servicio externo de envío. Definir quién responde por los datos, cuánto tiempo se conservan y con cuántas respuestas como mínimo se publica un grupo.
5. Activar el acceso a `/analisis` y `/revision`: la contraseña está en Vercel como `ADMIN_ADMIN` (12 caracteres o más); cada cambio pide volver a desplegar. Los aportes ya están conectados.
6. **Pedir al CNR los límites oficiales de los 262 distritos.** Es lo que más limita el análisis: las dos fuentes abiertas no coinciden entre sí.
   Al cargarlos con `oficial = true` reemplazan a los provisionales y pasan a impedir que se valide una ficha en el distrito equivocado.
7. **Pedir al VMT**, por acceso a la información pública: unidades por ruta hoy, con el mismo formato que entregó en 2019 (respuesta 207-2019), para saber qué rutas bajaron; y
   datos del GPS que está instalando en las unidades, cuando existan; y **la lista de rutas del resto del país**, que no está entre los 578 documentos revisados en transparencia.gob.sv. El PDF de
   [tarifas](https://www.vmt.gob.sv/2022/03/tarifas-del-transporte-colectivo/) podría traerla: la página del VMT bloquea descargas automáticas, hay que bajarlo a mano. En 2019 respondió que no tiene recorridos ni paradas en mapa.
8. **Pedir a la OPAMSS** la fecha de sus mapas de tráfico y permiso escrito para usarlos en un producto.
9. **Confirmar los 57 lugares por verificar**, empezando por Ahuachapán (12). Si existen, se dibujan en OpenStreetMap y entran al actualizar los datos.
10. **¿Qué es una sede nacional o departamental?** Hoy son 45: 19 de competencia nacional, 7 que solo están en Prodeporte II y 19 que solo están en la lista del INDES. Con las 45, la distancia promedio es 12.3 km; sin las que
    solo están en la lista del INDES, 15.9. De esto depende también cuánta gente hay por sede: con 32 formas de medir, **ninguna comparación nacional entre departamentos resiste**, y por eso la página pública dice que todavía no se pueden comparar. Se cambia en `analisis/paises/sv_sedes.csv`. Conviene revisar esa lista, que sale de notas de prensa, y conseguir el inventario actual del INDES.
11. ✅ 27 dic: migración `0007` aplicada en Supabase y versión publicada, con autorización del responsable.
12. **Pedir al INDES**, por acceso a la información pública, el listado anual de instalaciones que la Ley General de los Deportes le pide llevar (artículo 8, letra i). No apareció entre lo que el INDES publica en
    transparencia.gob.sv; eso no prueba que no exista. Con él se resolvería buena parte del punto 10.
13. **¿Pedir fotos en `/aportar`?** Ayudarían a verificar, pero pueden mostrar caras, menores de edad y la posición de quien la tomó. No se construyó; si se quiere, va junto con la decisión 4.
14. **Confirmar con cada universidad** qué instalaciones tiene y si abren al público: 24 sedes tienen el campus dibujado y ninguna instalación adentro. Pedir al Ministerio de Educación la lista vigente, con direcciones: la que se usa es de 2018.
15. ✅ 28 dic: migración `0008` aplicada en Supabase y versión publicada, con autorización del responsable.
16. **Correo para las instituciones: Resend**, decidido por el responsable el 28 dic. Condición: que quien lo recibe no vea datos personales del responsable. El remitente lleva el nombre del proyecto, y el dominio y la clave van en variables de Vercel (`CORREO_REMITENTE` y `RESEND_API_KEY`), nunca en el repositorio.
    Clave propia para este sitio, que solo permita enviar. Hace falta un dominio propio de ONID: los que ya hay en la cuenta de Resend son de otros proyectos y no se usan. Lo compra el responsable, con los datos del titular ocultos en el registro público. Falta también decidir quién lee las respuestas. **Por ahora, enlace a mano** (responsable, 28 dic): al aprobar una solicitud, la revisión muestra un enlace que el responsable entrega. El envío por Resend queda preparado y apagado hasta que haya dominio.
17. **Aplicar la migración `0009` en Supabase y publicar esta versión.** Sin ella el sitio sigue como está: aprobar solo cambia el estado y nadie recibe una cuenta. Desde el 30 de diciembre está completa: una institución que entra ve el análisis de su territorio.
18. **Confirmar dos supuestos de las cuentas de institución:** el enlace vence a los 7 días, y la fecha hasta la que dura el acceso la escribe el equipo en cada caso, sin valor propuesto.
19. **Confirmar qué ven las instituciones de los aportes.** Hoy: el promedio de asistencias de cada lugar, y solo si lo describieron 3 personas o más. El 3 es un supuesto nuestro (`VOCES_MINIMAS`, en `lib/aportes.ts`). Subirlo protege más a quien aporta y deja menos lugares a la vista. Límite: quien aporta sin cuenta en días distintos puede contar como varias personas; la revisión del equipo es el freno. Los textos de `/aportar` y `/cuenta` ya lo dicen; va con la revisión legal del punto 4.
20. **Aplicar la migración `0010` en Supabase.** Guarda en la base los intentos de entrar por `/acceso`, para que el tope no empiece de cero cuando la plataforma reinicia un servidor. No depende de las otras; sin ella todo funciona como hoy.
21. **Decidir qué hacer con las tablas del sitio anterior** que siguen en Supabase y que ONID no usa. La recomendación y el cambio propuesto, probado en una copia y con su marcha atrás, se entregaron al responsable fuera del repositorio. No borra nada.
22. **Decidir cada cuánto se respalda y quién lo hace.** El plan gratuito de Supabase no lo hace solo. `supabase/respaldo.sh` saca el archivo y comprueba que sirve; hay que guardarlo en un lugar privado, porque lleva nombres y correos.

## Bitácora
- **22 dic.** Esquema, permisos y exportación probados (4 fallos provocados, 4 detectados). Flujo QField → base → validación probado con QGIS 3.34.
  Extraídos 2,264 espacios deportivos (2,252 polígonos y 12 líneas), 4,963 lugares poblados y población a 30 m. Los límites de Overture coinciden por nombre con 240 de 262 distritos;
  los otros 22 tienen otra escritura, vienen sin nombre o aparecen en otro departamento, y hay que emparejarlos a mano. La cuadrícula suma 6.49 millones contra 6.03 del censo: hay que calibrarla.
  QGIS se usa dentro del contenedor; no hay acceso a equipos de escritorio desde las sesiones en la nube.
- **22 dic (tarde).** HDX aporta población 2024 de los 262 distritos por sexo y edad. Contraste de límites (`analisis/contraste_limites.py`): Overture y
  HDX/GADM difieren mucho y ninguno es confiable a escala de distrito. El análisis se hará sobre la cuadrícula y los lugares poblados, que no dependen de
  límites; el distrito queda solo para presentar resultados, marcado como provisional.
- **22 dic (noche).** Supabase reactivado, sin cambiar nada más: no se aplicaron migraciones. `academias` tenía 1 registro; el respaldo se entregó al
  responsable fuera del repositorio y se probó restaurándolo en local. La ubicación de ese registro no cae en el distrito que declara: revisarla antes de
  migrarlo. En el plan gratuito el proyecto se vuelve a pausar si pasa cerca de una semana sin uso. Se corrigieron afirmaciones inexactas de la documentación.
- **22 dic (noche), con autorización del responsable.** Único cambio en producción: `005_allowed_users_solo_propio` (hoy en `supabase/heredado/`).
  Cada cuenta ve solo su propio correo en la lista de autorizados. Ensayado en local y verificado en Supabase con una cuenta autorizada y una ajena simuladas.
  Pendiente: recuperar en el repo la migración `004_reply_columns` y corregir la 003, que usa una sintaxis que PostgreSQL no acepta y no coincide con lo aplicado.
- **22 dic (cierre).** A pedido del responsable se retiró el sitio de la Asociación Deportes Sin Fronteras y ONID pasó a la raíz (recuperable en `dd734c9`).
  Con eso ya no aplican los pendientes de las migraciones 003 y 004 de ese sitio; sus tablas en Supabase siguen ahí, sin tocar.
  Página nueva sobre datos abiertos, sin cuentas ni base de datos. Se retiró el formulario anterior: guardaba una ubicación fija si la persona no marcaba ninguna.
  Dependencias actualizadas: de 19 avisos a 0. Pruebas de base y QField repetidas tras la mudanza, en verde.
  Hallazgo: 94 de 2,161 polígonos (4.3 %) están dibujados dentro de otro, como la cancha dentro del estadio; eso infla los metros cuadrados un 5.1 %. Se corrige el 24.
- **22 dic (publicación), con autorización del responsable.** ONID publicada en https://infraestructura-deportiva-nacional.vercel.app: `main` avanzó de `c4e6042` a `7d4102a`,
  sin reescribir historia. Prueba de navegador completa contra el sitio en vivo, en verde; las rutas del sitio anterior (`/admin`, `/api/contact`) responden 404.
  La autorización fue para esta publicación: lo que se trabaje después queda en la rama hasta que se autorice de nuevo.
  Para volver atrás: en Vercel, promover el despliegue anterior de producción, o revertir en `main`.
- **23 dic.** A pedido del responsable se adelantó la presión de población, el formulario y la vista institucional.
  `analisis/presion.py` calcula cuántas personas dependen de cada espacio y para cuántas alcanza, por deporte y con tres radios. A 2 km, el 28.1 % de la población no tiene
  ningún espacio mapeado; a 1 km es 45.7 % y a 3 km, 17.5 %: la cifra no se publica sin sus tres radios.
  `/aportar` recibe aportes sin cuenta y sin datos personales; `/revision` los acepta o rechaza; `/analisis` muestra lo que vería una institución suscrita, por departamento.
  La migración 0005 no depende de las anteriores. Probado en local contra PostgreSQL y PostgREST: permisos, topes, aportes simultáneos, sesión alterada y recorrido en navegador.
  La contraseña única sirve para mostrar la experiencia. Las capas de análisis salen de datos abiertos y están en este repositorio; mientras sea público, no son exclusivas.
  Pendiente: la suma departamental del censo (5,922,921) no coincide con el total nacional (6,029,976) y no se encontró por qué.
- **23 dic (publicación), con autorización del responsable.** Aplicada en Supabase la migración `0005_aportes_publicos`, sola; las tablas anteriores no se tocaron.
  Ensayo en la base real, deshecho al terminar: sin cuenta y con cuenta no se lee ni se escribe, el servidor guarda siempre como «recibido» y no puede borrar.
  La rama se publicó en la dirección principal. La autorización fue para esta publicación. Comprobado en vivo: páginas en 200, análisis y revisión cerrados sin sesión,
  formulario conectado a la base (rechaza un aporte inválido; no se envió ninguno válido para no meter datos falsos). El acceso con contraseña todavía no está habilitado.
- **23 dic (solicitudes), con autorización del responsable.** `/solicitar` recibe solicitudes de instituciones y `/solicitudes` las muestra al equipo. Aplicada en Supabase la
  migración `0006_solicitudes_acceso`, sola. Guarda nombre y correo: exige aceptar el aviso, no se lee sin sesión y se puede borrar. Aprobar todavía no crea cuenta ni avisa por
  correo; el responsable escribe a la persona. Las pantallas de aportes y solicitudes comparten `lib/bandeja.ts` y `components/Bandeja.tsx`.
- **23 dic (censo, calles y mapas).** El responsable entregó las bases del Censo 2024. Resumidas a conteos por distrito, coinciden 262 de 262 con el tabulado oficial, y
  ahora son la base de toda la población de la página, ajustada por municipio. **Resuelta la diferencia de 107,055 personas**: es el grupo «No especificado», sin departamento.
  Corregido un error de sesiones anteriores: la tabla de HDX que se anotó como «población 2024» es una proyección desde el censo de 2007.
  Red de calles completa y distancias reales: a 2 km por calle el 39.3 % no tiene ningún espacio mapeado, contra 27.9 % en línea recta. El orden entre departamentos casi no cambia.
  Error propio hallado y corregido en la misma sesión: cada cancha tenía una sola entrada, lo que obligaba a rodeos falsos; ahora se entra desde cualquier calle pegada a ella.
  Vista institucional rehecha con tres pestañas (presión, traslado y dónde actuar), capas que se combinan, rutas trazadas desde cualquier punto y descargas en CSV.
  Mapas nuevos: hexágonos que cambian con el acercamiento, de tamaño según cuánta gente vive ahí, y países vecinos apagados.
  **Buses y tráfico siguen sin dato**: el responsable tampoco lo encontró en el sitio del VMT. OpenStreetMap tiene 6 recorridos, muy pocos para analizar.
  `analisis/todo.py` repite todos los cálculos. No se tocó Supabase ni `main`.
- **23 dic (tráfico y buses).** Corrige lo anterior: sí hay dato oficial, aunque parcial. No estaba en el sitio del VMT sino en transparencia.gob.sv y en el geoportal de la OPAMSS.
  Nuevo en `/analisis`: demora en hora pico, ejes con rutas de bus y calles lentas del área metropolitana, viajes al trabajo con y sin tráfico, buscador de 235 rutas
  con unidades de 2019 y frecuencia de 2026, y buses inscritos y con permiso por departamento. Un viaje al trabajo en carro entre distritos metropolitanos pasa de 11.1 a 19.5 minutos en promedio, donde el mapa oficial llega.
  Error propio hallado y corregido: la primera versión mostraba demora casi cero en Nejapa y Apopa, porque el mapa oficial no los cubre. Ahora dicen «Sin dato».
  Las rutas salieron de los anexos que el VMT enlaza con direcciones que ya no abren; siguen en el portal, en la categoría «Anexos de resolución de solicitudes».
  No se tocó Supabase ni `main`.
- **23 dic (publicación del censo, traslado y buses), con autorización del responsable.** `main` avanzó de `607ad58` a `7c55f0e`, sin reescribir historia. No se tocó Supabase.
  La autorización fue para esta versión. Comprobado en vivo a 390 px y en escritorio: páginas públicas en 200, sin errores ni desborde; análisis, revisión y solicitudes cerrados sin
  sesión; los datos públicos son iguales a los del repositorio. **Sin comprobar en vivo**: `/analisis` con la sesión abierta, porque exige la contraseña del responsable; en local sí se probó.
  Para volver atrás: en Vercel, promover el despliegue de producción de `607ad58`, o revertir en `main`.
- **23 dic (análisis geográfico y satélite).** A pedido del responsable, revisión del análisis territorial. En la rama; no se tocó Supabase ni `main`.
  **Error hallado y corregido:** la cuadrícula de población ponía a unas 23,800 personas donde casi no hay casas, en Chalatenango Sur, y eso producía una zona recomendada que no era real. Ahora se combina
  con el conteo de edificios y se examina contra el censo en 63 distritos (`contraste_poblacion.py`): el error mediano baja de 14.7 % a 9.2 %. La cifra nacional cambia poco: a 2 km por calle, de 39.3 % a 38.8 %.
  De las 15 zonas propuestas cambian 4. Las cifras públicas por departamento se mueven 2 puntos o menos.
  Nuevo: qué tan firme es la falta (`patrones.py`), en cuántas de 9 formas de calcular sale cada zona, hasta dónde se llega a pie desde un punto, 57 lugares por verificar y capa satelital sin clave.
  Conclusión que se corrigió a tiempo: parecía que las canchas estaban peor repartidas que al azar en todo el país; depende de cómo se cuenten las que están juntas, así que no se afirma. Por municipio sí hay diferencias.
  Probado y descartado: edificios dibujados a mano como señal de mapa completo, bloques de 5 km, índice con pesos y la imagen de Esri (sus términos no dejan claro el uso comercial sin suscripción).
  `todo.py` repetido completo: archivos idénticos.
- **23 dic (publicación del análisis geográfico y el satélite), con autorización del responsable.** `main` avanzó de `7c55f0e` a `4f3a5ff`, sin reescribir historia. No se tocó Supabase.
  La autorización fue para esta versión. Comprobado en vivo a 390 px y en escritorio: páginas públicas en 200, sin errores ni desborde; análisis, revisión y solicitudes cerrados sin sesión; los
  datos públicos son iguales a los del repositorio. **Sin comprobar en vivo**: `/analisis` con la sesión abierta, porque exige la contraseña del responsable; en local sí se probó.
  Para volver atrás: en Vercel, promover el despliegue de producción de `7c55f0e`, o revertir en `main`.
- **23 dic (viajes de todo el país y revisión del sitio).** El responsable notó que los viajes solo salían del área metropolitana. Era cierto y era un defecto de presentación: se mostraban los trayectos con más gente,
  y con Chalatenango o Morazán la lista salía vacía. Ahora `viajes.py` entrega los 3,994 trayectos y la página muestra el destino principal de cada distrito, los de más gente o los de un distrito elegido.
  Sonzacate y Tamanique, que quedaban sin ubicar o sin ruta, ya entran. El tráfico metropolitano se movió apenas (10.8 a 10.5 min) porque Cuscatancingo quedó mejor ubicado.
  De paso: la portada muestra el mapa antes que la población y resiste una falla de red; los títulos no brincan; «Cifras» dice que mide en línea recta y qué tan completo está el mapa; leyenda y tabla
  corregidas para lectores de pantalla y teclado; las tablas que se descargan llevan la atribución. **Sin dato**: rutas de bus y tráfico fuera del área metropolitana. En la rama; no se tocó Supabase ni `main`.
- **23 dic (publicación de los viajes de todo el país), con autorización del responsable.** `main` avanzó de `4f3a5ff` a `639a578`, sin reescribir historia. No se tocó Supabase.
  La autorización fue para esta versión. Comprobado en vivo a 390 px y en escritorio: páginas públicas en 200, sin errores ni desborde; análisis, revisión y solicitudes cerrados sin sesión; los
  viajes responden 401 sin sesión; los datos públicos son iguales a los del repositorio. **Sin comprobar en vivo**: `/analisis` con la sesión abierta, porque exige la contraseña del responsable; en local sí se probó.
  Para volver atrás: en Vercel, promover el despliegue de producción de `4f3a5ff`, o revertir en `main`.
- **23 dic (una sola regla de conteo, instalaciones del INDES y enlaces para compartir).** A pedido del responsable, otra revisión del sitio. En la rama; no se tocó Supabase ni `main`.
  **Error propio hallado y corregido:** el sitio daba totales distintos según la página (2,264, 2,173 o 2,094 espacios; 70 u 111 estadios). Los 111 traían cinco repetidos y cuatro canchas pequeñas con la etiqueta equivocada, y 18
  piezas de pistas de atletismo contaban como canchas. Ahora todo sale de `comun.marcar`: 2,076 espacios y 102 estadios. Las conclusiones no cambian: 38.8 % de la gente a más de 2 km por calle y las mismas zonas propuestas.
  Cambia en el borde un municipio: Chalatenango Sur pasa a tener menos falta de la esperable.
  Nuevo: 37 instalaciones de la lista del INDES de 2019 (35 ubicadas, 3 como probables; `datos/indes/`), con mapa, minutos en carro y rutas. En promedio, 22 minutos en carro sin tráfico; en Morazán, 57, porque la lista no trae ninguna ahí.
  Nuevo: enlace que abre los mismos lugares, imagen al compartir la dirección, página de error en español, `robots.txt` y `sitemap.xml`, y enlace a Google Earth para verificar a ojo.
  Google Earth queda igual que Google Maps: solo enlaces para mirar, no se copia nada. **Sin comprobar:** que ese enlace abra bien en Google Earth, porque desde el entorno de trabajo no se llega a ese sitio.
- **23 dic (territorio, en la rama diaria).** El esquema `0001` a `0004`, que sigue sin aplicarse en producción, ya no está atado a El Salvador: `paises`, `territorios` y `limites` reemplazan a departamentos,
  municipios y distritos. Se probó con un país FICTICIO de dos niveles. Una suscripción puede cubrir un país o un territorio de cualquier nivel, y siempre se escribe cuál: antes, dejarlo vacío daba todo el país.
  Límites en 261 de 262 distritos, todos provisionales: Sonzacate no está en la fuente. Se aflojaron 9 reglas a propósito y las pruebas detectaron las 9.
- **24 dic (nivel de cada espacio, en la rama diaria).** Cada espacio lleva nivel y motivo, o «sin clasificar». Sedes con su fuente en `analisis/paises/sv_sedes.csv`. Los conteos de ese día se hicieron con otra regla y quedaron
  reemplazados por los del 25.
- **25 dic (dos ramas en una, y distancias por nivel).** `main` había avanzado desde otra sesión mientras esta rama seguía aparte. Se unieron **dentro de la rama**; `main`, Supabase y Vercel en producción no se tocaron.
  Donde chocaban mandó `main`: conteo, población, red de calles, INDES y qué tan completo está el mapa. De esta rama entraron el nivel de cada espacio, los centros educativos y el territorio genérico. Se retiró lo que quedaba duplicado.
  Antes de cambiar nada, `todo.py` reprodujo los archivos de `main` sin una sola diferencia. Después, el conteo (2,076 y 102), la presión, los patrones, las distancias a pie y las zonas propuestas siguen iguales.
  **Corregido:** la población por distrito del 23 era una estimación nuestra y fallaba 8.3 % de mediana contra el censo. Ahora es la del censo en los 262.
  Nuevo: distancia por calle hasta una sede municipal o mayor (8.3 km y 15 minutos en promedio) y hasta una nacional o departamental (12.3 km y 20 minutos), en el mapa, las cifras, las rutas y las descargas. Reemplazan a «estadio».
  La más larga es Chalatenango: 35 y 40 minutos. La nacional depende del criterio: decisión 10. La entrada a las instalaciones del INDES ahora es por la orilla del predio: su promedio pasa de 22.0 a 21.3 minutos.
  Errores propios corregidos antes de subir: siete sedes decían «competencia nacional» y su fuente solo dice que están en un programa de obras; dos canchas sueltas del INDES quedaban sin nivel, y a Garita Palmera le salía
  la sede municipal a unos 30 km en vez de 7.4. En este documento y el método, una cifra de buses estaba desfasada: son 335 de 620 espacios.
  **Hallazgo sin corregir:** 12 espacios se cuentan de más en 11 sitios: 2 canchas repetidas y 9 pistas dibujadas como anillo y como relleno. Es el 0.6 % del total. No se tocó hoy porque mueve cifras ya publicadas; va primero el 26.
  Verificado: 60 puntos al azar por tres destinos, servidor contra Python, diferencia máxima de 0.07 minutos; pruebas de la base; ida y vuelta con QGIS; tipos, lint, construcción, dependencias sin avisos y navegador a 390 px y en
  escritorio, incluida la vista institucional en local.
- **26 dic (espacios repetidos, y presión por nivel).** En la rama; no se tocó Supabase, Vercel en producción ni `main`, que no ha avanzado.
  **Corregido:** los 12 espacios de más del hallazgo de ayer. Se cuentan 2,064 en vez de 2,076; los estadios siguen en 102. Se comparó cada cifra con la del día anterior: zonas propuestas, patrones, promedios de
  distancia y porcentajes de gente sin espacio cerca quedan idénticos; en el mapa, 2 de 42,825 celdas se mueven 10 metros. Cambian los conteos y, en el país, las personas por espacio, menos de 1 %. Alrededor de los 11 sitios la
  presión sí sube, porque ahí se contaban jugadores dos veces.
  Nuevo: `presion_sedes.py` y un selector en la vista «Presión» para ver espacios, sedes municipales o sedes nacionales, con mapa, tablas y descargas. Hay una sede municipal o mayor por cada 57,500 personas y una nacional por cada 131,600.
  **Qué resiste:** en lo municipal, 10 de 14 departamentos quedan siempre del mismo lado del promedio del país; en lo nacional, solo 2. Lo nacional depende del criterio de sede: decisión 10.
  Errores propios corregidos antes de subir: la capacidad de casi todas las sedes entraba como cero y la prueba de sensibilidad salía perfecta; el Gimnasio Sonsonateco figuraba como dibujado y no lo está; y la ficha de una sede
  dibujaba un círculo de 2 km que no correspondía a su medida.
  Verificado: recorridos y presión rehechos con otro cálculo, sin diferencias; pruebas de la base; ida y vuelta con QGIS; tipos, lint, construcción, dependencias sin avisos y navegador a 390 px y en escritorio, incluida la vista
  institucional en local.
- **27 dic.** Nota metodológica, versión 1, y página pública `/resultados`. De los estudios, cuatro se leyeron completos y de los demás solo el resumen o extractos; la nota dice cuál es cuál. Dos frases decían más de lo que el estudio sostiene y se corrigieron.
  `presion_sedes.py` pasa de 12 a 32 formas de medir: suma un radio que crece para quien no tiene nada cerca y la opción de que la cercanía no pese. En lo municipal resisten los mismos 10 departamentos y 24 de 44 municipios (antes 28).
  **En lo nacional ya no resiste ninguno**: Ahuachapán y La Paz, que ayer se daban por firmes, dejan de serlo. A pie, con 6 formas, resisten 13 de 14 departamentos. Las cifras base no cambian.
  Hallazgo: son dos carencias distintas. En Cabañas, Chalatenango, La Unión, San Miguel y San Vicente falta un espacio cerca pero hay menos gente por sede municipal; en La Libertad y San Salvador es al revés; en Ahuachapán y Santa Ana, las dos.
  `comprobar_nota.py` busca en la nota 131 frases con 287 números, armadas desde los resultados; con seis errores puestos a propósito detectó los seis (uno necesita los datos descargados). Otros 147 números no se comprueban
  ahí: son fuentes externas, supuestos o pruebas de una vez, y se listan con `--resto`.
  Probado: base, ida y vuelta con QGIS, tipos, lint, build, y navegador a 390 px y en escritorio, también la vista institucional.
  No se pudo leer: la carta de la UNESCO en su sitio y el artículo de Chen y Jia, porque la red de la sesión no permite esos servidores. No se encontró ningún estudio que contraste este método con la asistencia real a canchas.
  Publicado en `main` ese mismo día, con autorización del responsable, y comprobado en la dirección principal.
- **27 dic (universidades, deportes, registro y propósito).** A pedido del responsable. Se hizo en la rama y ese mismo día, con su autorización, se aplicó la migración `0007` en Supabase y se publicó en `main`. La tabla de aportes estaba vacía; no se tocó ninguna otra.
  Nuevo: `/universidades`, con 64 sedes de 41 instituciones. 16 tienen instalaciones dibujadas, 24 no muestran ninguna y de 24 no se puede saber. Son 39 instalaciones, 7 de ellas piscinas y gimnasios que Overture trae en otras capas y que hasta hoy no se
  descargaban. También es una capa del mapa, apagada al entrar. Escenario: a 2 km, casi toda la gente que vive cerca de una universidad ya tiene otro espacio; por eso su aporte a la cobertura es pequeño.
  Nuevo: `/deportes`, con los 50 que nombran las memorias del INDES. El mapa puede contar 13; de 37 no hay dato. Nueve hechos, de 1935 a 2024, cada uno con enlace.
  Nuevo: `/proposito`, y el menú ordenado para celular.
  Registro más exacto: marca que se arrastra, la mejor de varias lecturas del teléfono con su precisión, aviso si ya hay un espacio a 60 m o menos, medidas con cinta, a ojo o contando pasos, y cómo es la instalación. La revisión muestra todo.
  **Error propio corregido:** una pista de atletismo se contaba dos veces, dibujada una vez como anillo y otra como línea. Ahora son 2,063 espacios y no 2,064. La diferencia no cambia ninguna conclusión.
  Lo que no se pudo: leer la lista de instituciones autorizadas de 2021: se permitió el servidor del Ministerio en la red de la sesión, pero corta la conexión. Diez sedes quedaron sin ubicar.
- **28 dic.** Cuenta del colaborador, en `/cuenta`. Se cambió lo previsto: en vez de correo y contraseña, una clave que se entrega una vez. Motivos: el correo de Supabase solo envía a miembros del equipo; sin nombre ni correo no hay datos de contacto que se puedan
  filtrar; y quien aporta no debería tener que identificarse para contar que una cancha existe. Lo que se pierde: una clave extraviada no se recupera.
  La persona ve si cada aporte se aceptó, retira los que nadie ha revisado, contesta su perfil, descarga sus datos, cambia la clave y borra la cuenta. Un aporte enviado sin cuenta se puede sumar a ella el mismo día, con un comprobante firmado.
  En la base, nadie lee la tabla de cuentas, ni siquiera el servidor de la página: cada función pide la clave y responde solo por esa cuenta. Se aflojaron ocho reglas a propósito y las pruebas detectaron las ocho.
  Con cuenta, el tope de 20 aportes diarios es por cuenta y no por conexión: en una escuela o con datos móviles, mucha gente comparte la misma.
  La revisión del equipo dice cuáles aportes vienen de una misma cuenta. El menú del teléfono muestra ahora todas las páginas, y `sitemap.xml` sale de `lib/paginas.ts`, como ya decía la documentación.
  Ese mismo día, con autorización del responsable, se aplicó la migración `0008` en Supabase y se publicó en `main`. Se ensayó en la base real y se deshizo: no quedaron datos de prueba. Pendiente del responsable: decisiones 4 y 16.
- **29 dic.** Cuentas de instituciones. Aprobar una solicitud, en `/solicitudes`, pide el territorio y hasta cuándo dura el acceso, crea la cuenta y muestra una vez el enlace para entregar. La institución lo abre en `/institucion`, activa su cuenta y recibe su clave; con ella entra por `/acceso`, la misma puerta del equipo.
  El enlace sirve una sola vez, vence a los 7 días y se anula al crear otro. El código va después de `#`, así que no llega a los registros del servidor ni a la vista previa de un chat, y solo se gasta al tocar el botón. Quien lo tenga puede entrar: hay que entregarlo a la persona correcta.
  En `/instituciones` el equipo ve quién entró, cambia territorio o fecha, suspende, reactiva, da otro enlace o borra. Suspender o dejar vencer cierra en el momento, porque cada consulta pregunta a la base. Borrar los datos de la persona de contacto no cierra la cuenta.
  La base no guarda ni el enlace ni la clave, solo su resumen, y nadie lee la tabla, ni el servidor de la página. Se aflojaron catorce reglas a propósito y las pruebas detectaron las catorce.
  **Decisión de diseño:** estas cuentas no usan el registro con correo de Supabase ni las tablas de organizaciones de `0001` a `0004`, que siguen siendo las del inventario levantado. Así funcionan sin dominio ni correo. A cambio, la clave es de la institución y no de cada persona: no se sabe quién de ellos entró. Si se aplica aquel esquema, habrá que enlazarlas.
  Envío por Resend: escrito y apagado. Se probó con un servicio de correo simulado, no con el real. Si el correo falla, el enlace se muestra igual para entregarlo a mano.
  Todavía no: la institución entra y ve su cuenta, pero no el análisis de su territorio; es lo del 30 de diciembre y la página se lo dice. Pendiente del responsable: decisiones 4, 16, 17 y 18.
- **30 dic.** La vista de análisis deja de ser una simulación: cada institución entra con su clave a `/analisis` y recibe solo su territorio. En la rama; no se tocó Supabase, Vercel en producción ni `main`.
  El límite lo pone el servidor, no la página: pedir otro departamento se rechaza, y suspender o dejar vencer una cuenta la corta en la siguiente consulta. Una cuenta de todo el país puede elegir departamento. En cada navegador hay una sola sesión abierta: la del equipo o la de una institución.
  **Dos fugas cerradas.** Las paradas de bus se entregaban de todo el país aunque se mirara un departamento, y las rutas se podían pedir desde cualquier punto. Ahora el punto de partida tiene que estar en el territorio, o a menos de 500 m de gente que el censo cuenta ahí: en la frontera, el límite dibujado y el censo no siempre coinciden. El destino sí puede quedar al otro lado, porque esos espacios ya están en el mapa público.
  Aportes: a quien aporta se le dijo que solo el equipo ve los suyos, así que la institución recibe promedios por lugar y solo con 3 personas o más; tres aportes de una misma cuenta son una persona. Sin comentarios, nombres del lugar escritos por la gente ni identificadores. El aviso de `/aportar` y el de `/cuenta` lo dicen, y cambió la versión del consentimiento.
  **Error propio corregido:** fuera del territorio, la ficha de un punto decía que vivían ahí 0 personas; ahora dice que no hay población estimada. Al cortarse el acceso a media consulta, la página se recargaba dos veces.
  Límites: una cuenta cubre todo el país o un departamento; no hay cuentas por municipio. La descarga de tablas va con toda cuenta. El tope de 300 rutas cada 15 minutos por institución vive en la memoria del servidor y se reinicia con él.
  Verificado: 15 instituciones de prueba por 15 consultas, comparadas con lo que ve el equipo y con los archivos; paradas contra otro programa (shapely), 14 de 14; 180 puntos adentro, en la frontera y afuera. Se aflojaron once reglas a propósito y las pruebas detectaron las once; una, la de las paradas, solo después de completar la prueba.
  También: pruebas de la base, ida y vuelta con QGIS, nota metodológica, tipos, lint, construcción y navegador a 390 px y en escritorio. Una dependencia del revisor de código tenía un aviso nuevo de gravedad media; se actualizó. Pendiente del responsable: decisiones 4, 16, 17, 18 y 19.
- **1 ene (31 de diciembre atrasado, cerrado primero): seguridad.** En la rama; en Supabase solo se leyó, y no se tocó Vercel en producción ni `main`. El 31 no hubo sesión.
  Base: antes de hoy, las pruebas vigilaban 128 de 430 reglas; ahora 455 de 455, con una tabla completa de quién puede qué. De paso, quién hizo un levantamiento y sus observaciones se ven solo desde QGIS.
  Página: de 502 ataques, 493 se rechazaban y 9 no, por el tamaño de los envíos y la manera de contar intentos. Corregido: 502 de 502.
  **Un hallazgo más serio:** Leaflet lee los letreros como HTML, y los nombres de paradas y canchas vienen de OpenStreetMap, que cualquiera edita. Hoy ningún nombre trae código, pero la próxima descarga podría traerlo. Ahora todo letrero es texto; se probó poniendo código en 16,151 nombres: antes se ejecutaba, ahora no.
  El tope de contraseñas puede llevarse en la base (migración `0010`, sin aplicar). Comprobado: sobrevive a un reinicio, y sin la migración la página sigue entrando igual.
  Respaldo: `supabase/respaldo.sh` saca, comprueba y restaura. Hallazgo: restaurar a secas en un proyecto de Supabase deja **abiertas** las tablas cerradas, por los permisos que da la plataforma; el programa lo evita y compara los permisos al final.
  Permisos heredados en producción: revisados, decisión 21. Historia del repositorio: ninguna clave secreta. Dependencias: 0 avisos.
- **1 ene: segundo país.** `python analisis/todo.py --pais HN` rehace todo para Honduras, con dos niveles de territorio en vez de tres. Cómo agregar otro: `analisis/paises/LEAME.md`.
  Salieron de los programas las listas que solo servían para El Salvador. Dos eran la misma lista de nombres escrita dos veces; quedó una, en `sv.json`. Comprobado: los archivos de El Salvador no cambian ni un byte.
  Lo que un país no tiene se salta y se dice: Honduras no lleva nivel nacional, INDES, universidades, buses ni viajes al trabajo, y los hogares sin vehículo salen «sin dato». Antes, correr otro país habría usado en silencio la lista del INDES de El Salvador.
  En la base, los dos catálogos conviven (316 territorios de Honduras y 320 de El Salvador) y una institución suscrita a uno no ve fichas del otro.
  Honduras es demostración: sus resultados no se versionan ni se publican, y la página sigue mostrando solo El Salvador. Llevar otro país a la página es trabajo aparte. Pendiente del responsable: decisiones 4, 16 a 22.
  Verificado al cierre: pruebas de la base, ida y vuelta con QGIS, nota metodológica, tipos, lint, construcción, `npm audit` y navegador a 390 px y en escritorio, también contra una base igual a la de producción (sin `0009` ni `0010`): el sitio funciona como hoy.
- **2 ene (cierre).** En la rama; en Supabase y en el sitio publicado solo se leyó. No se tocó `main`.
  Entregado: [`CIERRE.md`](./CIERRE.md), con lo que se pidió, en qué quedó, lo que no se probó y las decisiones en orden; y [`PRODUCCION.md`](./PRODUCCION.md), para publicar, volver atrás y mantener el sitio.
  La guía se ensayó en una copia local, paso por paso: tablas nuevas, versión nueva, primera institución, tablas anteriores y marcha atrás. La versión que hoy está publicada funciona con las tablas nuevas ya creadas, así que volver atrás no toca la base. También funciona la nueva sin ellas.
  Nuevo `pruebas/en_vivo.mjs`: comprueba un sitio ya publicado sin enviar nada. Contra el de hoy falla en tres puntos, como debe: todavía no trae las cuentas de instituciones.
  No se cambió código de la página. Pruebas de la base, ida y vuelta con QGIS, nota metodológica, tipos, lint y dependencias, en verde. Con esto termina el calendario y se desactiva la tarea diaria. Pendiente del responsable: las decisiones de `CIERRE.md`.
